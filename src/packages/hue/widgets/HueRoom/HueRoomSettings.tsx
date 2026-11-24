import React, { useEffect, useState } from 'react';
import { fetchHueCatalog, type HueRoomCatalogItem } from '@/packages/hue/api';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const HueRoomSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const [rooms, setRooms] = useState<HueRoomCatalogItem[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        fetchHueCatalog(
            { bridgeIp: settings.hue.bridgeIp, apiUser: settings.hue.apiUser },
            controller.signal,
        )
            .then((res) => {
                if (!controller.signal.aborted) setRooms(res.rooms);
            })
            .catch(() => {
                if (!controller.signal.aborted) setRooms([]);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [settings.hue.bridgeIp, settings.hue.apiUser]);

    const currentId = widget.detailValue || 'room-1';
    const hasMatchInCatalog = rooms.some((r) => r.id === currentId);

    return (
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-medium text-slate-500">
                        Hue Raum / Zone auswählen
                    </label>
                    {loading && <span className="text-[11px] text-slate-400">Lädt Räume...</span>}
                </div>

                {rooms.length > 0 && (
                    <select
                        value={hasMatchInCatalog ? currentId : '__custom__'}
                        onChange={(e) => {
                            const nextId = e.target.value;
                            if (nextId === '__custom__') return;
                            const chosen = rooms.find((r) => r.id === nextId);
                            onUpdateWidget({
                                detailValue: nextId,
                                ...(chosen &&
                                (widget.title === 'Wohnzimmer' ||
                                    widget.title === 'Hue Raumschalter' ||
                                    rooms.some((r) => r.name === widget.title))
                                    ? { title: chosen.name }
                                    : {}),
                            });
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500 mb-2"
                    >
                        {!hasMatchInCatalog && (
                            <option value="__custom__">Benutzerdefiniert ({currentId})</option>
                        )}
                        {rooms.map((room) => (
                            <option key={room.id} value={room.id}>
                                {room.name} ({room.type} · {room.lightsCount} Lampen · ID {room.id})
                            </option>
                        ))}
                    </select>
                )}

                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Raum-ID (manuell oder von Bridge)
                </label>
                <input
                    type="text"
                    value={currentId}
                    onChange={(e) => onUpdateWidget({ detailValue: e.target.value })}
                    placeholder="z. B. 1 oder room-1"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-blue-500"
                />
            </div>
        </div>
    );
};
