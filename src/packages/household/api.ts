import { MOCK_WASTE_SCHEDULE } from '@/packages/household/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type { WasteItem } from '@/types/dashboard';

export function fetchWasteSchedule(
    parameters: { source: string; widgetId?: string },
    signal?: AbortSignal,
): Promise<WasteItem[]> {
    return requestWidgetEndpoint<WasteItem[]>({
        endpoint: '/api/household/waste',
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
        endpoint: '/api/household/waste/toggle',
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
