import React, { useEffect, useRef, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import { resolveWebhookConfig, triggerWebhookAction } from '@/packages/core/api';
import type { WidgetProps } from '@/types/dashboard';

type TriggerStatus = 'idle' | 'confirm' | 'loading' | 'success' | 'error';

export const Webhook: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    const { lang, t, intlLocale } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const config = resolveWebhookConfig(widget.config);
    const hasUrl = Boolean(config.url.trim());
    const isCompact = tileSize.startsWith('1x');

    const [status, setStatus] = useState<TriggerStatus>('idle');
    const [feedbackText, setFeedbackText] = useState<string>('');
    const [lastTriggeredAt, setLastTriggeredAt] = useState<number | null>(null);
    const resetTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (resetTimerRef.current !== null) {
                window.clearTimeout(resetTimerRef.current);
            }
        };
    }, []);

    if (!widget.visible) {return null;}

    const scheduleReset = (delayMs: number) => {
        if (resetTimerRef.current !== null) {
            window.clearTimeout(resetTimerRef.current);
        }
        resetTimerRef.current = window.setTimeout(() => {
            setStatus('idle');
            setFeedbackText('');
        }, delayMs);
    };

    const executeTrigger = async () => {
        if (!hasUrl || status === 'loading') {return;}
        if (resetTimerRef.current !== null) {
            window.clearTimeout(resetTimerRef.current);
            resetTimerRef.current = null;
        }
        setStatus('loading');
        setFeedbackText(t('packages.core.webhookSending'));

        try {
            const res = await triggerWebhookAction({
                url: config.url,
                method: config.method,
                headersText: config.headersText,
                payloadText: config.payloadText,
            });
            setLastTriggeredAt(res.triggeredAt);
            if (res.ok) {
                setStatus('success');
                setFeedbackText(`HTTP ${res.status} · ${res.latencyMs} ms`);
                scheduleReset(3200);
            } else {
                setStatus('error');
                setFeedbackText(`HTTP ${res.status}`);
                scheduleReset(4500);
            }
        } catch (error) {
            setStatus('error');
            setFeedbackText(
                error instanceof Error && error.message
                    ? error.message
                    : t('packages.core.webhookFailed'),
            );
            scheduleReset(4500);
        }
    };

    const handlePrimaryClick = () => {
        if (arrangeMode || !hasUrl || status === 'loading') {return;}
        if (config.confirmBeforeTrigger && status !== 'confirm') {
            setStatus('confirm');
            scheduleReset(6000);
            return;
        }
        void executeTrigger();
    };

    const subtitleLabel =
        config.actionLabel.trim() ||
        resolved.subtitle ||
        (hasUrl ? config.method : t('packages.core.webhookUnconfigured'));

    const lastTimeString = lastTriggeredAt
        ? new Date(lastTriggeredAt).toLocaleTimeString(intlLocale, {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
          })
        : null;

    const borderFeedbackClass =
        status === 'success'
            ? 'border-emerald-400 dark:border-emerald-500/70'
            : status === 'error'
              ? 'border-red-400 dark:border-red-500/70'
              : 'border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500';

    const renderStatusIcon = () => {
        if (status === 'loading') {
            return <i className="ph ph-spinner animate-spin text-2xl text-accent-500 shrink-0"></i>;
        }
        if (status === 'success') {
            return (
                <i className="ph-duotone ph-check-circle text-2xl text-emerald-500 shrink-0"></i>
            );
        }
        if (status === 'error') {
            return <i className="ph-duotone ph-warning-circle text-2xl text-red-500 shrink-0"></i>;
        }
        return <i className={`${widget.icon} ${widget.iconColor} text-2xl shrink-0`}></i>;
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={handlePrimaryClick}
            role="button"
            tabIndex={arrangeMode ? -1 : 0}
            aria-disabled={!hasUrl || status === 'loading'}
            onKeyDown={(e) => {
                if (!arrangeMode && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handlePrimaryClick();
                }
            }}
            className={`${spanClass} ${dragClass} ${borderFeedbackClass} ${
                isCompact
                    ? 'p-3 flex-col justify-center text-center'
                    : 'px-4 py-3 flex-col justify-between text-left'
            } tile-interactive bg-white dark:bg-slate-900 border rounded-2xl flex cursor-pointer select-none overflow-hidden transition-colors`.trim()}
        >
            {status === 'confirm' ? (
                <div
                    className="w-full h-full flex flex-col items-center justify-center gap-2 text-center"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                >
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                        {t('packages.core.webhookConfirmPrompt')}
                    </span>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => void executeTrigger()}
                            className="px-2.5 py-1 rounded-lg bg-accent-600 hover:bg-accent-700 text-accent-contrast text-xs font-semibold cursor-pointer transition-colors"
                        >
                            {t('packages.core.webhookConfirmYes')}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setStatus('idle');
                                setFeedbackText('');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer transition-colors"
                        >
                            {t('common.cancel')}
                        </button>
                    </div>
                </div>
            ) : isCompact ? (
                <div className="flex flex-col items-center justify-center w-full gap-1">
                    {renderStatusIcon()}
                    <span className="text-xs font-semibold leading-tight truncate max-w-full text-slate-900 dark:text-slate-100">
                        {resolved.title}
                    </span>
                    <span
                        className={`text-[11px] tabular-nums truncate max-w-full ${
                            status === 'success'
                                ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                : status === 'error'
                                  ? 'text-red-600 dark:text-red-400 font-medium'
                                  : 'text-slate-400'
                        }`}
                    >
                        {feedbackText || subtitleLabel}
                    </span>
                </div>
            ) : (
                <>
                    <div className="flex items-center justify-between w-full gap-3 my-auto">
                        <div className="flex items-center gap-3 min-w-0">
                            {renderStatusIcon()}
                            <div className="min-w-0">
                                <div className="text-sm font-semibold truncate text-slate-900 dark:text-slate-100">
                                    {resolved.title}
                                </div>
                                <div
                                    className={`text-xs truncate tabular-nums ${
                                        status === 'success'
                                            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                            : status === 'error'
                                              ? 'text-red-600 dark:text-red-400 font-medium'
                                              : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                >
                                    {feedbackText || subtitleLabel}
                                </div>
                            </div>
                        </div>

                        <span className="text-xs font-semibold text-accent-600 dark:text-accent-400 shrink-0 flex items-center gap-1">
                            <i className="ph-bold ph-lightning text-sm"></i>
                            {!tileSize.startsWith('2x1') && (
                                <span>{t('packages.core.webhookTriggerLabel')}</span>
                            )}
                        </span>
                    </div>

                    {!tileSize.endsWith('x1') && (
                        <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 tabular-nums pt-1">
                            <span className="truncate">{config.method}</span>
                            {lastTimeString && (
                                <span className="shrink-0">
                                    {t('packages.core.webhookLastRun', { time: lastTimeString })}
                                </span>
                            )}
                        </div>
                    )}
                </>
            )}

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
