import { MOCK_FRITZ_STATUS } from '@/packages/fritzbox/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';

export interface FritzStatusPayload {
    host: string;
    online: boolean;
    guestWifiOn: boolean;
    downMbps: number;
    upMbps: number;
    connectedDevices: number;
}

export function fetchFritzStatus(
    params: { host: string; username: string },
    signal?: AbortSignal,
): Promise<FritzStatusPayload> {
    return requestWidgetEndpoint<FritzStatusPayload>({
        endpoint: '/api/fritzbox/status',
        query: {
            host: params.host,
            username: params.username,
        },
        signal,
        mockDelayMs: 740,
        mockResolver: () => ({
            host: params.host,
            online: true,
            ...MOCK_FRITZ_STATUS,
        }),
    });
}

export function toggleFritzGuestWifi(
    params: { host: string; enabled: boolean },
    signal?: AbortSignal,
): Promise<{ guestWifiOn: boolean }> {
    return mutateWidgetEndpoint<{ guestWifiOn: boolean }, typeof params>({
        endpoint: '/api/fritzbox/guest-wifi',
        method: 'POST',
        body: params,
        signal,
        mockDelayMs: 220,
        mockResolver: () => ({ guestWifiOn: params.enabled }),
    });
}
