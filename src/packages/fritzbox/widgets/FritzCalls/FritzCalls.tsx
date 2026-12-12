import React, { useMemo } from 'react';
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
    fetchFritzCalls,
    type FritzCallDirection,
    type FritzCallsPayload,
} from '@/packages/fritzbox/api';
import {
    filterFritzCallEntries,
    formatFritzCallDuration,
    parseFritzTileDimensions,
    type FritzCallFilterMode,
} from '@/packages/fritzbox/fritzHelpers';
import type { WidgetProps } from '@/types/dashboard';

const FRITZ_CALL_FILTER_OPTIONS = ['all', 'missed', 'incoming', 'outgoing'] as const;

export const FritzCalls: React.FC<WidgetProps> = ({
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
    const resolved = resolveWidgetText(widget, lang);
    const { columns } = parseFritzTileDimensions(tileSize);
    const defaultFilter =
        (widget.config?.defaultCallFilter as FritzCallFilterMode | undefined) || 'all';
    const maxCalls = Number(widget.config?.maxCalls) || 25;

    const { filterMode, cycleFilter, resetFilter, isFiltered } =
        useWidgetCycleFilter<FritzCallFilterMode>({
            options: FRITZ_CALL_FILTER_OPTIONS,
            defaultFilter,
            unfilteredValue: 'all',
            arrangeMode,
        });

    const {
        data,
        isLoading,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        isUnconfigured,
        showDemoBadge,
    } = useIntegrationQuery<FritzCallsPayload>({
        queryKey: `fritz:calls:${settings.fritz.host}:${settings.fritz.username}:${maxCalls}`,
        cacheKey: `fritz:calls:${settings.fritz.host}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: Math.max(20000, settings.fritz.pollSec * 1000),
        fetcher: (signal) =>
            fetchFritzCalls(
                { host: settings.fritz.host, username: settings.fritz.username, maxCalls },
                signal,
            ),
    });

    const filteredCalls = useMemo(() => {
        if (!data) {
            return [];
        }
        return filterFritzCallEntries(data.calls, filterMode);
    }, [data, filterMode]);

    if (!widget.visible) {
        return null;
    }

    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');

    const getFilterLabel = (mode: FritzCallFilterMode): string => {
        switch (mode) {
            case 'missed':
                return t('packages.fritzbox.callFilterMissed');
            case 'incoming':
                return t('packages.fritzbox.callFilterIncoming');
            case 'outgoing':
                return t('packages.fritzbox.callFilterOutgoing');
            default:
                return t('common.all');
        }
    };

    const getDirectionIconClass = (direction: FritzCallDirection): string => {
        switch (direction) {
            case 'missed':
            case 'rejected':
                return 'ph ph-phone-x text-red-500';
            case 'outgoing':
                return 'ph ph-phone-outgoing text-blue-500';
            default:
                return 'ph ph-phone-incoming text-green-500';
        }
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
            showDemoBadge={showDemoBadge}
            className="min-h-0"
        >
            <WidgetHeader
                title={resolved.title}
                icon="ph-duotone ph-phone-list"
                iconColor="text-green-600 dark:text-green-400"
                isFetching={isFetchingBackground}
                error={backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                actions={
                    data && !isUnconfigured ? (
                        <>
                            {data.missedCount > 0 && (
                                <span className="text-[11px] font-medium tabular-nums text-red-600 dark:text-red-400">
                                    {t('packages.fritzbox.missedCountLabel', {
                                        count: data.missedCount,
                                    })}
                                </span>
                            )}
                            <WidgetFilterButton
                                label={getFilterLabel(filterMode)}
                                active={isFiltered}
                                onClick={cycleFilter}
                                title={t('common.filterCycleTitle')}
                                arrangeMode={arrangeMode}
                                compact
                            />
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
                    iconClass="ph ph-phone-list"
                    message={t('packages.common.unconfigured', {
                        name: t('packages.fritzbox.name'),
                    })}
                    onOpenSettings={() => onOpenSettings('pkg-fritzbox')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : filteredCalls.length === 0 ? (
                <WidgetEmptyState
                    iconClass="ph ph-phone"
                    message={t('packages.fritzbox.callsEmpty')}
                    actionLabel={isFiltered ? t('common.resetFilter') : undefined}
                    onAction={isFiltered ? resetFilter : undefined}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-neutral-100 dark:divide-neutral-800 pr-0.5 pt-1">
                    {filteredCalls.map((call) => (
                        <div
                            key={call.identifier}
                            className="py-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                <i
                                    className={`${getDirectionIconClass(call.direction)} text-sm shrink-0`}
                                ></i>
                                <div className="min-w-0">
                                    <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                        {call.callerName}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate tabular-nums">
                                        <span>{call.callerNumber}</span>
                                        {columns >= 3 && call.portName && (
                                            <>
                                                <span aria-hidden="true"> · </span>
                                                <span>{call.portName}</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="text-right shrink-0 tabular-nums">
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {call.timestampLabel || '—'}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                    {call.direction === 'missed'
                                        ? t('packages.fritzbox.callFilterMissed')
                                        : formatFritzCallDuration(call.durationSeconds)}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </WidgetCardShell>
    );
};
