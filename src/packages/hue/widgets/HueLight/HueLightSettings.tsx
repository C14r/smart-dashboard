import React, { useEffect, useState } from 'react';
import { IconPicker } from '@/components/IconPicker';
import { useI18n } from '@/i18n';
import { fetchHueCatalog, type HueLightCatalogItem } from '@/packages/hue/api';
import { DEFAULT_HUE_WIDGET_ICONS, HUE_ICON_OPTIONS } from '@/packages/hue/hueIcons';
import { useSecretsVersion } from '@/services/secretsClient';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const HueLightSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const [lights, setLights] = useState<HueLightCatalogItem[]>([]);
    const [loading, setLoading] = useState(false);
    const secretsVersion = useSecretsVersion();

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        fetchHueCatalog(
            { bridgeIp: settings.hue.bridgeIp, apiUser: settings.hue.apiUser },
            controller.signal,
        )
            .then((res) => {
                if (!controller.signal.aborted) {
                    setLights(res.lights);
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setLights([]);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });
        return () => controller.abort();
    }, [settings.hue.bridgeIp, settings.hue.apiUser, secretsVersion]);

    const currentId = widget.detailValue || 'light-4';
    const hasMatchInCatalog = lights.some((l) => l.id === currentId);

    return (
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-medium text-slate-500">
                        {t('packages.hue.lightPlugSelectLabel')}
                    </label>
                    {loading && (
                        <span className="text-[11px] text-slate-400">
                            {t('packages.hue.loadingLights')}
                        </span>
                    )}
                </div>

                {lights.length > 0 && (
                    <select
                        value={hasMatchInCatalog ? currentId : '__custom__'}
                        onChange={(e) => {
                            const nextId = e.target.value;
                            if (nextId === '__custom__') {
                                return;
                            }
                            const chosen = lights.find((l) => l.id === nextId);
                            onUpdateWidget({
                                detailValue: nextId,
                                ...(chosen &&
                                (widget.title === 'Tischlampe' ||
                                    widget.title === 'Table Lamp' ||
                                    widget.title === 'Hue Einzellampe' ||
                                    widget.title === 'Hue Single Light' ||
                                    lights.some((l) => l.name === widget.title))
                                    ? { title: chosen.name }
                                    : {}),
                            });
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500 mb-2"
                    >
                        {!hasMatchInCatalog && (
                            <option value="__custom__">
                                {t('packages.hue.customOptionLabel', { id: currentId })}
                            </option>
                        )}
                        {lights.map((light) => (
                            <option key={light.id} value={light.id}>
                                {`${light.name} (${
                                    !light.reachable
                                        ? t('common.offline')
                                        : light.on
                                          ? `${t('common.on').toUpperCase()} · ${light.bri}%`
                                          : t('common.off').toUpperCase()
                                } · ID ${light.id})`}
                            </option>
                        ))}
                    </select>
                )}

                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    {t('packages.hue.lightIdManualLabel')}
                </label>
                <input
                    type="text"
                    value={currentId}
                    onChange={(e) => onUpdateWidget({ detailValue: e.target.value })}
                    placeholder={t('packages.hue.lightIdManualPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-accent-500"
                />
            </div>

            <IconPicker
                label={t('common.icon')}
                value={widget.icon}
                fallbackValue={DEFAULT_HUE_WIDGET_ICONS['hue:light']}
                options={HUE_ICON_OPTIONS}
                iconColorClass={widget.iconColor || 'text-amber-500'}
                ariaLabel={t('common.selectWidgetIconAria')}
                onChange={(icon) => onUpdateWidget({ icon })}
            />
        </div>
    );
};
