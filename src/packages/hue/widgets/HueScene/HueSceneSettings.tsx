import React, { useEffect, useMemo, useState } from 'react';
import { IconPicker } from '@/components/IconPicker';
import { useI18n } from '@/i18n';
import {
    fetchHueCatalog,
    type HueRoomCatalogItem,
    type HueSceneCatalogItem,
} from '@/packages/hue/api';
import { DEFAULT_HUE_WIDGET_ICONS, HUE_ICON_OPTIONS } from '@/packages/hue/hueIcons';
import { useSecretsVersion } from '@/services/secretsClient';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const HueSceneSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t, messages } = useI18n();
    const [rooms, setRooms] = useState<HueRoomCatalogItem[]>([]);
    const [scenes, setScenes] = useState<HueSceneCatalogItem[]>([]);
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
                    setScenes(res.scenes);
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setRooms([]);
                    setScenes([]);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });
        return () => controller.abort();
    }, [settings.hue.bridgeIp, settings.hue.apiUser, secretsVersion]);

    const selectedGroup = widget.hueGroupId || '';
    const filteredScenes = useMemo(() => {
        const list = selectedGroup
            ? scenes.filter((s) => s.group === selectedGroup)
            : scenes;
        const uniqueNames = Array.from(new Set(list.map((s) => s.name)));
        return uniqueNames;
    }, [scenes, selectedGroup]);

    const currentScene = widget.detailValue || 'Abend';
    const translateScene = (sceneName: string): string =>
        (messages.packages.hue.scenes as Record<string, string>)[sceneName] ?? sceneName;

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-medium text-slate-500">
                        {t('packages.hue.sceneTargetGroupLabel')}
                    </label>
                    {loading && (
                        <span className="text-[11px] text-slate-400">
                            {t('packages.hue.loadingCatalog')}
                        </span>
                    )}
                </div>
                <select
                    value={selectedGroup}
                    onChange={(e) => onUpdateWidget({ hueGroupId: e.target.value || undefined })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                >
                    <option value="">{t('packages.hue.allRoomsAuto')}</option>
                    {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                            {r.name} (ID {r.id})
                        </option>
                    ))}
                </select>
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.hue.sceneDefaultLabel')}
                </label>

                {filteredScenes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                        {filteredScenes.map((sc) => (
                            <button
                                key={sc}
                                type="button"
                                onClick={() => onUpdateWidget({ detailValue: sc })}
                                className={`${
                                    currentScene.toLowerCase() === sc.toLowerCase()
                                        ? 'bg-amber-500 text-slate-950 font-semibold'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors`}
                            >
                                {translateScene(sc)}
                            </button>
                        ))}
                    </div>
                )}

                <input
                    type="text"
                    value={currentScene}
                    onChange={(e) => onUpdateWidget({ detailValue: e.target.value })}
                    placeholder={t('packages.hue.scenePlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                />
            </div>

            <IconPicker
                label={t('quickEdit.iconLabel')}
                value={widget.icon}
                fallbackValue={DEFAULT_HUE_WIDGET_ICONS['hue:scene']}
                options={HUE_ICON_OPTIONS}
                iconColorClass={widget.iconColor || 'text-amber-500'}
                ariaLabel={t('quickEdit.selectIconAria')}
                onChange={(icon) => onUpdateWidget({ icon })}
            />
        </div>
    );
};
