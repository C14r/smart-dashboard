import React, { useEffect, useMemo, useState } from 'react';
import {
    fetchHueCatalog,
    type HueRoomCatalogItem,
    type HueSceneCatalogItem,
} from '@/packages/hue/api';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const HueSceneSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const [rooms, setRooms] = useState<HueRoomCatalogItem[]>([]);
    const [scenes, setScenes] = useState<HueSceneCatalogItem[]>([]);
    const [loading, setLoading] = useState(false);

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
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [settings.hue.bridgeIp, settings.hue.apiUser]);

    const selectedGroup = widget.hueGroupId || '';
    const filteredScenes = useMemo(() => {
        const list = selectedGroup
            ? scenes.filter((s) => s.group === selectedGroup)
            : scenes;
        const uniqueNames = Array.from(new Set(list.map((s) => s.name)));
        return uniqueNames;
    }, [scenes, selectedGroup]);

    const currentScene = widget.detailValue || 'Abend';

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-medium text-slate-500">
                        Ziel-Raum / Gruppe für Szenen
                    </label>
                    {loading && <span className="text-[11px] text-slate-400">Lädt Katalog...</span>}
                </div>
                <select
                    value={selectedGroup}
                    onChange={(e) => onUpdateWidget({ hueGroupId: e.target.value || undefined })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                >
                    <option value="">Alle Räume / Automatik</option>
                    {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                            {r.name} (ID {r.id})
                        </option>
                    ))}
                </select>
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Standard-Szene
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
                                {sc}
                            </button>
                        ))}
                    </div>
                )}

                <input
                    type="text"
                    value={currentScene}
                    onChange={(e) => onUpdateWidget({ detailValue: e.target.value })}
                    placeholder="z. B. Abend, Fokus, Kino"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                />
            </div>
        </div>
    );
};
