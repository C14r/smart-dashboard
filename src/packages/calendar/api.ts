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
    if (widgetId === 'w-cal-christian') {return 'christian';}
    if (widgetId === 'w-cal-joas') {return 'joas';}
    if (widgetId === 'w-cal-milena') {return 'milena';}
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
    parameters: {
        caldavServer: string;
        calendarPath: string;
        widgetId: string;
        title?: string;
        offsetDays: number;
    },
    signal?: AbortSignal,
): Promise<CalendarEntry[]> {
    const personKey = resolveCalendarPersonKey(
        parameters.widgetId,
        parameters.calendarPath,
        parameters.title,
    );
    const delayByPerson: Record<CalendarPersonKey, number> = {
        christian: 460,
        joas: 610,
        milena: 790,
    };

    return requestWidgetEndpoint<CalendarEntry[]>({
        endpoint: '/api/calendar/events',
        query: {
            server: parameters.caldavServer,
            path: parameters.calendarPath,
            offsetDays: parameters.offsetDays,
        },
        signal,
        mockDelayMs: delayByPerson[personKey],
        mockResolver: () => {
            const schedule = MOCK_CALENDAR_SCHEDULES[personKey];
            if (!schedule) {return [];}
            const normalized = parameters.offsetDays === 0 ? 0 : parameters.offsetDays < 0 ? -1 : 1;
            return (schedule[normalized] || schedule[0] || []).map((e) => ({ ...e }));
        },
    });
}

export function fetchWasteSchedule(
    parameters: { source: string; widgetId?: string },
    signal?: AbortSignal,
): Promise<WasteItem[]> {
    return requestWidgetEndpoint<WasteItem[]>({
        endpoint: '/api/calendar/waste',
        query: {
            source: parameters.source,
            ...(parameters.widgetId ? { widgetId: parameters.widgetId } : {}),
        },
        signal,
        preferBackend: true,
        mockDelayMs: 490,
        mockResolver: () => MOCK_WASTE_SCHEDULE.map((item) => ({ ...item })),
    });
}

export function toggleWasteBinPlaced(
    parameters: { binType: string; placedOut: boolean },
    signal?: AbortSignal,
): Promise<{ type: string; placedOut: boolean }> {
    return mutateWidgetEndpoint<{ type: string; placedOut: boolean }, typeof parameters>({
        endpoint: '/api/calendar/waste/toggle',
        method: 'POST',
        body: parameters,
        signal,
        preferBackend: true,
        mockDelayMs: 140,
        mockResolver: () => ({
            type: parameters.binType,
            placedOut: parameters.placedOut,
        }),
    });
}
