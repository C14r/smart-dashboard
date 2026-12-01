import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchImapInbox, toggleMailReadStatus } from '@/packages/mail/api';
import type { WidgetProps } from '@/types/dashboard';

export const MailImap: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    settings,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const folder = widget.detailValue || 'INBOX';

    const { data, isDemo, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: `mail:${settings.mailShop.imapHost}:${settings.mailShop.imapPort}:${folder}`,
        cacheKey: `mail:${folder}`,
        enabled: widget.visible,
        pollIntervalMs: settings.mailShop.imapPollSec * 1000,
        fetcher: (signal) =>
            fetchImapInbox(
                {
                    host: settings.mailShop.imapHost,
                    port: settings.mailShop.imapPort,
                    folder,
                },
                signal,
            ),
    });

    if (!widget.visible) {return null;}

    const mails = data ?? [];
    const unreadCount = mails.filter((m) => m.unread).length;
    const showDemoBadge = Boolean(data && isDemo);

    const handleToggleMailRead = (mailId: number) => {
        const target = mails.find((m) => m.id === mailId);
        if (!target) {return;}
        const nextUnread = !target.unread;

        setData((previous) =>
            previous ? previous.map((m) => (m.id === mailId ? { ...m, unread: nextUnread } : m)) : previous,
        );
        void toggleMailReadStatus({ folder, mailId, unread: nextUnread }).catch(() => {
            setData((previous) =>
                previous
                    ? previous.map((m) => (m.id === mailId ? { ...m, unread: !nextUnread } : m))
                    : previous,
            );
        });
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <div
                data-drag-handle
                className={`flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 ${
                    showDemoBadge && !arrangeMode ? 'pr-12' : ''
                }`}
            >
                <div className="flex items-center gap-2 min-w-0">
                    <i className="ph-duotone ph-envelope text-lg text-blue-600 dark:text-blue-400 shrink-0"></i>
                    <h2 className="text-sm font-semibold truncate">{widget.detailValue || widgetTitle}</h2>
                    <WidgetStatusDot isFetching={isFetching && !isLoading} error={data ? error : null} />
                </div>
                <span
                    className={`text-xs tabular-nums font-semibold shrink-0 ${
                        unreadCount > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                    }`}
                >
                    {isLoading && !data
                        ? '...'
                        : t('packages.mail.unreadCount', { count: unreadCount })}
                </span>
            </div>

            {isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : (
                <div
                    data-no-drag
                    className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1 overflow-y-auto custom-scrollbar"
                >
                    {mails.map((mail) => (
                        <button
                            key={mail.id}
                            type="button"
                            onPointerDown={(e) => {
                                if (!arrangeMode) {e.stopPropagation();}
                            }}
                            onClick={() => {
                                if (!arrangeMode) {handleToggleMailRead(mail.id);}
                            }}
                            className="w-full py-2 text-left hover:opacity-80 transition-opacity cursor-pointer"
                        >
                            <div className="flex items-center justify-between text-xs">
                                <span
                                    className={`truncate mr-2 ${
                                        mail.unread
                                            ? 'font-semibold text-slate-900 dark:text-slate-100'
                                            : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                >
                                    {mail.sender}
                                </span>
                                <span className="tabular-nums text-[11px] text-slate-400 shrink-0">
                                    {mail.time === 'Gestern'
                                        ? t('packages.mail.yesterday')
                                        : mail.time}
                                </span>
                            </div>
                            <div
                                className={`text-[11px] truncate mt-0.5 ${
                                    mail.unread ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400'
                                }`}
                            >
                                {mail.subject}
                            </div>
                        </button>
                    ))}
                </div>
            )}

            <WidgetDemoBadge visible={showDemoBadge} arrangeMode={arrangeMode} />

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </div>
    );
};
