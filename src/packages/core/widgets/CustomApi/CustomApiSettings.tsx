import React, { useState } from 'react';
import { SecretReferencesPanel } from '@/components/SecretReferencesPanel';
import { useI18n } from '@/i18n';
import {
    DEFAULT_CUSTOM_API_CONFIG,
    fetchCustomApiTile,
    resolveCustomApiConfig,
    type CustomApiConfig,
    type CustomApiResponsePayload,
    type CustomApiThresholdMode,
} from '@/packages/core/api';
import type { WidgetSettingsProps } from '@/types/dashboard';

const POLL_PRESETS = [30, 60, 300, 900] as const;

const API_PRESETS: Array<{
    key: string;
    labelKey: string;
    patch: CustomApiConfig;
}> = [
    {
        key: 'open-meteo',
        labelKey: 'packages.core.customApiPresetWeather',
        patch: { ...DEFAULT_CUSTOM_API_CONFIG },
    },
    {
        key: 'fx-eur-usd',
        labelKey: 'packages.core.customApiPresetFx',
        patch: {
            url: 'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,CHF',
            method: 'GET',
            headersText: '',
            bodyText: '',
            template: '1 EUR = {{rates.USD}} USD',
            secondaryTemplate: 'CHF {{rates.CHF}} · {{date}}',
            pollSec: 300,
            thresholdMode: 'none',
            linkUrl: '',
        },
    },
    {
        key: 'github-node',
        labelKey: 'packages.core.customApiPresetGithub',
        patch: {
            url: 'https://api.github.com/repos/nodejs/node',
            method: 'GET',
            headersText: '',
            bodyText: '',
            template: '{{stargazers_count}} ★',
            secondaryTemplate: 'Offene Issues: {{open_issues_count}}',
            pollSec: 300,
            thresholdMode: 'none',
            linkUrl: 'https://github.com/nodejs/node',
        },
    },
];

export const CustomApiSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const config = resolveCustomApiConfig(widget.config);
    const [showSecrets, setShowSecrets] = useState(false);
    const [testing, setTesting] = useState(false);
    const [testError, setTestError] = useState<string | null>(null);
    const [testResult, setTestResult] = useState<CustomApiResponsePayload | null>(null);

    const updateConfig = (patch: Partial<CustomApiConfig>) => {
        onUpdateWidget({
            config: {
                ...config,
                ...patch,
            },
        });
    };

    const handleTestApi = async () => {
        if (!config.url.trim()) {return;}
        setTesting(true);
        setTestError(null);
        try {
            const res = await fetchCustomApiTile({
                ...config,
                includePaths: true,
                forceRefresh: true,
            });
            setTestResult(res);
        } catch (error) {
            setTestResult(null);
            setTestError(
                error instanceof Error && error.message ? error.message : t('common.unknownError'),
            );
        } finally {
            setTesting(false);
        }
    };

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.core.customApiPresetsLabel')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {API_PRESETS.map((preset) => (
                        <button
                            key={preset.key}
                            type="button"
                            onClick={() => {
                                setTestResult(null);
                                setTestError(null);
                                updateConfig(preset.patch);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer transition-colors"
                        >
                            {t(preset.labelKey)}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-2">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.httpMethodLabel')}
                    </label>
                    <select
                        value={config.method}
                        onChange={(e) =>
                            updateConfig({ method: e.target.value === 'POST' ? 'POST' : 'GET' })
                        }
                        aria-label={t('packages.core.httpMethodLabel')}
                        className="w-full sm:w-24 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-accent-500"
                    >
                        <option value="GET">GET</option>
                        <option value="POST">POST</option>
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.customApiUrlLabel')}
                    </label>
                    <input
                        type="url"
                        value={config.url}
                        onChange={(e) => updateConfig({ url: e.target.value })}
                        placeholder="https://api.example.com/status"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.customApiTemplateLabel')}
                    </label>
                    <input
                        type="text"
                        value={config.template}
                        onChange={(e) => updateConfig({ template: e.target.value })}
                        placeholder="{{sensors.temp}} °C"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                    />
                </div>

                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.customApiSecondaryLabel')}
                    </label>
                    <input
                        type="text"
                        value={config.secondaryTemplate}
                        onChange={(e) => updateConfig({ secondaryTemplate: e.target.value })}
                        placeholder="{{stats.active_users}} Nutzer"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                    />
                </div>
            </div>

            <div className="text-[11px] text-slate-400">
                {t('packages.core.customApiTemplateHint')}
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.core.customApiPollLabel')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {POLL_PRESETS.map((sec) => (
                        <button
                            key={sec}
                            type="button"
                            onClick={() => updateConfig({ pollSec: sec })}
                            className={`${
                                config.pollSec === sec
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                            } px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors`}
                        >
                            {sec < 60
                                ? `${sec}s`
                                : `${Math.round(sec / 60)}m`}
                        </button>
                    ))}
                </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="block text-xs font-medium text-slate-500">
                    {t('packages.core.customApiThresholdsLabel')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                        value={config.thresholdMode}
                        onChange={(e) =>
                            updateConfig({
                                thresholdMode: e.target.value as CustomApiThresholdMode,
                            })
                        }
                        aria-label={t('packages.core.customApiThresholdsLabel')}
                        className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                    >
                        <option value="none">{t('packages.core.thresholdNone')}</option>
                        <option value="above">{t('packages.core.thresholdAbove')}</option>
                        <option value="below">{t('packages.core.thresholdBelow')}</option>
                    </select>

                    {config.thresholdMode !== 'none' && (
                        <>
                            <input
                                type="number"
                                step="any"
                                value={config.warnThreshold ?? ''}
                                onChange={(e) =>
                                    updateConfig({
                                        warnThreshold:
                                            e.target.value === ''
                                                ? undefined
                                                : Number(e.target.value),
                                    })
                                }
                                placeholder={t('packages.core.thresholdWarnPlaceholder')}
                                aria-label={t('packages.core.thresholdWarnPlaceholder')}
                                className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-accent-500"
                            />
                            <input
                                type="number"
                                step="any"
                                value={config.critThreshold ?? ''}
                                onChange={(e) =>
                                    updateConfig({
                                        critThreshold:
                                            e.target.value === ''
                                                ? undefined
                                                : Number(e.target.value),
                                    })
                                }
                                placeholder={t('packages.core.thresholdCritPlaceholder')}
                                aria-label={t('packages.core.thresholdCritPlaceholder')}
                                className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-accent-500"
                            />
                        </>
                    )}
                </div>
                <div className="text-[11px] text-slate-400">
                    {t('packages.core.customApiThresholdsHint')}
                </div>
            </div>

            <div>
                <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-slate-500">
                        {t('packages.core.customHeadersLabel')}
                    </label>
                    <button
                        type="button"
                        onClick={() => setShowSecrets((v) => !v)}
                        className="text-[11px] text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                    >
                        {showSecrets
                            ? t('packages.core.hideHeadersBtn')
                            : t('packages.core.showHeadersBtn')}
                    </button>
                </div>
                {showSecrets ? (
                    <textarea
                        rows={2}
                        value={config.headersText}
                        onChange={(e) => updateConfig({ headersText: e.target.value })}
                        placeholder={'Authorization: Bearer ...\nX-Api-Key: ...'}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                    />
                ) : (
                    <button
                        type="button"
                        onClick={() => setShowSecrets(true)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left text-xs text-slate-400 cursor-pointer hover:border-slate-300 dark:hover:border-slate-600"
                    >
                        {config.headersText.trim()
                            ? t('packages.core.headersConfiguredMasked', {
                                  count: config.headersText
                                      .split(/\r?\n/)
                                      .filter((l) => l.trim().includes(':')).length,
                              })
                            : t('packages.core.headersEmptyClickToAdd')}
                    </button>
                )}
            </div>

            {config.method === 'POST' && (
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.requestBodyLabel')}
                    </label>
                    <textarea
                        rows={3}
                        value={config.bodyText}
                        onChange={(e) => updateConfig({ bodyText: e.target.value })}
                        placeholder='{"query": "status"}'
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                    />
                </div>
            )}

            <SecretReferencesPanel
                headersText={config.headersText}
                bodyOrPayloadText={config.bodyText}
                bodyFieldKind="body"
                onInsertHeaderLine={(headerLine) => {
                    const nextHeaders = config.headersText.trim()
                        ? `${config.headersText.trimEnd()}\n${headerLine}`
                        : headerLine;
                    setShowSecrets(true);
                    updateConfig({ headersText: nextHeaders });
                }}
                onInsertBodyPlaceholder={(placeholder) => {
                    const nextBody = config.bodyText.trim()
                        ? `${config.bodyText}${placeholder}`
                        : `{"token": "${placeholder}"}`;
                    updateConfig({
                        method: 'POST',
                        bodyText: nextBody,
                    });
                }}
            />

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.core.customApiLinkLabel')}
                </label>
                <input
                    type="url"
                    value={config.linkUrl || ''}
                    onChange={(e) => updateConfig({ linkUrl: e.target.value })}
                    placeholder="https://status.example.com"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                />
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {t('packages.core.customApiTestTitle')}
                    </span>
                    <button
                        type="button"
                        disabled={testing || !config.url.trim()}
                        onClick={() => void handleTestApi()}
                        className="px-3 py-1.5 rounded-lg bg-accent-600 hover:bg-accent-700 disabled:opacity-40 text-accent-contrast text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                        <i
                            className={`ph ${testing ? 'ph-spinner animate-spin' : 'ph-play'} text-xs`}
                        ></i>
                        <span>
                            {testing
                                ? t('packages.core.testingBtn')
                                : t('packages.core.testNowBtn')}
                        </span>
                    </button>
                </div>

                {testError && (
                    <div className="px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                        {testError}
                    </div>
                )}

                {testResult && (
                    <div className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                                    {testResult.renderedValue}
                                </span>
                                {config.thresholdMode !== 'none' && (
                                    <span
                                        className={`text-[11px] font-semibold shrink-0 ${
                                            testResult.thresholdState === 'crit'
                                                ? 'text-red-600 dark:text-red-400'
                                                : testResult.thresholdState === 'warn'
                                                  ? 'text-amber-600 dark:text-amber-400'
                                                  : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                    >
                                        {testResult.thresholdState === 'crit'
                                            ? t('packages.core.customApiStateCrit')
                                            : testResult.thresholdState === 'warn'
                                              ? t('packages.core.customApiStateWarn')
                                              : t('packages.core.customApiStateNormal')}
                                    </span>
                                )}
                            </div>
                            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                                HTTP {testResult.statusCode} · {testResult.latencyMs} ms
                            </span>
                        </div>
                        {testResult.availablePaths && testResult.availablePaths.length > 0 && (
                            <div className="space-y-1">
                                <div className="text-[11px] text-slate-400">
                                    {t('packages.core.customApiFoundPaths')}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {testResult.availablePaths.map((entry) => (
                                        <button
                                            key={entry.path}
                                            type="button"
                                            onClick={() =>
                                                updateConfig({
                                                    template: `{{${entry.path}}}`,
                                                })
                                            }
                                            title={entry.preview}
                                            className="px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-accent-500 text-[11px] font-mono text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                                        >
                                            {entry.path}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
