import React, { useState } from 'react';
import { useI18n } from '@/i18n';
import {
    fetchBookmarkStatus,
    resolveBookmarkConfig,
    type BookmarkConfig,
    type BookmarkStatusPayload,
} from '@/packages/core/api';
import { normalizeBookmarkHref } from '@/packages/core/widgets/Bookmark/Bookmark';
import type { WidgetSettingsProps } from '@/types/dashboard';

const CHECK_INTERVALS = [30, 60, 300] as const;

export const BookmarkSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const normalizedPreview = normalizeBookmarkHref(widget.detailValue);
    const isHttpTarget = /^https?:\/\//i.test(normalizedPreview);
    const config = resolveBookmarkConfig(widget.config);

    const [checking, setChecking] = useState(false);
    const [checkResult, setCheckResult] = useState<BookmarkStatusPayload | null>(null);
    const [checkError, setCheckError] = useState<string | null>(null);

    const updateConfig = (patch: Partial<BookmarkConfig>) => {
        onUpdateWidget({
            config: {
                ...config,
                ...patch,
            },
        });
    };

    const handleTestNow = async () => {
        if (!isHttpTarget) {
            return;
        }
        setChecking(true);
        setCheckError(null);
        try {
            const res = await fetchBookmarkStatus({
                url: normalizedPreview,
                checkIntervalSec: config.checkIntervalSec,
                forceRefresh: true,
            });
            setCheckResult(res);
        } catch (error) {
            setCheckResult(null);
            setCheckError(
                error instanceof Error && error.message ? error.message : t('common.unknownError'),
            );
        } finally {
            setChecking(false);
        }
    };

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('common.targetUrl')}
                </label>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(e) => {
                        setCheckResult(null);
                        setCheckError(null);
                        onUpdateWidget({
                            detailLabel: t('common.targetUrl'),
                            detailValue: e.target.value,
                        });
                    }}
                    placeholder={t('packages.core.targetUrlPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                />
                {widget.detailValue?.trim() && normalizedPreview !== widget.detailValue.trim() && (
                    <div className="text-[11px] text-slate-400 mt-1 truncate">
                        {t('packages.core.resolvedAs', { url: normalizedPreview })}
                    </div>
                )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 divide-y divide-slate-100 dark:divide-slate-800">
                <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.core.bookmarkStatusToggleTitle')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.core.bookmarkStatusToggleDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => updateConfig({ statusCheck: !config.statusCheck })}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                            config.statusCheck
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                    >
                        {config.statusCheck ? t('common.on') : t('common.off')}
                    </button>
                </div>

                {config.statusCheck && (
                    <div className="py-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-xs font-medium text-slate-500">
                                {t('packages.core.bookmarkStatusIntervalLabel')}
                            </span>
                            <div className="flex items-center gap-1.5">
                                {CHECK_INTERVALS.map((sec) => (
                                    <button
                                        key={sec}
                                        type="button"
                                        onClick={() => updateConfig({ checkIntervalSec: sec })}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                                            config.checkIntervalSec === sec
                                                ? 'bg-accent-600 text-accent-contrast'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        {sec < 60 ? `${sec}s` : `${Math.round(sec / 60)}m`}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-400">
                                {isHttpTarget
                                    ? t('packages.core.bookmarkStatusHttpReady')
                                    : t('packages.core.bookmarkStatusNonHttp')}
                            </span>
                            <button
                                type="button"
                                disabled={checking || !isHttpTarget}
                                onClick={() => void handleTestNow()}
                                className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition-colors shrink-0 flex items-center gap-1.5"
                            >
                                <i
                                    className={`ph ${checking ? 'ph-spinner animate-spin' : 'ph-pulse'} text-xs`}
                                ></i>
                                <span>
                                    {checking
                                        ? t('common.testing')
                                        : t('packages.core.bookmarkStatusTestBtn')}
                                </span>
                            </button>
                        </div>

                        {checkError && (
                            <div className="text-xs text-red-600 dark:text-red-400">
                                {checkError}
                            </div>
                        )}

                        {checkResult && (
                            <div className="flex items-center justify-between gap-2 text-xs pt-1 tabular-nums">
                                <span
                                    className={`inline-flex items-center gap-1.5 font-medium ${
                                        checkResult.status === 'ok'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : checkResult.status === 'warn'
                                              ? 'text-amber-600 dark:text-amber-400'
                                              : checkResult.status === 'blocked'
                                                ? 'text-slate-500 dark:text-slate-400'
                                                : 'text-red-600 dark:text-red-400'
                                    }`}
                                >
                                    <span
                                        className={`w-2 h-2 rounded-full ${
                                            checkResult.status === 'ok'
                                                ? 'bg-emerald-500'
                                                : checkResult.status === 'warn'
                                                  ? 'bg-amber-500'
                                                  : checkResult.status === 'blocked'
                                                    ? 'bg-slate-400'
                                                    : 'bg-red-500'
                                        }`}
                                        aria-hidden="true"
                                    ></span>
                                    <span>
                                        {checkResult.status === 'ok'
                                            ? t('common.online')
                                            : checkResult.status === 'warn'
                                              ? t('packages.core.bookmarkStatusSlow')
                                              : checkResult.status === 'blocked'
                                                ? t('packages.core.bookmarkStatusLocal')
                                                : t('common.offline')}
                                    </span>
                                    {checkResult.detail && (
                                        <span className="font-normal text-slate-400 truncate max-w-[220px]">
                                            · {checkResult.detail}
                                        </span>
                                    )}
                                </span>
                                <span className="text-[11px] text-slate-400 shrink-0">
                                    {checkResult.statusCode
                                        ? `HTTP ${checkResult.statusCode} · `
                                        : ''}
                                    {checkResult.latencyMs} ms
                                </span>
                            </div>
                        )}
                    </div>
                )}

                <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('system.openLinksTitle')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.core.openLinksTileDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                openLinksNewTab: !previous.openLinksNewTab,
                            }))
                        }
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                            settings.openLinksNewTab
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                    >
                        {settings.openLinksNewTab ? t('common.newTab') : t('common.activeTab')}
                    </button>
                </div>
            </div>
        </div>
    );
};
