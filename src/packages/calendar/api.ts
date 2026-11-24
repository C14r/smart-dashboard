import {
    MOCK_CALENDAR_SCHEDULES,
    MOCK_WASTE_SCHEDULE,
    type CalendarPersonKey,
} from '@/packages/calendar/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type { CalendarEntry, WasteItem } from '@/types/dashboard';

export function resolveCalendarPersonKey(
    widgetId: string,
    detailValue?: string,
    title?: string,
): CalendarPersonKey {
    if (widgetId === 'w-cal-christian') return 'christian';
    if (widgetId === 'w-cal-joas') return 'joas';
    if (widgetId === 'w-cal-milena') return 'milena';
    const path = (detailValue || '').toLowerCase();
    const label = (title || '').toLowerCase();
    if (path.includes('joas') || path.includes('schule') || label.includes('joas')) {
        return 'joas';
    }
    if (path.includes('christian') || label.includes('christian')) {
        return 'christian';
    }
    return 'milena';
}

export function fetchCalendarEvents(
    params: {
        caldavServer: string;
        calendarPath: string;
        widgetId: string;
        title?: string;
        offsetDays: number;
    },
    signal?: AbortSignal,
): Promise<CalendarEntry[]> {
    const personKey = resolveCalendarPersonKey(
        params.widgetId,
        params.calendarPath,
        params.title,
    );
    const delayByPerson: Record<CalendarPersonKey, number> = {
        christian: 460,
        joas: 610,
        milena: 790,
    };

    return requestWidgetEndpoint<CalendarEntry[]>({
        endpoint: '/api/calendar/events',
        query: {
            server: params.caldavServer,
            path: params.calendarPath,
            offsetDays: params.offsetDays,
        },
        signal,
        mockDelayMs: delayByPerson[personKey],
        mockResolver: () => {
            const schedule = MOCK_CALENDAR_SCHEDULES[personKey];
            if (!schedule) return [];
            const normalized = params.offsetDays === 0 ? 0 : params.offsetDays < 0 ? -1 : 1;
            return (schedule[normalized] || schedule[0] || []).map((e) => ({ ...e }));
        },
    });
}

export function fetchWasteSchedule(
    params: { source: string; widgetId?: string },
    signal?: AbortSignal,
): Promise<WasteItem[]> {
    return requestWidgetEndpoint<WasteItem[]>({
        endpoint: '/api/calendar/waste',
        query: {
            source: params.source,
            ...(params.widgetId ? { widgetId: params.widgetId } : {}),
        },
        signal,
        preferBackend: true,
        mockDelayMs: 490,
        mockResolver: () => MOCK_WASTE_SCHEDULE.map((item) => ({ ...item })),
    });
}

export function toggleWasteBinPlaced(
    params: { binType: string; placedOut: boolean },
    signal?: AbortSignal,
): Promise<{ type: string; placedOut: boolean }> {
    return mutateWidgetEndpoint<{ type: string; placedOut: boolean }, typeof params>({
        endpoint: '/api/calendar/waste/toggle',
        method: 'POST',
        body: params,
        signal,
        preferBackend: true,
        mockDelayMs: 140,
        mockResolver: () => ({
            type: params.binType,
            placedOut: params.placedOut,
        }),
    });
}
