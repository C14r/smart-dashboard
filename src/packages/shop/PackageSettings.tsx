import React, { useEffect, useState } from 'react';
import {
    IntervalSelector,
    PackageSettingsHeader,
    PackageStatusBanner,
    SecretStatusBadge,
    SettingsFieldGroup,
} from '@/components/settings';
import { usePackageConfigStatus } from '@/hooks/usePackageConfigStatus';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import { fetchShopifyConfigStatus, testShopifyConnection } from '@/packages/shop/api';
import { deleteSecretValue, saveSecretValue } from '@/services/secretsClient';
import { getMockModeState } from '@/services/widgetClient';
import type {
    PackageSettingsProps,
    ShopifyConfigStatusPayload,
    ShopifyConnectionTestResult,
} from '@/types/dashboard';

const POLL_MINUTE_OPTIONS = [5, 15, 30] as const;
const SHOPIFY_SECRET_KEY = 'shop.adminToken';

export const ShopPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();

    const shopSettings = settings.shop || {
        storeDomain: settings.mailShop?.shopifyDomain || 'mein-shop.myshopify.com',
        apiVersion: '2025-01',
        pollMin: settings.mailShop?.shopifyPollMin || 5,
        lowStockThreshold: 5,
    };

    const {
        status: serverStatus,
        statusMap,
        loadingSecrets,
    } = usePackageConfigStatus<ShopifyConfigStatusPayload>({
        fetcher: (signal) => fetchShopifyConfigStatus(signal),
        dependencies: [
            settings.shop?.storeDomain,
            settings.shop?.apiVersion,
            settings.mockMode,
        ],
    });

    const [domainInput, setDomainInput] = useState(shopSettings.storeDomain);
    const [apiVersionInput, setApiVersionInput] = useState(shopSettings.apiVersion || '2025-01');
    const [thresholdInput, setThresholdInput] = useState(
        String(shopSettings.lowStockThreshold ?? 5),
    );
    const [tokenInput, setTokenInput] = useState('');
    const [testResult, setTestResult] = useState<ShopifyConnectionTestResult | null>(null);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

    useEffect(() => {
        setDomainInput(shopSettings.storeDomain);
    }, [shopSettings.storeDomain]);

    useEffect(() => {
        setApiVersionInput(shopSettings.apiVersion || '2025-01');
    }, [shopSettings.apiVersion]);

    useEffect(() => {
        setThresholdInput(String(shopSettings.lowStockThreshold ?? 5));
    }, [shopSettings.lowStockThreshold]);

    const envLockedMock = getMockModeState(settings.mockMode).envLockedMock;
    const isLiveActive =
        !envLockedMock && Boolean(serverStatus && serverStatus.configured && !serverStatus.demo);
    const secretTokenSaved = statusMap.get(SHOPIFY_SECRET_KEY) === true;
    const isEnvTokenSet = serverStatus?.credentialSource === 'env';
    const effectiveTokenSaved = secretTokenSaved || isEnvTokenSet;

    const handleSaveConfiguration = async () => {
        if (saving) {
            return;
        }

        const cleanDomain =
            domainInput
                .trim()
                .toLowerCase()
                .replace(/^https?:\/\//, '')
                .split('/')[0] || 'mein-shop.myshopify.com';
        const cleanApiVersion = /^\d{4}-\d{2}$/.test(apiVersionInput.trim())
            ? apiVersionInput.trim()
            : '2025-01';
        const parsedThreshold = Number.parseInt(thresholdInput, 10);
        const lowStockThreshold = Number.isFinite(parsedThreshold)
            ? Math.max(1, Math.min(500, parsedThreshold))
            : 5;

        setSaving(true);
        setStatusMessage(null);

        try {
            const trimmedToken = tokenInput.trim();
            if (trimmedToken.length > 0) {
                await saveSecretValue(SHOPIFY_SECRET_KEY, trimmedToken);
                setTokenInput('');
            }

            const hasSecretAfterSave = trimmedToken.length > 0 || secretTokenSaved;

            onUpdateSettings((previous) => ({
                ...previous,
                mailShop: {
                    ...previous.mailShop,
                    shopifyDomain: cleanDomain,
                },
                shop: {
                    storeDomain: cleanDomain,
                    apiVersion: cleanApiVersion,
                    pollMin: previous.shop?.pollMin ?? previous.mailShop?.shopifyPollMin ?? 5,
                    lowStockThreshold,
                    ...(hasSecretAfterSave
                        ? { tokenPlaceholder: `{{secret:${SHOPIFY_SECRET_KEY}}}` }
                        : {}),
                },
            }));

            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'success',
                text: t('packages.common.configSaved', { name: t('packages.shop.name') }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.configSaveFailed', { name: t('packages.shop.name') }),
            });
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteToken = async () => {
        setStatusMessage(null);
        try {
            await deleteSecretValue(SHOPIFY_SECRET_KEY);
            onUpdateSettings((previous) => ({
                ...previous,
                shop: {
                    storeDomain:
                        previous.shop?.storeDomain || domainInput || 'mein-shop.myshopify.com',
                    apiVersion: previous.shop?.apiVersion || '2025-01',
                    pollMin: previous.shop?.pollMin ?? 5,
                    lowStockThreshold: previous.shop?.lowStockThreshold ?? 5,
                },
            }));
            setTestResult(null);
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'info',
                text: t('packages.common.secretRemoved', {
                    name: t('packages.common.apiTokenFor', { name: t('packages.shop.name') }),
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.configSaveFailed', { name: t('packages.shop.name') }),
            });
        }
    };

    const handleTestConnection = async () => {
        if (testing) {
            return;
        }
        const cleanDomain =
            domainInput
                .trim()
                .toLowerCase()
                .replace(/^https?:\/\//, '')
                .split('/')[0] || '';

        if (!cleanDomain) {
            setStatusMessage({
                tone: 'error',
                text: t('packages.shop.domainRequired'),
            });
            return;
        }

        setTesting(true);
        setStatusMessage(null);
        try {
            const result = await testShopifyConnection({
                storeDomain: cleanDomain,
                accessToken: tokenInput.trim() || undefined,
                apiVersion: apiVersionInput.trim() || undefined,
            });
            setTestResult(result);
            setStatusMessage({
                tone: 'success',
                text: t('packages.shop.testSuccess', {
                    store: result.storeName,
                    currency: result.currency,
                }),
            });
        } catch (error: unknown) {
            setTestResult(null);
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.testFailed', { name: t('packages.shop.name') }),
            });
        } finally {
            setTesting(false);
        }
    };

    const activeScopes = testResult?.scopes || serverStatus?.scopes;

    return (
        <div className="space-y-6">
            <PackageSettingsHeader
                title={t('packages.shop.name')}
                slug="shop"
                widgetTypes={widgetTypes}
                badge={{
                    label: isLiveActive
                        ? t('packages.common.liveBadge')
                        : t('packages.common.demoBadge'),
                    tone: isLiveActive ? 'success' : 'neutral',
                }}
            />

            {statusMessage && (
                <PackageStatusBanner tone={statusMessage.tone} message={statusMessage.text} />
            )}

            <SettingsFieldGroup surface="card" className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">
                            {t('packages.shop.storeDomain')}
                        </label>
                        <input
                            type="text"
                            value={domainInput}
                            onChange={(event) => setDomainInput(event.target.value)}
                            placeholder={t('packages.shop.storePlaceholder')}
                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-medium text-slate-500">
                                {t('packages.shop.adminTokenLabel')}
                            </label>
                            <SecretStatusBadge
                                isLoading={loadingSecrets}
                                isSecretSet={secretTokenSaved}
                                isEnvSet={!secretTokenSaved && isEnvTokenSet}
                                secretLabel={t('packages.common.secretStatusStore')}
                                envLabel={t('packages.common.secretStatusEnv')}
                                unsetLabel={t('packages.common.secretStatusMissing')}
                            />
                        </div>
                        <input
                            type="password"
                            autoComplete="new-password"
                            value={tokenInput}
                            onChange={(event) => setTokenInput(event.target.value)}
                            placeholder={
                                effectiveTokenSaved
                                    ? t('common.secretKeepPlaceholder')
                                    : t('packages.shop.tokenPlaceholder')
                            }
                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">
                            {t('packages.shop.apiVersionLabel')}
                        </label>
                        <input
                            type="text"
                            value={apiVersionInput}
                            onChange={(event) => setApiVersionInput(event.target.value)}
                            placeholder="2025-01"
                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm tabular-nums focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">
                            {t('packages.shop.lowStockThresholdLabel')}
                        </label>
                        <input
                            type="number"
                            min={1}
                            max={500}
                            value={thresholdInput}
                            onChange={(event) => setThresholdInput(event.target.value)}
                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm tabular-nums focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                </div>

                {activeScopes &&
                    (activeScopes.orders !== null ||
                        activeScopes.products !== null ||
                        activeScopes.customers !== null) && (
                        <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-1.5 text-xs">
                            <div className="font-medium text-slate-700 dark:text-slate-200">
                                {t('packages.shop.scopesTitle')}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300">
                                {(
                                    [
                                        ['read_orders', activeScopes.orders],
                                        ['read_products', activeScopes.products],
                                        ['read_customers', activeScopes.customers],
                                    ] as const
                                ).map(([scopeName, granted]) => (
                                    <span
                                        key={scopeName}
                                        className="inline-flex items-center gap-1.5"
                                    >
                                        <i
                                            className={`ph text-sm ${
                                                granted === true
                                                    ? 'ph-check-circle text-green-600 dark:text-green-400'
                                                    : granted === false
                                                      ? 'ph-x-circle text-yellow-600 dark:text-yellow-400'
                                                      : 'ph-minus-circle text-slate-400'
                                            }`}
                                        ></i>
                                        <span className="font-mono text-[11px]">{scopeName}</span>
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={testing}
                            onClick={() => void handleTestConnection()}
                            className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                        >
                            <i
                                className={`ph text-sm ${
                                    testing ? 'ph-spinner animate-spin' : 'ph-plugs-connected'
                                }`}
                            ></i>
                            <span>{t('common.testConnection')}</span>
                        </button>

                        {secretTokenSaved && (
                            <button
                                type="button"
                                onClick={() => void handleDeleteToken()}
                                className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1.5 cursor-pointer"
                            >
                                <i className="ph ph-trash text-sm"></i>
                                <span>{t('packages.common.removeSecret', { name: 'Token' })}</span>
                            </button>
                        )}
                    </div>

                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveConfiguration()}
                        className="px-3.5 py-1.5 rounded-md bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                    >
                        <i
                            className={`ph text-sm ${
                                saving ? 'ph-spinner animate-spin' : 'ph-floppy-disk'
                            }`}
                        ></i>
                        <span>{t('packages.shop.saveConfiguration')}</span>
                    </button>
                </div>
            </SettingsFieldGroup>

            <IntervalSelector
                label={t('packages.common.pollIntervalFor', { name: t('packages.shop.name') })}
                description={t('packages.common.pollingCacheHint')}
                value={shopSettings.pollMin ?? 5}
                options={POLL_MINUTE_OPTIONS.map((minutes) => ({
                    value: minutes,
                    label: t('common.minShort', { min: minutes }),
                }))}
                onChange={(minutes) => {
                    onUpdateSettings((previous) => ({
                        ...previous,
                        mailShop: {
                            ...previous.mailShop,
                            shopifyPollMin: minutes,
                        },
                        shop: {
                            ...(previous.shop || {
                                storeDomain: domainInput || 'mein-shop.myshopify.com',
                                apiVersion: apiVersionInput || '2025-01',
                                lowStockThreshold: 5,
                            }),
                            pollMin: minutes,
                        },
                    }));
                    refreshAllWidgetQueries({ resetState: true });
                }}
            />

            <PackageStatusBanner
                tone="neutral"
                iconClass="ph ph-shield-check text-blue-600 dark:text-blue-400"
                title={t('packages.shop.serverEnvHintTitle')}
                message={t('packages.shop.secretHintBody')}
            />
        </div>
    );
};
