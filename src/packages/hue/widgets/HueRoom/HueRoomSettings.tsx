import React, { useEffect, useState } from 'react';
import { IconPicker } from '@/components/IconPicker';
import { useI18n } from '@/i18n';
import { fetchHueCatalog, type HueRoomCatalogItem } from '@/packages/hue/api';
import { DEFAULT_HUE_WIDGET_ICONS, HUE_ICON_OPTIONS } from '@/packages/hue/hueIcons';
import { useSecretsVersion } from '@/services/secretsClient';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const HueRoomSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const [rooms, setRooms] = useState<HueRoomCatalogItem[]>([]);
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
                    setRooms(res.rooms);
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setRooms([]);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });
        return () => controller.abort();
    }, [settings.hue.bridgeIp, settings.hue.apiUser, secretsVersion]);

    const currentId = widget.detailValue || 'room-1';
    const hasMatchInCatalog = rooms.some((r) => r.id === currentId);

    return (
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-medium text-slate-500">
                        {t('packages.hue.roomZoneSelectLabel')}
                    </label>
                    {loading && (
                        <span className="text-[11px] text-slate-400">
                            {t('packages.hue.loadingRooms')}
                        </span>
                    )}
                </div>

                {rooms.length > 0 && (
                    <select
                        value={hasMatchInCatalog ? currentId : '__custom__'}
                        onChange={(e) => {
                            const nextId = e.target.value;
                            if (nextId === '__custom__') {
                                return;
                            }
                            const chosen = rooms.find((r) => r.id === nextId);
                            onUpdateWidget({
                                detailValue: nextId,
                                ...(chosen &&
                                (widget.title === 'Wohnzimmer' ||
                                    widget.title === 'Living Room' ||
                                    widget.title === 'Hue Raumschalter' ||
                                    widget.title === 'Hue Room Switch' ||
                                    rooms.some((r) => r.name === widget.title))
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
                        {rooms.map((room) => (
                            <option key={room.id} value={room.id}>
                                {t('packages.hue.roomOptionSummary', {
                                    name: room.name,
                                    type: room.type,
                                    count: room.lightsCount,
                                    id: room.id,
                                })}
                            </option>
                        ))}
                    </select>
                )}

                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    {t('packages.hue.roomIdManualLabel')}
                </label>
                <input
                    type="text"
                    value={currentId}
                    onChange={(e) => onUpdateWidget({ detailValue: e.target.value })}
                    placeholder={t('packages.hue.roomIdManualPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-accent-500"
                />
            </div>

            <IconPicker
                label={t('common.icon')}
                value={widget.icon}
                fallbackValue={DEFAULT_HUE_WIDGET_ICONS['hue:room']}
                options={HUE_ICON_OPTIONS}
                iconColorClass={widget.iconColor || 'text-amber-500'}
                ariaLabel={t('common.selectWidgetIconAria')}
                onChange={(icon) => onUpdateWidget({ icon })}
            />
        </div>
    );
};
