import React, { useState } from 'react';
import { MOCK_SERVICES } from '@/packages/homelab/mock';
import type { WidgetSettingsProps } from '@/types/dashboard';

const DEFAULT_TARGETS = MOCK_SERVICES.map((svc) => ({
    name: svc.name,
    url: svc.url,
}));

const TIMEOUT_OPTIONS = [1000, 2500, 5000] as const;

export const HomelabUptimeSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const [newName, setNewName] = useState('');
    const [newUrl, setNewUrl] = useState('');

    const hasCustomTargets = Boolean(widget.uptimeTargets && widget.uptimeTargets.length > 0);
    const activeTargets = hasCustomTargets ? widget.uptimeTargets! : DEFAULT_TARGETS;
    const timeoutMs = Number(widget.detailValue) || 2500;

    const handleAddTarget = (e: React.FormEvent) => {
        e.preventDefault();
        const cleanName = newName.trim();
        const cleanUrl = newUrl.trim();
        if (!cleanName || !cleanUrl) return;
        const baseList = hasCustomTargets ? [...widget.uptimeTargets!] : [...DEFAULT_TARGETS];
        if (baseList.length >= 8) return;
        onUpdateWidget({
            uptimeTargets: [...baseList, { name: cleanName, url: cleanUrl }],
        });
        setNewName('');
        setNewUrl('');
    };

    const handleRemoveTarget = (idx: number) => {
        const baseList = hasCustomTargets ? [...widget.uptimeTargets!] : [...DEFAULT_TARGETS];
        const next = baseList.filter((_, i) => i !== idx);
        onUpdateWidget({
            uptimeTargets: next.length > 0 ? next : undefined,
        });
    };

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Antwort-Timeout
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {TIMEOUT_OPTIONS.map((ms) => (
                        <button
                            key={ms}
                            type="button"
                            onClick={() => onUpdateWidget({ detailValue: String(ms) })}
                            className={`${
                                timeoutMs === ms
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                            } px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors`}
                        >
                            {ms} ms
                        </button>
                    ))}
                </div>
            </div>

            <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-slate-500">
                        Überwachte Dienste ({activeTargets.length}/8)
                    </label>
                    {hasCustomTargets && (
                        <button
                            type="button"
                            onClick={() => onUpdateWidget({ uptimeTargets: undefined })}
                            className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                            Standard wiederherstellen
                        </button>
                    )}
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    {activeTargets.map((target, idx) => (
                        <div
                            key={`${target.name}-${target.url}-${idx}`}
                            className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-slate-900"
                        >
                            <div className="min-w-0">
                                <div className="text-xs font-medium truncate">{target.name}</div>
                                <div className="text-[11px] text-slate-400 truncate">
                                    {target.url}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleRemoveTarget(idx)}
                                aria-label={`${target.name} entfernen`}
                                className="w-7 h-7 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            >
                                <i className="ph ph-trash text-sm"></i>
                            </button>
                        </div>
                    ))}
                </div>

                {activeTargets.length < 8 && (
                    <form onSubmit={handleAddTarget} className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2 pt-1">
                        <input
                            type="text"
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="Name (z. B. Proxmox)"
                            aria-label="Dienstname"
                            className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                        />
                        <input
                            type="text"
                            value={newUrl}
                            onChange={(e) => setNewUrl(e.target.value)}
                            placeholder="Host / URL (z. B. 192.168.178.10:8006)"
                            aria-label="Dienst-URL oder Host"
                            className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                        />
                        <button
                            type="submit"
                            disabled={!newName.trim() || !newUrl.trim()}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                        >
                            Hinzufügen
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};
