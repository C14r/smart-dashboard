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
    parameters: { host: string; username: string },
    signal?: AbortSignal,
): Promise<FritzStatusPayload> {
    return requestWidgetEndpoint<FritzStatusPayload>({
        endpoint: '/api/fritzbox/status',
        query: {
            host: parameters.host,
            username: parameters.username,
        },
        signal,
        mockDelayMs: 740,
        mockResolver: () => ({
            host: parameters.host,
            online: true,
            ...MOCK_FRITZ_STATUS,
        }),
    });
}

export function toggleFritzGuestWifi(
    parameters: { host: string; enabled: boolean },
    signal?: AbortSignal,
): Promise<{ guestWifiOn: boolean }> {
    return mutateWidgetEndpoint<{ guestWifiOn: boolean }, typeof parameters>({
        endpoint: '/api/fritzbox/guest-wifi',
        method: 'POST',
        body: parameters,
        signal,
        mockDelayMs: 220,
        mockResolver: () => ({ guestWifiOn: parameters.enabled }),
    });
}
