import React, { useEffect, useRef, useState } from 'react';
import { WidgetCardShell, WidgetHeader, WidgetUnconfiguredState } from '@/components/widgets';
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
    const isRowBar = tileSize.endsWith('x1');

    const [status, setStatus] = useState<TriggerStatus>('idle');
    const [feedbackText, setFeedbackText] = useState<string>('');
    const [lastTriggeredAt, setLastTriggeredAt] = useState<number | null>(null);
    const resetTimerReference = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (resetTimerReference.current !== null) {
                window.clearTimeout(resetTimerReference.current);
            }
        };
    }, []);

    if (!widget.visible) {
        return null;
    }

    const scheduleReset = (delayMilliseconds: number) => {
        if (resetTimerReference.current !== null) {
            window.clearTimeout(resetTimerReference.current);
        }
        resetTimerReference.current = window.setTimeout(() => {
            setStatus('idle');
            setFeedbackText('');
        }, delayMilliseconds);
    };

    const executeTrigger = async () => {
        if (!hasUrl || status === 'loading') {
            return;
        }
        if (resetTimerReference.current !== null) {
            window.clearTimeout(resetTimerReference.current);
            resetTimerReference.current = null;
        }
        setStatus('loading');
        setFeedbackText(t('packages.core.webhookSending'));

        try {
            const response = await triggerWebhookAction({
                url: config.url,
                method: config.method,
                headersText: config.headersText,
                payloadText: config.payloadText,
            });
            setLastTriggeredAt(response.triggeredAt);
            if (response.ok) {
                setStatus('success');
                setFeedbackText(`HTTP ${response.status} · ${response.latencyMs} ms`);
                scheduleReset(3200);
            } else {
                setStatus('error');
                setFeedbackText(`HTTP ${response.status}`);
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
        if (arrangeMode || !hasUrl || status === 'loading') {
            return;
        }
        if (config.confirmBeforeTrigger && status !== 'confirm') {
            setStatus('confirm');
            scheduleReset(6000);
            return;
        }
        void executeTrigger();
    };

    const handleOpenTileSettings = () => {
        if (!arrangeMode) {
            onEdit(screen, widget.id);
        }
    };

    const subtitleLabel = config.actionLabel.trim() || resolved.subtitle || config.method;

    const lastTimeString = lastTriggeredAt
        ? new Date(lastTriggeredAt).toLocaleTimeString(intlLocale, {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
          })
        : null;

    const borderFeedbackClass =
        status === 'success'
            ? 'border-green-400 dark:border-green-500/70'
            : status === 'error'
              ? 'border-red-400 dark:border-red-500/70'
              : hasUrl
                ? 'hover:border-neutral-400 dark:hover:border-neutral-600'
                : '';

    const renderStatusIcon = () => {
        if (status === 'loading') {
            return <i className="ph ph-spinner animate-spin text-2xl text-accent-500 shrink-0"></i>;
        }
        if (status === 'success') {
            return <i className="ph-duotone ph-check-circle text-2xl text-green-500 shrink-0"></i>;
        }
        if (status === 'error') {
            return <i className="ph-duotone ph-warning-circle text-2xl text-red-500 shrink-0"></i>;
        }
        return <i className={`${widget.icon} ${widget.iconColor} text-2xl shrink-0`}></i>;
    };

    return (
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
            paddingClass={isCompact ? 'p-3' : 'px-4 py-3'}
            role={hasUrl ? 'button' : undefined}
            tabIndex={hasUrl && !arrangeMode ? 0 : undefined}
            ariaDisabled={!hasUrl || status === 'loading'}
            onClick={hasUrl ? handlePrimaryClick : undefined}
            onKeyDown={
                hasUrl
                    ? (event) => {
                          if (
                              event.target === event.currentTarget &&
                              !arrangeMode &&
                              (event.key === 'Enter' || event.key === ' ')
                          ) {
                              event.preventDefault();
                              handlePrimaryClick();
                          }
                      }
                    : undefined
            }
            className={`${borderFeedbackClass} ${
                !hasUrl
                    ? 'text-left'
                    : isCompact
                      ? 'justify-center text-center tile-interactive cursor-pointer'
                      : 'text-left tile-interactive cursor-pointer'
            } select-none transition-colors`.trim()}
        >
            {!hasUrl ? (
                isRowBar && !isCompact ? (
                    <div className="flex items-center justify-between gap-3 w-full min-w-0 my-auto">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <i
                                className={`${widget.icon} ${widget.iconColor} text-xl shrink-0`}
                            ></i>
                            <div className="min-w-0">
                                <h2 className="text-sm font-semibold truncate">{resolved.title}</h2>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {t('packages.core.webhookUnconfigured')}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onPointerDown={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onClick={(event) => {
                                event.stopPropagation();
                                handleOpenTileSettings();
                            }}
                            className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                        >
                            {t('common.configureAction')}
                        </button>
                    </div>
                ) : (
                    <>
                        {!isCompact && (
                            <WidgetHeader
                                title={resolved.title}
                                icon={widget.icon}
                                iconColor={widget.iconColor}
                                withBorder={false}
                                compact
                                arrangeMode={arrangeMode}
                            />
                        )}
                        <WidgetUnconfiguredState
                            iconClass="ph ph-lightning"
                            message={t('packages.core.webhookUnconfigured')}
                            actionLabel={t('common.configureAction')}
                            onOpenSettings={handleOpenTileSettings}
                            arrangeMode={arrangeMode}
                            compact={isCompact}
                        />
                    </>
                )
            ) : status === 'confirm' ? (
                <div
                    className="w-full h-full flex flex-col items-center justify-center gap-2 text-center"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => event.stopPropagation()}
                >
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                        {t('packages.core.webhookConfirmPrompt')}
                    </span>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => void executeTrigger()}
                            className="px-2.5 py-1 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-semibold cursor-pointer transition-colors"
                        >
                            {t('packages.core.webhookConfirmYes')}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setStatus('idle');
                                setFeedbackText('');
                            }}
                            className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer transition-colors"
                        >
                            {t('common.cancel')}
                        </button>
                    </div>
                </div>
            ) : isCompact ? (
                <div className="flex flex-col items-center justify-center w-full gap-1 my-auto">
                    {renderStatusIcon()}
                    <span className="text-xs font-semibold leading-tight truncate max-w-full text-slate-900 dark:text-slate-100">
                        {resolved.title}
                    </span>
                    <span
                        className={`text-[11px] tabular-nums truncate max-w-full ${
                            status === 'success'
                                ? 'text-green-600 dark:text-green-400 font-medium'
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
                                            ? 'text-green-600 dark:text-green-400 font-medium'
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

                    {!isRowBar && (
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
        </WidgetCardShell>
    );
};
