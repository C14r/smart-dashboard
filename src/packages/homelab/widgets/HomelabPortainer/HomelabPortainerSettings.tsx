import React, { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { fetchPortainerEndpoints } from '@/packages/homelab/api';
import { useSecretsVersion } from '@/services/secretsClient';
import type { PortainerEndpointItem, WidgetSettingsProps } from '@/types/dashboard';

export const HomelabPortainerSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const secretsVersion = useSecretsVersion();
    const [endpoints, setEndpoints] = useState<PortainerEndpointItem[]>([]);

    const portainerUrl = settings.network.portainerUrl;
    const authMode = settings.network.portainerAuthMode ?? 'apiKey';
    const username = settings.network.portainerUsername ?? '';
    const allowSelfSigned = settings.network.portainerAllowSelfSigned ?? false;

    useEffect(() => {
        const controller = new AbortController();
        fetchPortainerEndpoints(
            { portainerUrl, authMode, username, allowSelfSigned },
            controller.signal,
        )
            .then((res) => {
                if (!controller.signal.aborted) {
                    setEndpoints(res.endpoints || []);
                }
            })
            .catch(() => undefined);
        return () => controller.abort();
    }, [portainerUrl, authMode, username, allowSelfSigned, secretsVersion]);

    const currentConfig = (widget.config ?? {}) as Record<string, unknown>;
    const stackFilter = typeof currentConfig.stackFilter === 'string' ? currentConfig.stackFilter : '';
    const confirmOverride =
        typeof currentConfig.confirmActions === 'boolean'
            ? currentConfig.confirmActions
                ? 'always'
                : 'never'
            : 'global';

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.homelab.portainerEndpointLabel')}
                </label>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(e) => onUpdateWidget({ detailValue: e.target.value })}
                    placeholder={settings.network.portainerEndpointId || '1'}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm tabular-nums focus:outline-none focus:border-accent-500"
                />
                {endpoints.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                        {endpoints.map((ep) => {
                            const active =
                                widget.detailValue === ep.id || widget.detailValue === ep.name;
                            return (
                                <button
                                    key={ep.id}
                                    type="button"
                                    onClick={() => onUpdateWidget({ detailValue: ep.id })}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                                        active
                                            ? 'bg-accent-600 text-accent-contrast'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    }`}
                                >
                                    {ep.name} (#{ep.id})
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.homelab.stackFilterLabel')}
                </label>
                <input
                    type="text"
                    value={stackFilter}
                    onChange={(e) =>
                        onUpdateWidget({
                            config: {
                                ...currentConfig,
                                stackFilter: e.target.value,
                            },
                        })
                    }
                    placeholder={t('packages.homelab.stackFilterPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                />
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.homelab.confirmOverrideLabel')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {(['global', 'always', 'never'] as const).map((option) => (
                        <button
                            key={option}
                            type="button"
                            onClick={() =>
                                onUpdateWidget({
                                    config: {
                                        ...currentConfig,
                                        confirmActions:
                                            option === 'global'
                                                ? undefined
                                                : option === 'always',
                                    },
                                })
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                                confirmOverride === option
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            {t(`packages.homelab.confirmOverride_${option}`)}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
