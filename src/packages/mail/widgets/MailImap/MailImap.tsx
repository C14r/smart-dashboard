import React, { useCallback, useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    buildMailAccountsSignature,
    fetchImapInbox,
    fetchImapMessageDetail,
    toggleMailReadStatus,
} from '@/packages/mail/api';
import { MailPreviewModal } from '@/packages/mail/widgets/MailImap/MailPreviewModal';
import { useSecretsVersion } from '@/services/secretsClient';
import type {
    MailFilterMode,
    MailInboxPayload,
    MailItem,
    MailMessageDetail,
    WidgetProps,
} from '@/types/dashboard';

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
    onOpenSettings,
}) => {
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const secretsVersion = useSecretsVersion();

    const configuredAccountId =
        typeof widget.config?.accountId === 'string' && widget.config.accountId.trim()
            ? widget.config.accountId.trim()
            : undefined;
    const defaultFilterMode: MailFilterMode =
        widget.config?.filterMode === 'unread' ? 'unread' : 'all';
    const folder = (widget.detailValue || 'INBOX').trim() || 'INBOX';
    const messageLimit = widget.articleLimit ?? 10;
    const pollSeconds = settings.mail?.pollSec ?? settings.mailShop.imapPollSec ?? 60;

    const [filterMode, setFilterMode] = useState<MailFilterMode>(defaultFilterMode);
    const [selectedMail, setSelectedMail] = useState<MailItem | null>(null);
    const [detailData, setDetailData] = useState<MailMessageDetail | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [updatingReadState, setUpdatingReadState] = useState(false);

    useEffect(() => {
        setFilterMode(defaultFilterMode);
    }, [defaultFilterMode]);

    const accountsSignature = buildMailAccountsSignature(settings.mail, secretsVersion);

    const { data, isDemo, isLoading, isFetching, error, refetch, setData } =
        useWidgetQuery<MailInboxPayload>({
            queryKey: `mail:${configuredAccountId || 'default'}:${folder}:${filterMode}:${messageLimit}:${accountsSignature}`,
            cacheKey: `mail:${configuredAccountId || 'default'}:${folder}:${filterMode}`,
            enabled: widget.visible,
            pollIntervalMs: Math.max(15, pollSeconds) * 1000,
            fetcher: (signal) =>
                fetchImapInbox(
                    {
                        accountId: configuredAccountId,
                        folder,
                        limit: messageLimit,
                        filter: filterMode,
                    },
                    signal,
                ),
        });

    const loadMessageDetail = useCallback(
        async (mailItem: MailItem, signal?: AbortSignal) => {
            setDetailLoading(true);
            setDetailError(null);
            try {
                const detail = await fetchImapMessageDetail(
                    {
                        accountId: mailItem.accountId || configuredAccountId,
                        folder: mailItem.folder || folder,
                        uid: mailItem.uid ?? mailItem.id,
                    },
                    signal,
                );
                if (!signal?.aborted) {
                    setDetailData(detail);
                }
            } catch (loadError: unknown) {
                if (loadError instanceof DOMException && loadError.name === 'AbortError') {
                    return;
                }
                if (!signal?.aborted) {
                    setDetailError(
                        loadError instanceof Error
                            ? loadError.message
                            : t('packages.mail.loadDetailFailed'),
                    );
                }
            } finally {
                if (!signal?.aborted) {
                    setDetailLoading(false);
                }
            }
        },
        [configuredAccountId, folder, t],
    );

    useEffect(() => {
        if (!selectedMail) {
            return;
        }
        const controller = new AbortController();
        setDetailData(null);
        void loadMessageDetail(selectedMail, controller.signal);
        return () => {
            controller.abort();
        };
    }, [selectedMail, loadMessageDetail]);

    if (!widget.visible) {
        return null;
    }

    const mails = data?.messages ?? [];
    const unreadCount = data?.unreadCount ?? mails.filter((item) => item.unread).length;
    const showDemoBadge = Boolean(data && isDemo);
    const isUnconfigured = Boolean(data && !isDemo && !data.configured);

    const configuredAccount = configuredAccountId
        ? (settings.mail?.accounts || []).find((item) => item.id === configuredAccountId)
        : undefined;
    const displayAccountName = data?.accountName || configuredAccount?.name;
    const displayAccountColor = data?.accountColor || configuredAccount?.color || 'blue';
    const headerTitle = displayAccountName
        ? `${displayAccountName} · ${folder}`
        : widget.detailValue || widgetTitle;

    const handleOpenMailPreview = (mailItem: MailItem) => {
        if (arrangeMode) {
            return;
        }
        setSelectedMail(mailItem);
    };

    const handleToggleMailRead = async (nextUnread: boolean) => {
        if (!selectedMail || updatingReadState) {
            return;
        }

        const targetUid = selectedMail.uid ?? selectedMail.id;
        const targetFolder = selectedMail.folder || data?.folder || folder;
        const targetAccountId = selectedMail.accountId || data?.accountId || configuredAccountId;
        const targetUidValidity = selectedMail.uidValidity || data?.uidValidity;
        const previousUnread = selectedMail.unread;

        if (previousUnread === nextUnread) {
            return;
        }

        setUpdatingReadState(true);
        const applyUnreadState = (unreadValue: boolean) => {
            setSelectedMail((previous) =>
                previous ? { ...previous, unread: unreadValue } : previous,
            );
            setDetailData((previous) =>
                previous ? { ...previous, unread: unreadValue } : previous,
            );
            setData((previous) => {
                if (!previous) {
                    return previous;
                }
                const delta = unreadValue ? 1 : -1;
                const nextUnreadCount = Math.max(0, previous.unreadCount + delta);
                const updatedMessages = previous.messages
                    .map((item) =>
                        (item.uid ?? item.id) === targetUid
                            ? { ...item, unread: unreadValue }
                            : item,
                    )
                    .filter((item) => (filterMode === 'unread' ? item.unread : true));

                return {
                    ...previous,
                    unreadCount: nextUnreadCount,
                    messages: updatedMessages,
                };
            });
        };

        applyUnreadState(nextUnread);

        try {
            await toggleMailReadStatus({
                accountId: targetAccountId,
                folder: targetFolder,
                uid: targetUid,
                uidValidity: targetUidValidity,
                unread: nextUnread,
            });
        } catch {
            applyUnreadState(previousUnread);
        } finally {
            setUpdatingReadState(false);
        }
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <div
                data-drag-handle
                className={`flex items-center justify-between gap-2 pb-2 border-b border-neutral-100 dark:border-neutral-800 ${
                    showDemoBadge && !arrangeMode ? 'pr-12' : ''
                }`}
            >
                <div className="flex items-center gap-2 min-w-0">
                    {displayAccountName ? (
                        <span
                            className={`w-2.5 h-2.5 rounded-full bg-${displayAccountColor}-500 shrink-0`}
                        />
                    ) : (
                        <i className="ph-duotone ph-envelope text-lg text-blue-600 dark:text-blue-400 shrink-0"></i>
                    )}
                    <h2 className="text-sm font-semibold truncate" title={headerTitle}>
                        {headerTitle}
                    </h2>
                    <WidgetStatusDot
                        isFetching={isFetching && !isLoading}
                        error={data ? error : null}
                    />
                </div>

                <div
                    data-no-drag
                    onPointerDown={(event) => {
                        if (!arrangeMode) {
                            event.stopPropagation();
                        }
                    }}
                    className="flex items-center gap-2 shrink-0"
                >
                    <div className="inline-flex rounded-md border border-neutral-200 dark:border-neutral-700 p-0.5 bg-slate-50 dark:bg-slate-800/70">
                        {(['all', 'unread'] as const).map((mode) => {
                            const isActive = filterMode === mode;
                            return (
                                <button
                                    key={mode}
                                    type="button"
                                    onClick={() => setFilterMode(mode)}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                                        isActive
                                            ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                                    }`}
                                >
                                    {mode === 'all'
                                        ? t('packages.mail.filterAll')
                                        : t('packages.mail.filterUnread')}
                                </button>
                            );
                        })}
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
            </div>

            {isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : isUnconfigured ? (
                <div
                    data-no-drag
                    className="flex-1 flex flex-col items-center justify-center text-center px-3 py-4 gap-2"
                >
                    <i className="ph ph-envelope-simple text-2xl text-slate-400"></i>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t('packages.mail.setupPrompt')}
                    </p>
                    <button
                        type="button"
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => onOpenSettings('pkg-mail')}
                        className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                        {t('packages.mail.openSettingsButton')}
                    </button>
                </div>
            ) : mails.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-3 py-4 text-xs text-slate-400">
                    <i className="ph ph-tray text-xl mb-1"></i>
                    <span>
                        {filterMode === 'unread'
                            ? t('packages.mail.emptyUnread')
                            : t('packages.mail.emptyInbox')}
                    </span>
                </div>
            ) : (
                <div
                    data-no-drag
                    className="divide-y divide-neutral-100 dark:divide-neutral-800/80 flex-1 overflow-y-auto custom-scrollbar"
                >
                    {mails.map((mail) => (
                        <button
                            key={`${mail.accountId || 'mail'}-${mail.uid ?? mail.id}`}
                            type="button"
                            onPointerDown={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onClick={() => handleOpenMailPreview(mail)}
                            className="w-full py-2 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/40 px-1 -mx-1 rounded-md transition-colors cursor-pointer"
                        >
                            <div className="flex items-center justify-between text-xs gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                    {mail.unread && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
                                    )}
                                    <span
                                        className={`truncate ${
                                            mail.unread
                                                ? 'font-semibold text-slate-900 dark:text-slate-100'
                                                : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                    >
                                        {mail.sender}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0 text-slate-400">
                                    {mail.hasAttachments && (
                                        <i className="ph ph-paperclip text-[11px]"></i>
                                    )}
                                    <span className="tabular-nums text-[11px]">
                                        {mail.time === 'Gestern'
                                            ? t('packages.mail.yesterday')
                                            : mail.time}
                                    </span>
                                </div>
                            </div>
                            <div
                                className={`text-[11px] truncate mt-0.5 ${
                                    mail.unread
                                        ? 'text-slate-800 dark:text-slate-200 font-medium'
                                        : 'text-slate-400'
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

            <MailPreviewModal
                open={Boolean(selectedMail)}
                summary={selectedMail}
                detail={detailData}
                loading={detailLoading}
                error={detailError}
                updatingReadState={updatingReadState}
                onRetry={() => {
                    if (selectedMail) {
                        void loadMessageDetail(selectedMail);
                    }
                }}
                onToggleRead={(nextUnread) => void handleToggleMailRead(nextUnread)}
                onClose={() => setSelectedMail(null)}
            />
        </div>
    );
};
