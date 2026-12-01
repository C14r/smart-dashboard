import React, { useState } from 'react';
import { SecretReferencesPanel } from '@/components/SecretReferencesPanel';
import { useI18n } from '@/i18n';
import {
    DEFAULT_WEBHOOK_CONFIG,
    resolveWebhookConfig,
    triggerWebhookAction,
    type WebhookConfig,
    type WebhookHttpMethod,
    type WebhookTriggerResponsePayload,
} from '@/packages/core/api';
import type { WidgetSettingsProps } from '@/types/dashboard';

const METHODS: WebhookHttpMethod[] = ['POST', 'PUT', 'PATCH', 'GET'];

const WEBHOOK_PRESETS: Array<{
    key: string;
    labelKey: string;
    patch: WebhookConfig;
}> = [
    {
        key: 'httpbin',
        labelKey: 'packages.core.webhookPresetEcho',
        patch: { ...DEFAULT_WEBHOOK_CONFIG },
    },
    {
        key: 'home-assistant',
        labelKey: 'packages.core.webhookPresetHa',
        patch: {
            url: 'https://ha.example.com/api/webhook/living_room_scene',
            method: 'POST',
            headersText: '',
            payloadText: '{\n  "scene": "evening"\n}',
            confirmBeforeTrigger: false,
            actionLabel: 'Szene starten',
        },
    },
    {
        key: 'n8n',
        labelKey: 'packages.core.webhookPresetN8n',
        patch: {
            url: 'https://n8n.example.com/webhook/dashboard-action',
            method: 'POST',
            headersText: 'Authorization: Bearer {{secret:n8n_token}}',
            payloadText: '{\n  "trigger": "manual"\n}',
            confirmBeforeTrigger: true,
            actionLabel: 'Workflow starten',
        },
    },
];

export const WebhookSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const config = resolveWebhookConfig(widget.config);
    const [showSecrets, setShowSecrets] = useState(false);
    const [testing, setTesting] = useState(false);
    const [testError, setTestError] = useState<string | null>(null);
    const [testResult, setTestResult] = useState<WebhookTriggerResponsePayload | null>(null);

    const updateConfig = (patch: Partial<WebhookConfig>) => {
        onUpdateWidget({
            config: {
                ...config,
                ...patch,
            },
        });
    };

    const jsonError = (() => {
        if (config.method === 'GET' || !config.payloadText.trim()) {return null;}
        try {
            JSON.parse(config.payloadText);
            return null;
        } catch {
            return t('packages.core.webhookPayloadInvalidJson');
        }
    })();

    const handleTestTrigger = async () => {
        if (!config.url.trim()) {return;}
        setTesting(true);
        setTestError(null);
        try {
            const res = await triggerWebhookAction({
                url: config.url,
                method: config.method,
                headersText: config.headersText,
                payloadText: config.payloadText,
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
                    {t('packages.core.webhookPresetsLabel')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {WEBHOOK_PRESETS.map((preset) => (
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
                            updateConfig({ method: e.target.value as WebhookHttpMethod })
                        }
                        aria-label={t('packages.core.httpMethodLabel')}
                        className="w-full sm:w-24 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-accent-500"
                    >
                        {METHODS.map((m) => (
                            <option key={m} value={m}>
                                {m}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.webhookUrlLabel')}
                    </label>
                    <input
                        type="url"
                        value={config.url}
                        onChange={(e) => updateConfig({ url: e.target.value })}
                        placeholder="https://example.com/webhook"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                    />
                </div>
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.core.webhookActionLabel')}
                </label>
                <input
                    type="text"
                    value={config.actionLabel}
                    onChange={(e) => updateConfig({ actionLabel: e.target.value })}
                    placeholder={t('packages.core.webhookActionPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 px-4">
                <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.core.webhookConfirmSettingTitle')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.core.webhookConfirmSettingDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            updateConfig({
                                confirmBeforeTrigger: !config.confirmBeforeTrigger,
                            })
                        }
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                            config.confirmBeforeTrigger
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                    >
                        {config.confirmBeforeTrigger ? t('common.on') : t('common.off')}
                    </button>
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
                        placeholder={'Authorization: Bearer ...\nX-Webhook-Secret: ...'}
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

            {config.method !== 'GET' && (
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.webhookPayloadLabel')}
                    </label>
                    <textarea
                        rows={3}
                        value={config.payloadText}
                        onChange={(e) => updateConfig({ payloadText: e.target.value })}
                        placeholder='{"action": "toggle"}'
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                    />
                    {jsonError && (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                            {jsonError}
                        </div>
                    )}
                </div>
            )}

            <SecretReferencesPanel
                headersText={config.headersText}
                bodyOrPayloadText={config.payloadText}
                bodyFieldKind="payload"
                onInsertHeaderLine={(headerLine) => {
                    const nextHeaders = config.headersText.trim()
                        ? `${config.headersText.trimEnd()}\n${headerLine}`
                        : headerLine;
                    setShowSecrets(true);
                    updateConfig({ headersText: nextHeaders });
                }}
                onInsertBodyPlaceholder={(placeholder) => {
                    const nextPayload = config.payloadText.trim()
                        ? `${config.payloadText}${placeholder}`
                        : `{"secret": "${placeholder}"}`;
                    updateConfig({ payloadText: nextPayload });
                }}
            />

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {t('packages.core.webhookTestTitle')}
                    </span>
                    <button
                        type="button"
                        disabled={testing || !config.url.trim()}
                        onClick={() => void handleTestTrigger()}
                        className="px-3 py-1.5 rounded-lg bg-accent-600 hover:bg-accent-700 disabled:opacity-40 text-accent-contrast text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                        <i
                            className={`ph ${testing ? 'ph-spinner animate-spin' : 'ph-lightning'} text-xs`}
                        ></i>
                        <span>
                            {testing
                                ? t('packages.core.webhookSending')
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
                    <div className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                            <span
                                className={`font-semibold tabular-nums ${
                                    testResult.ok
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-red-600 dark:text-red-400'
                                }`}
                            >
                                HTTP {testResult.status} {testResult.statusText}
                            </span>
                            <span className="text-[11px] text-slate-400 tabular-nums">
                                {testResult.latencyMs} ms
                            </span>
                        </div>
                        {testResult.responsePreview && (
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                {testResult.responsePreview}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
