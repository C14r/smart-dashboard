import React, { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { fetchPortainerEndpoints } from '@/packages/docker/api';
import { useSecretsVersion } from '@/services/secretsClient';
import type { PortainerEndpointItem, WidgetSettingsProps } from '@/types/dashboard';

export const DockerContainersSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const secretsVersion = useSecretsVersion();
    const [endpoints, setEndpoints] = useState<PortainerEndpointItem[]>([]);

    const portainerUrl = settings.docker.portainerUrl;
    const authMode = settings.docker.portainerAuthMode ?? 'apiKey';
    const username = settings.docker.portainerUsername ?? '';
    const allowSelfSigned = settings.docker.portainerAllowSelfSigned ?? false;

    useEffect(() => {
        const controller = new AbortController();
        fetchPortainerEndpoints(
            { portainerUrl, authMode, username, allowSelfSigned },
            controller.signal,
        )
            .then((response) => {
                if (!controller.signal.aborted) {
                    setEndpoints(response.endpoints || []);
                }
            })
            .catch(() => undefined);
        return () => controller.abort();
    }, [portainerUrl, authMode, username, allowSelfSigned, secretsVersion]);

    const currentConfig = (widget.config ?? {}) as Record<string, unknown>;
    const stackFilter =
        typeof currentConfig.stackFilter === 'string' ? currentConfig.stackFilter : '';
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
                    {t('packages.docker.portainerEndpointLabel')}
                </label>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(event) => onUpdateWidget({ detailValue: event.target.value })}
                    placeholder={settings.docker.portainerEndpointId || '1'}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm tabular-nums focus:outline-none focus:border-accent-500"
                />
                {endpoints.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                        {endpoints.map((endpoint) => {
                            const active =
                                widget.detailValue === endpoint.id ||
                                widget.detailValue === endpoint.name;
                            return (
                                <button
                                    key={endpoint.id}
                                    type="button"
                                    onClick={() => onUpdateWidget({ detailValue: endpoint.id })}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                                        active
                                            ? 'bg-accent-600 text-accent-contrast'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    }`}
                                >
                                    {endpoint.name} (#{endpoint.id})
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.docker.stackFilterLabel')}
                </label>
                <input
                    type="text"
                    value={stackFilter}
                    onChange={(event) =>
                        onUpdateWidget({
                            config: {
                                ...currentConfig,
                                stackFilter: event.target.value,
                            },
                        })
                    }
                    placeholder={t('packages.docker.stackFilterPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                />
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.docker.confirmOverrideLabel')}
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
                            {option === 'global'
                                ? t('common.global')
                                : t(`packages.docker.confirmOverride_${option}`)}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
