import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/i18n';
import type { MailItem, MailMessageDetail, SafeMailNode } from '@/types/dashboard';

interface MailPreviewModalProps {
    open: boolean;
    summary: MailItem | null;
    detail: MailMessageDetail | null;
    loading: boolean;
    error: string | null;
    updatingReadState: boolean;
    onRetry: () => void;
    onToggleRead: (unread: boolean) => void;
    onClose: () => void;
}

function isAllowedClientHref(rawHref: string | undefined): string | null {
    if (!rawHref) {
        return null;
    }
    const trimmed = rawHref.trim();
    if (trimmed.toLowerCase().startsWith('mailto:')) {
        return trimmed;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.toString();
        }
    } catch {
        return null;
    }
    return null;
}

function isAllowedClientImageSource(rawSource: string | undefined): string | null {
    if (!rawSource) {
        return null;
    }
    const trimmed = rawSource.trim();
    if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
        return trimmed;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.toString();
        }
    } catch {
        return null;
    }
    return null;
}

function formatAttachmentBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) {
        return '0 B';
    }
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatFullDateLabel(
    dateIso: string | undefined,
    fallbackTime: string,
    lang: 'de' | 'en',
): string {
    if (!dateIso) {
        return fallbackTime;
    }
    const parsed = new Date(dateIso);
    if (Number.isNaN(parsed.getTime())) {
        return fallbackTime;
    }
    return new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(parsed);
}

const SafeMailNodeRenderer: React.FC<{
    nodes: SafeMailNode[];
    showRemoteImages: boolean;
}> = ({ nodes, showRemoteImages }) => {
    return (
        <>
            {nodes.map((node, index) => {
                if (node.type === 'text') {
                    return <React.Fragment key={index}>{node.text}</React.Fragment>;
                }

                const children = node.children ? (
                    <SafeMailNodeRenderer
                        nodes={node.children}
                        showRemoteImages={showRemoteImages}
                    />
                ) : null;

                switch (node.tag) {
                    case 'br':
                        return <br key={index} />;
                    case 'hr':
                        return (
                            <hr
                                key={index}
                                className="my-3 border-neutral-200 dark:border-neutral-800"
                            />
                        );
                    case 'p':
                        return (
                            <p key={index} className="my-2 leading-relaxed">
                                {children}
                            </p>
                        );
                    case 'div':
                        return (
                            <div key={index} className="my-1 leading-relaxed">
                                {children}
                            </div>
                        );
                    case 'strong':
                        return (
                            <strong key={index} className="font-semibold">
                                {children}
                            </strong>
                        );
                    case 'em':
                        return (
                            <em key={index} className="italic">
                                {children}
                            </em>
                        );
                    case 'u':
                        return (
                            <u key={index} className="underline">
                                {children}
                            </u>
                        );
                    case 's':
                        return (
                            <s key={index} className="line-through">
                                {children}
                            </s>
                        );
                    case 'code':
                        return (
                            <code
                                key={index}
                                className="px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 font-mono text-xs"
                            >
                                {children}
                            </code>
                        );
                    case 'pre':
                        return (
                            <pre
                                key={index}
                                className="my-2 p-3 rounded-md bg-neutral-100 dark:bg-neutral-800/80 font-mono text-xs overflow-x-auto whitespace-pre-wrap"
                            >
                                {children}
                            </pre>
                        );
                    case 'blockquote':
                        return (
                            <blockquote
                                key={index}
                                className="my-2 pl-3 border-l-2 border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300"
                            >
                                {children}
                            </blockquote>
                        );
                    case 'ul':
                        return (
                            <ul key={index} className="my-2 pl-5 list-disc space-y-1">
                                {children}
                            </ul>
                        );
                    case 'ol':
                        return (
                            <ol key={index} className="my-2 pl-5 list-decimal space-y-1">
                                {children}
                            </ol>
                        );
                    case 'li':
                        return <li key={index}>{children}</li>;
                    case 'h1':
                        return (
                            <h3 key={index} className="mt-3 mb-1.5 text-base font-bold">
                                {children}
                            </h3>
                        );
                    case 'h2':
                        return (
                            <h4 key={index} className="mt-3 mb-1 text-sm font-bold">
                                {children}
                            </h4>
                        );
                    case 'h3':
                        return (
                            <h5 key={index} className="mt-2 mb-1 text-sm font-semibold">
                                {children}
                            </h5>
                        );
                    case 'a': {
                        const safeHref = isAllowedClientHref(node.href);
                        if (!safeHref) {
                            return <span key={index}>{children}</span>;
                        }
                        return (
                            <a
                                key={index}
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 dark:text-blue-400 underline break-all hover:opacity-80"
                            >
                                {children}
                            </a>
                        );
                    }
                    case 'img': {
                        if (node.isRemoteImage && !showRemoteImages) {
                            return (
                                <span
                                    key={index}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 my-1 rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/60 text-[11px] text-neutral-500 dark:text-neutral-400"
                                >
                                    <i className="ph ph-image text-xs"></i>
                                    <span>{node.alt || 'Bild'}</span>
                                </span>
                            );
                        }
                        const safeSource = isAllowedClientImageSource(node.src);
                        if (!safeSource) {
                            return null;
                        }
                        return (
                            <img
                                key={index}
                                src={safeSource}
                                alt={node.alt || ''}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="max-w-full h-auto rounded-md my-2 border border-neutral-200 dark:border-neutral-800"
                            />
                        );
                    }
                    case 'table':
                        return (
                            <div key={index} className="my-2 overflow-x-auto">
                                <table className="w-full border-collapse text-xs">{children}</table>
                            </div>
                        );
                    case 'thead':
                        return <thead key={index}>{children}</thead>;
                    case 'tbody':
                        return <tbody key={index}>{children}</tbody>;
                    case 'tr':
                        return (
                            <tr
                                key={index}
                                className="border-b border-neutral-200 dark:border-neutral-800"
                            >
                                {children}
                            </tr>
                        );
                    case 'th':
                        return (
                            <th key={index} className="py-1.5 px-2 text-left font-semibold">
                                {children}
                            </th>
                        );
                    case 'td':
                        return (
                            <td key={index} className="py-1.5 px-2 align-top">
                                {children}
                            </td>
                        );
                    default:
                        return <React.Fragment key={index}>{children}</React.Fragment>;
                }
            })}
        </>
    );
};

export const MailPreviewModal: React.FC<MailPreviewModalProps> = ({
    open,
    summary,
    detail,
    loading,
    error,
    updatingReadState,
    onRetry,
    onToggleRead,
    onClose,
}) => {
    const { lang, t } = useI18n();
    const [showRemoteImages, setShowRemoteImages] = useState(false);

    useEffect(() => {
        setShowRemoteImages(false);
    }, [summary?.uid, summary?.id]);

    useEffect(() => {
        if (!open) {
            return;
        }
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, onClose]);

    if (!open || !summary) {
        return null;
    }

    const activeMessage = detail || summary;
    const isUnread = activeMessage.unread;
    const accountColor = activeMessage.accountColor || 'blue';
    const hasHtmlContent = Boolean(detail && detail.contentNodes.length > 0);
    const hasTextContent = Boolean(detail && detail.textBody.trim().length > 0);
    const formattedDate = formatFullDateLabel(activeMessage.dateIso, activeMessage.time, lang);

    return createPortal(
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-neutral-950/60 backdrop-blur-xs"
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={activeMessage.subject}
                className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-800 rounded-md shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
            >
                <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-3 shrink-0">
                    <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            {activeMessage.accountName && (
                                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                                    <span
                                        className={`w-2 h-2 rounded-full bg-${accountColor}-500 shrink-0`}
                                    />
                                    <span>{activeMessage.accountName}</span>
                                </span>
                            )}
                            {activeMessage.folder && (
                                <span className="text-slate-400">· {activeMessage.folder}</span>
                            )}
                            <span
                                className={`font-medium ${
                                    isUnread
                                        ? 'text-blue-600 dark:text-blue-400'
                                        : 'text-slate-400 dark:text-slate-500'
                                }`}
                            >
                                ·{' '}
                                {isUnread
                                    ? t('packages.mail.statusUnread')
                                    : t('packages.mail.statusRead')}
                            </span>
                        </div>
                        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 break-words">
                            {activeMessage.subject}
                        </h2>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('common.close')}
                        className="w-8 h-8 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                        <i className="ph ph-x text-base"></i>
                    </button>
                </div>

                <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-b border-neutral-200 dark:border-neutral-800 text-xs space-y-1 shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 truncate">
                            <span className="text-slate-400 mr-1.5">
                                {t('packages.mail.fromLabel')}:
                            </span>
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                                {activeMessage.sender}
                            </span>
                            {activeMessage.senderEmail &&
                                activeMessage.senderEmail !== activeMessage.sender && (
                                    <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                                        &lt;{activeMessage.senderEmail}&gt;
                                    </span>
                                )}
                        </div>
                        <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            {formattedDate}
                        </span>
                    </div>

                    {detail && detail.to.length > 0 && (
                        <div className="truncate text-slate-500 dark:text-slate-400">
                            <span className="text-slate-400 mr-1.5">
                                {t('packages.mail.toLabel')}:
                            </span>
                            <span>{detail.to.join(', ')}</span>
                        </div>
                    )}

                    {detail && detail.cc.length > 0 && (
                        <div className="truncate text-slate-500 dark:text-slate-400">
                            <span className="text-slate-400 mr-1.5">CC:</span>
                            <span>{detail.cc.join(', ')}</span>
                        </div>
                    )}
                </div>

                {detail && detail.hasRemoteImages && !showRemoteImages && (
                    <div className="px-5 py-2 bg-blue-50/80 dark:bg-blue-950/30 border-b border-blue-200/70 dark:border-blue-900/60 flex items-center justify-between gap-3 text-xs shrink-0">
                        <span className="text-blue-800 dark:text-blue-200 flex items-center gap-1.5">
                            <i className="ph ph-shield-check text-sm shrink-0"></i>
                            <span>{t('packages.mail.remoteImagesBlocked')}</span>
                        </span>
                        <button
                            type="button"
                            onClick={() => setShowRemoteImages(true)}
                            className="px-2.5 py-1 rounded-md border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 font-medium hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors shrink-0 cursor-pointer"
                        >
                            {t('packages.mail.loadRemoteImages')}
                        </button>
                    </div>
                )}

                <div className="p-5 flex-1 overflow-y-auto custom-scrollbar text-sm text-slate-700 dark:text-slate-200">
                    {loading && !detail ? (
                        <div className="space-y-2.5 animate-pulse py-2">
                            <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-3/4"></div>
                            <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-full"></div>
                            <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-5/6"></div>
                            <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-2/3"></div>
                        </div>
                    ) : error && !detail ? (
                        <div className="py-6 text-center space-y-3">
                            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                            <button
                                type="button"
                                onClick={onRetry}
                                className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                            >
                                {t('common.retry')}
                            </button>
                        </div>
                    ) : hasHtmlContent && detail ? (
                        <div className="break-words">
                            <SafeMailNodeRenderer
                                nodes={detail.contentNodes}
                                showRemoteImages={showRemoteImages}
                            />
                        </div>
                    ) : hasTextContent && detail ? (
                        <div className="whitespace-pre-wrap break-words leading-relaxed">
                            {detail.textBody}
                        </div>
                    ) : (
                        <p className="text-xs text-slate-400 italic">
                            {t('packages.mail.emptyBody')}
                        </p>
                    )}

                    {detail && detail.attachments.length > 0 && (
                        <div className="mt-5 pt-3.5 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                                <i className="ph ph-paperclip text-sm"></i>
                                <span>
                                    {t('packages.mail.attachmentsTitle', {
                                        count: detail.attachments.length,
                                    })}
                                </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {detail.attachments.map((attachment, index) => (
                                    <div
                                        key={`${attachment.filename}-${index}`}
                                        className="px-3 py-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-slate-950/40 flex items-center justify-between gap-2 text-xs"
                                    >
                                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                                            {attachment.filename}
                                        </span>
                                        <span className="tabular-nums text-[11px] text-slate-400 shrink-0">
                                            {formatAttachmentBytes(attachment.size)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div className="px-5 py-3 border-t border-neutral-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-3 shrink-0">
                    <button
                        type="button"
                        disabled={updatingReadState}
                        onClick={() => onToggleRead(!isUnread)}
                        className="px-3.5 py-1.5 rounded-md bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center gap-1.5 cursor-pointer"
                    >
                        <i
                            className={`ph text-sm ${
                                updatingReadState
                                    ? 'ph-spinner animate-spin'
                                    : isUnread
                                      ? 'ph-envelope-open'
                                      : 'ph-envelope-simple'
                            }`}
                        ></i>
                        <span>
                            {isUnread
                                ? t('packages.mail.markAsRead')
                                : t('packages.mail.markAsUnread')}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                        {t('common.close')}
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
};
