import React, { useCallback, useEffect, useState } from 'react';
import {
    WidgetCardShell,
    WidgetEmptyState,
    WidgetError,
    WidgetFilterButton,
    WidgetHeader,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { useWidgetCycleFilter } from '@/hooks/useWidgetCycleFilter';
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

const MAIL_FILTER_OPTIONS = ['all', 'unread'] as const;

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

    const {
        filterMode,
        cycleFilter,
        resetFilter,
        isFiltered,
    } = useWidgetCycleFilter<MailFilterMode>({
        options: MAIL_FILTER_OPTIONS,
        defaultFilter: defaultFilterMode,
        unfilteredValue: 'all',
        arrangeMode,
    });

    const [selectedMail, setSelectedMail] = useState<MailItem | null>(null);
    const [detailData, setDetailData] = useState<MailMessageDetail | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [updatingReadState, setUpdatingReadState] = useState(false);

    const accountsSignature = buildMailAccountsSignature(settings.mail, secretsVersion);

    const {
        data,
        isLoading,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        setData,
        isUnconfigured,
        showDemoBadge,
    } = useIntegrationQuery<MailInboxPayload>({
        queryKey: `mail:${configuredAccountId || 'default'}:${folder}:${filterMode}:${messageLimit}:${accountsSignature}`,
        cacheKey: `mail:${configuredAccountId || 'default'}:${folder}:${filterMode}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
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
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');

    const configuredAccount = configuredAccountId
        ? (settings.mail?.accounts || []).find((item) => item.id === configuredAccountId)
        : undefined;
    const displayAccountName = data?.accountName || configuredAccount?.name;
    const displayAccountColor = data?.accountColor || configuredAccount?.color || 'blue';
    const headerTitle = displayAccountName
        ? `${displayAccountName} · ${folder}`
        : widget.detailValue || widgetTitle;

    const filterLabel =
        filterMode === 'unread' ? t('packages.mail.filterUnread') : t('packages.mail.filterAll');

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
        <>
            <WidgetCardShell
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                spanClass={spanClass}
                dragClass={dragClass}
                order={order}
                arrangeMode={arrangeMode}
                onPointerDown={onPointerDown}
                onResizePointerDown={onResizePointerDown}
                onEdit={onEdit}
                onDelete={onDelete}
                showDemoBadge={showDemoBadge}
                className="min-h-0"
            >
                <WidgetHeader
                    title={headerTitle}
                    icon="ph-duotone ph-envelope"
                    iconColor="text-blue-600 dark:text-blue-400"
                    leadingIndicator={
                        displayAccountName ? (
                            <span
                                className={`w-2.5 h-2.5 rounded-full bg-${displayAccountColor}-500 shrink-0`}
                            />
                        ) : undefined
                    }
                    isFetching={isFetchingBackground}
                    error={backgroundError}
                    showDemoBadge={showDemoBadge}
                    arrangeMode={arrangeMode}
                    actions={
                        !isUnconfigured ? (
                            <>
                                <WidgetFilterButton
                                    label={filterLabel}
                                    active={isFiltered}
                                    onClick={cycleFilter}
                                    title={t('packages.mail.filterCycleTitle')}
                                    arrangeMode={arrangeMode}
                                    compact
                                />
                                <span
                                    className={`text-xs tabular-nums font-semibold shrink-0 ${
                                        unreadCount > 0
                                            ? 'text-blue-600 dark:text-blue-400'
                                            : 'text-slate-400'
                                    }`}
                                >
                                    {isLoading && !data
                                        ? '...'
                                        : t('packages.mail.unreadCount', { count: unreadCount })}
                                </span>
                            </>
                        ) : undefined
                    }
                />

                {isLoading && !data ? (
                    <WidgetSkeleton variant="feed" />
                ) : error && !data ? (
                    <WidgetError
                        message={error}
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                ) : isUnconfigured ? (
                    <WidgetUnconfiguredState
                        iconClass="ph ph-envelope-simple"
                        message={t('packages.mail.setupPrompt')}
                        actionLabel={t('packages.mail.openSettingsButton')}
                        onOpenSettings={() => onOpenSettings('pkg-mail')}
                        arrangeMode={arrangeMode}
                        compact={isCompactTile}
                    />
                ) : mails.length === 0 ? (
                    <WidgetEmptyState
                        iconClass="ph ph-tray"
                        message={
                            filterMode === 'unread'
                                ? t('packages.mail.emptyUnread')
                                : t('packages.mail.emptyInbox')
                        }
                        actionLabel={isFiltered ? t('common.resetFilter') : undefined}
                        onAction={isFiltered ? resetFilter : undefined}
                        arrangeMode={arrangeMode}
                        compact={isCompactTile}
                    />
                ) : (
                    <div
                        data-no-drag
                        className="divide-y divide-neutral-100 dark:divide-neutral-800/80 flex-1 min-h-0 overflow-y-auto custom-scrollbar pt-1"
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
                                className="w-full py-2 text-left hover:bg-neutral-50/80 dark:hover:bg-slate-800/40 px-1 -mx-1 rounded-md transition-colors cursor-pointer"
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
            </WidgetCardShell>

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
        </>
    );
};
