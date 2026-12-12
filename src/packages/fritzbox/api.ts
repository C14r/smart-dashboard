import {
    MOCK_FRITZ_CALLS,
    MOCK_FRITZ_DEVICES,
    MOCK_FRITZ_SMARTHOME,
    MOCK_FRITZ_STATUS,
    MOCK_FRITZ_TRAFFIC_HISTORY,
} from '@/packages/fritzbox/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';

export interface FritzStatusPayload {
    demo: boolean;
    configured?: boolean;
    host: string;
    online: boolean;
    modelName: string;
    firmwareVersion: string;
    externalIp: string;
    uptimeSeconds: number;
    wanAccessType: string;
    guestWifiOn: boolean;
    guestSsid: string;
    downMbps: number;
    upMbps: number;
    downMaxMbps: number;
    upMaxMbps: number;
    connectedDevices: number;
}

export interface FritzHostDevice {
    identifier: string;
    name: string;
    ipAddress: string;
    macAddress: string;
    active: boolean;
    interfaceType: 'LAN' | 'WLAN' | 'Guest' | 'Other';
    speedMbps: number;
    guest: boolean;
    modelName: string;
    wakeOnLanSupported: boolean;
}

export interface FritzDevicesPayload {
    demo: boolean;
    configured?: boolean;
    host: string;
    totalCount: number;
    onlineCount: number;
    devices: FritzHostDevice[];
}

export type FritzCallDirection = 'incoming' | 'missed' | 'outgoing' | 'rejected';

export interface FritzCallEntry {
    identifier: string;
    direction: FritzCallDirection;
    callerName: string;
    callerNumber: string;
    calledNumber: string;
    timestampLabel: string;
    timestampIso: string;
    durationSeconds: number;
    portName: string;
}

export interface FritzCallsPayload {
    demo: boolean;
    configured?: boolean;
    host: string;
    totalCount: number;
    missedCount: number;
    calls: FritzCallEntry[];
}

export type FritzSmartHomeCategory = 'switch' | 'thermostat' | 'sensor';

export interface FritzSmartHomeDevice {
    ain: string;
    name: string;
    productName: string;
    present: boolean;
    category: FritzSmartHomeCategory;
    isSwitch: boolean;
    isPowerMeter: boolean;
    isThermostat: boolean;
    isTemperatureSensor: boolean;
    switchState: boolean | null;
    powerWatts: number | null;
    energyWh: number | null;
    temperatureCelsius: number | null;
    targetCelsius: number | null;
    thermostatMode: 'temperature' | 'off' | 'boost' | null;
    windowOpen: boolean;
    batteryLow: boolean;
    batteryPercent: number | null;
}

export interface FritzSmartHomePayload {
    demo: boolean;
    configured?: boolean;
    host: string;
    devices: FritzSmartHomeDevice[];
}

export interface FritzGuestWifiPayload {
    demo: boolean;
    configured?: boolean;
    host: string;
    enabled: boolean;
    guestWifiOn: boolean;
    ssid: string;
    passphrase: string;
    encryption: 'WPA2' | 'WPA' | 'nopass';
    remainingMinutes: number | null;
    qrPayload: string;
}

export interface FritzTrafficSample {
    timestamp: number;
    downMbps: number;
    upMbps: number;
}

export interface FritzTrafficPayload {
    demo: boolean;
    configured?: boolean;
    host: string;
    online: boolean;
    wanAccessType: string;
    downCurrentMbps: number;
    upCurrentMbps: number;
    downMaxMbps: number;
    upMaxMbps: number;
    totalBytesReceived: number;
    totalBytesSent: number;
    uptimeSeconds: number;
    externalIp: string;
    history: FritzTrafficSample[];
}

export interface FritzConfigStatusPayload {
    host: string;
    username: string;
    guestSsid: string;
    useHttps: boolean;
    tr64Port: number;
    hasPassword: boolean;
    passwordSource: 'secret' | 'env' | 'none';
    hasEnvironmentHost: boolean;
    hasEnvironmentUsername: boolean;
    configured?: boolean;
    demo?: boolean;
}

export interface FritzConnectionTestPayload {
    connected: boolean;
    host: string;
    tr64Ok: boolean;
    ahaOk: boolean;
    modelName: string;
    firmwareVersion: string;
    guestSsid: string;
    deviceCount: number;
    smartHomeCount: number;
    tr64Error?: string;
    ahaError?: string;
}

export function fetchFritzConfigStatus(signal?: AbortSignal): Promise<FritzConfigStatusPayload> {
    return requestWidgetEndpoint<FritzConfigStatusPayload>({
        endpoint: '/api/fritzbox/config-status',
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 120,
        mockResolver: () => ({
            host: 'fritz.box',
            username: 'dashboard-ro',
            guestSsid: 'Heimnetz-Gast',
            useHttps: false,
            tr64Port: 49000,
            hasPassword: false,
            passwordSource: 'none',
            hasEnvironmentHost: false,
            hasEnvironmentUsername: false,
        }),
    });
}

export function testFritzConnection(
    parameters: {
        host: string;
        username: string;
        guestSsid: string;
        useHttps?: boolean;
        tr64Port?: number;
    },
    signal?: AbortSignal,
): Promise<FritzConnectionTestPayload> {
    return mutateWidgetEndpoint<FritzConnectionTestPayload, typeof parameters>({
        endpoint: '/api/fritzbox/test',
        method: 'POST',
        body: parameters,
        signal,
        timeoutMs: 12000,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 250,
        mockResolver: () => ({
            connected: true,
            host: parameters.host,
            tr64Ok: true,
            ahaOk: true,
            modelName: 'FRITZ!Box 7590 (Demo)',
            firmwareVersion: '8.00',
            guestSsid: parameters.guestSsid,
            deviceCount: 5,
            smartHomeCount: 2,
        }),
    });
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
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 360,
        mockResolver: () => ({
            ...MOCK_FRITZ_STATUS,
            host: parameters.host,
        }),
    });
}

export function fetchFritzDevices(
    parameters: { host: string; username: string },
    signal?: AbortSignal,
): Promise<FritzDevicesPayload> {
    return requestWidgetEndpoint<FritzDevicesPayload>({
        endpoint: '/api/fritzbox/devices',
        query: {
            host: parameters.host,
            username: parameters.username,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 360,
        mockResolver: () => ({
            demo: true,
            host: parameters.host,
            totalCount: MOCK_FRITZ_DEVICES.length,
            onlineCount: MOCK_FRITZ_DEVICES.filter((device) => device.active).length,
            devices: MOCK_FRITZ_DEVICES,
        }),
    });
}

export function triggerFritzWakeOnLan(
    parameters: { host: string; macAddress: string },
    signal?: AbortSignal,
): Promise<{ ok: boolean; demo: boolean; macAddress: string }> {
    return mutateWidgetEndpoint<
        { ok: boolean; demo: boolean; macAddress: string },
        typeof parameters
    >({
        endpoint: '/api/fritzbox/devices/wake',
        method: 'POST',
        body: parameters,
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 180,
        mockResolver: () => ({
            ok: true,
            demo: true,
            macAddress: parameters.macAddress,
        }),
    });
}

export function fetchFritzCalls(
    parameters: { host: string; username: string; maxCalls?: number },
    signal?: AbortSignal,
): Promise<FritzCallsPayload> {
    return requestWidgetEndpoint<FritzCallsPayload>({
        endpoint: '/api/fritzbox/calls',
        query: {
            host: parameters.host,
            username: parameters.username,
            ...(parameters.maxCalls ? { max: parameters.maxCalls } : {}),
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 380,
        mockResolver: () => ({
            demo: true,
            host: parameters.host,
            totalCount: MOCK_FRITZ_CALLS.length,
            missedCount: MOCK_FRITZ_CALLS.filter((call) => call.direction === 'missed').length,
            calls: MOCK_FRITZ_CALLS,
        }),
    });
}

export function fetchFritzSmartHome(
    parameters: { host: string; username: string },
    signal?: AbortSignal,
): Promise<FritzSmartHomePayload> {
    return requestWidgetEndpoint<FritzSmartHomePayload>({
        endpoint: '/api/fritzbox/smarthome',
        query: {
            host: parameters.host,
            username: parameters.username,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 360,
        mockResolver: () => ({
            demo: true,
            host: parameters.host,
            devices: MOCK_FRITZ_SMARTHOME,
        }),
    });
}

export function toggleFritzSmartHomeSwitch(
    parameters: { host: string; ain: string; enabled: boolean },
    signal?: AbortSignal,
): Promise<{ demo: boolean; ain: string; switchState: boolean }> {
    return mutateWidgetEndpoint<
        { demo: boolean; ain: string; switchState: boolean },
        typeof parameters
    >({
        endpoint: '/api/fritzbox/smarthome/switch',
        method: 'POST',
        body: parameters,
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 160,
        mockResolver: () => ({
            demo: true,
            ain: parameters.ain,
            switchState: parameters.enabled,
        }),
    });
}

export function updateFritzSmartHomeTemperature(
    parameters: {
        host: string;
        ain: string;
        mode?: 'temperature' | 'off' | 'boost';
        targetCelsius?: number;
    },
    signal?: AbortSignal,
): Promise<{
    demo: boolean;
    ain: string;
    targetCelsius: number | null;
    thermostatMode: 'temperature' | 'off' | 'boost';
}> {
    return mutateWidgetEndpoint<
        {
            demo: boolean;
            ain: string;
            targetCelsius: number | null;
            thermostatMode: 'temperature' | 'off' | 'boost';
        },
        typeof parameters
    >({
        endpoint: '/api/fritzbox/smarthome/temperature',
        method: 'POST',
        body: parameters,
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 160,
        mockResolver: () => ({
            demo: true,
            ain: parameters.ain,
            targetCelsius: parameters.targetCelsius ?? null,
            thermostatMode: parameters.mode ?? 'temperature',
        }),
    });
}

export function fetchFritzGuestWifi(
    parameters: { host: string; username: string; guestSsid: string },
    signal?: AbortSignal,
): Promise<FritzGuestWifiPayload> {
    return requestWidgetEndpoint<FritzGuestWifiPayload>({
        endpoint: '/api/fritzbox/guest-wifi',
        query: {
            host: parameters.host,
            username: parameters.username,
            guestSsid: parameters.guestSsid,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 300,
        mockResolver: () => ({
            demo: true,
            host: parameters.host,
            enabled: false,
            guestWifiOn: false,
            ssid: parameters.guestSsid,
            passphrase: 'SmartDashboard-Guest',
            encryption: 'WPA2',
            remainingMinutes: null,
            qrPayload: `WIFI:T:WPA;S:${parameters.guestSsid};P:SmartDashboard-Guest;;`,
        }),
    });
}

export function toggleFritzGuestWifi(
    parameters: { host: string; guestSsid?: string; enabled: boolean },
    signal?: AbortSignal,
): Promise<FritzGuestWifiPayload> {
    return mutateWidgetEndpoint<FritzGuestWifiPayload, typeof parameters>({
        endpoint: '/api/fritzbox/guest-wifi',
        method: 'POST',
        body: parameters,
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 200,
        mockResolver: () => ({
            demo: true,
            host: parameters.host,
            enabled: parameters.enabled,
            guestWifiOn: parameters.enabled,
            ssid: parameters.guestSsid || 'Heimnetz-Gast',
            passphrase: 'SmartDashboard-Guest',
            encryption: 'WPA2',
            remainingMinutes: parameters.enabled ? 120 : null,
            qrPayload: `WIFI:T:WPA;S:${parameters.guestSsid || 'Heimnetz-Gast'};P:SmartDashboard-Guest;;`,
        }),
    });
}

export function fetchFritzTraffic(
    parameters: { host: string; username: string },
    signal?: AbortSignal,
): Promise<FritzTrafficPayload> {
    return requestWidgetEndpoint<FritzTrafficPayload>({
        endpoint: '/api/fritzbox/traffic',
        query: {
            host: parameters.host,
            username: parameters.username,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 320,
        mockResolver: () => ({
            demo: true,
            host: parameters.host,
            online: true,
            wanAccessType: 'VDSL2',
            downCurrentMbps: 44.2,
            upCurrentMbps: 8.6,
            downMaxMbps: 250,
            upMaxMbps: 44,
            totalBytesReceived: 482_190_000_000,
            totalBytesSent: 69_420_000_000,
            uptimeSeconds: 412840,
            externalIp: '87.152.114.88',
            history: MOCK_FRITZ_TRAFFIC_HISTORY,
        }),
    });
}
