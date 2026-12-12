import { serverCache, type CacheLoadResult } from '../cache.ts';
import {
    authenticateFritzAhaSession,
    fetchFritzCallList,
    fetchFritzDeviceInfo,
    fetchFritzGuestWlanInfo,
    fetchFritzHosts,
    fetchFritzSmartHomeDevices,
    fetchFritzWanLinkAndTraffic,
    normalizeFritzTarget,
    setFritzGuestWlanEnabled,
    setFritzSmartHomeSwitch,
    setFritzSmartHomeTemperature,
    validateMacAddress,
    validateSmartHomeAin,
    wakeFritzHost,
    type FritzCallEntry,
    type FritzCredentials,
    type FritzHostDevice,
    type FritzSmartHomeDevice,
    type FritzTarget,
} from '../providers/fritzbox.ts';
import { HttpApiError } from '../providers/http.ts';
import { readSecret } from '../secretStore.ts';
import { readPersistedState } from '../stateStore.ts';
import { isEnvironmentDemoOverrideEnabled, isStateDemoModeEnabled } from './demoMode.ts';

export const DEFAULT_FRITZ_HOST = 'fritz.box';
export const DEFAULT_FRITZ_USERNAME = 'dashboard-ro';
export const DEFAULT_FRITZ_GUEST_SSID = 'Heimnetz-Gast';

const FRITZ_STATUS_TTL_MS = 5 * 1000;
const FRITZ_HOSTS_TTL_MS = 15 * 1000;
const FRITZ_CALLS_TTL_MS = 20 * 1000;
const FRITZ_SMARTHOME_TTL_MS = 5 * 1000;
const FRITZ_GUEST_WIFI_TTL_MS = 10 * 1000;
const FRITZ_TRAFFIC_TTL_MS = 4 * 1000;
const MAX_TRAFFIC_HISTORY_POINTS = 24;

export interface FritzResolvedConfig {
    host: string;
    username: string;
    password: string;
    guestSsid: string;
    useHttps: boolean;
    tr64Port?: number;
    configured: boolean;
    mockMode: boolean;
    demo: boolean;
    passwordSource: 'secret' | 'env' | 'none';
    hasEnvironmentHost: boolean;
    hasEnvironmentUsername: boolean;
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

export interface FritzHostDevicePayloadFallback {
    demo: boolean;
    configured?: boolean;
}

export interface FritzDevicesPayload {
    demo: boolean;
    configured?: boolean;
    host: string;
    totalCount: number;
    onlineCount: number;
    devices: FritzHostDevice[];
}

export interface FritzCallsPayload {
    demo: boolean;
    configured?: boolean;
    host: string;
    totalCount: number;
    missedCount: number;
    calls: FritzCallEntry[];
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

const trafficHistoryByHost = new Map<string, FritzTrafficSample[]>();

function recordTrafficSample(
    hostKey: string,
    downMbps: number,
    upMbps: number,
): FritzTrafficSample[] {
    const existing = trafficHistoryByHost.get(hostKey) || [];
    const nextSamples = [
        ...existing,
        {
            timestamp: Date.now(),
            downMbps: Number(downMbps.toFixed(2)),
            upMbps: Number(upMbps.toFixed(2)),
        },
    ].slice(-MAX_TRAFFIC_HISTORY_POINTS);
    trafficHistoryByHost.set(hostKey, nextSamples);
    return nextSamples;
}

function escapeWifiQrField(rawValue: string): string {
    return rawValue.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiQrPayload(options: {
    ssid: string;
    passphrase: string;
    encryption: 'WPA2' | 'WPA' | 'nopass';
}): string {
    const authType = options.encryption === 'nopass' || !options.passphrase ? 'nopass' : 'WPA';
    const escapedSsid = escapeWifiQrField(options.ssid);
    if (authType === 'nopass') {
        return `WIFI:T:nopass;S:${escapedSsid};;`;
    }
    const escapedPassphrase = escapeWifiQrField(options.passphrase);
    return `WIFI:T:WPA;S:${escapedSsid};P:${escapedPassphrase};;`;
}

function buildInitialDemoTrafficHistory(): FritzTrafficSample[] {
    const now = Date.now();
    const downloadSeries = [18.4, 24.1, 31.8, 22.5, 48.2, 64.0, 41.7, 29.3, 35.6, 52.4, 38.9, 44.2];
    const uploadSeries = [3.1, 4.2, 5.8, 3.9, 8.4, 11.2, 6.7, 4.8, 5.5, 9.1, 7.2, 8.6];
    return downloadSeries.map((downMbps, index) => ({
        timestamp: now - (downloadSeries.length - index) * 5000,
        downMbps,
        upMbps: uploadSeries[index] ?? 4.0,
    }));
}

const demoState = {
    guestWifiOn: false,
    guestPassphrase: 'SmartDashboard-Guest',
    devices: [
        {
            identifier: '00:11:32:AA:BB:01',
            name: 'nas-unraid',
            ipAddress: '192.168.178.10',
            macAddress: '00:11:32:AA:BB:01',
            active: true,
            interfaceType: 'LAN',
            speedMbps: 1000,
            guest: false,
            modelName: 'Synology DiskStation',
            wakeOnLanSupported: true,
        },
        {
            identifier: 'DC:A6:32:12:34:56',
            name: 'proxmox-node-01',
            ipAddress: '192.168.178.105',
            macAddress: 'DC:A6:32:12:34:56',
            active: true,
            interfaceType: 'LAN',
            speedMbps: 2500,
            guest: false,
            modelName: 'Linux Host',
            wakeOnLanSupported: true,
        },
        {
            identifier: 'AC:DE:48:00:11:22',
            name: 'MacBook-Pro',
            ipAddress: '192.168.178.42',
            macAddress: 'AC:DE:48:00:11:22',
            active: true,
            interfaceType: 'WLAN',
            speedMbps: 866,
            guest: false,
            modelName: '',
            wakeOnLanSupported: false,
        },
        {
            identifier: 'B8:27:EB:44:55:66',
            name: 'Hue-Bridge',
            ipAddress: '192.168.178.20',
            macAddress: 'B8:27:EB:44:55:66',
            active: true,
            interfaceType: 'LAN',
            speedMbps: 100,
            guest: false,
            modelName: 'Philips Hue',
            wakeOnLanSupported: true,
        },
        {
            identifier: '7C:2F:80:99:11:22',
            name: 'Workstation-LAN',
            ipAddress: '192.168.178.64',
            macAddress: '7C:2F:80:99:11:22',
            active: false,
            interfaceType: 'LAN',
            speedMbps: 0,
            guest: false,
            modelName: 'Desktop PC',
            wakeOnLanSupported: true,
        },
        {
            identifier: '44:65:0D:77:88:99',
            name: 'Pixel-Gast',
            ipAddress: '192.168.179.22',
            macAddress: '44:65:0D:77:88:99',
            active: true,
            interfaceType: 'Guest',
            speedMbps: 433,
            guest: true,
            modelName: '',
            wakeOnLanSupported: false,
        },
    ] satisfies FritzHostDevice[],
    calls: [
        {
            identifier: 'call-1',
            direction: 'missed',
            callerName: 'Dr. Weber Praxis',
            callerNumber: '0251 987654',
            calledNumber: '981234',
            timestampLabel: '04.12.26 09:42',
            timestampIso: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
            durationSeconds: 0,
            portName: 'FRITZ!Fon C6',
        },
        {
            identifier: 'call-2',
            direction: 'incoming',
            callerName: 'Anna Büro',
            callerNumber: '0171 4455667',
            calledNumber: '981234',
            timestampLabel: '04.12.26 08:15',
            timestampIso: new Date(Date.now() - 130 * 60 * 1000).toISOString(),
            durationSeconds: 420,
            portName: 'FRITZ!Fon C6',
        },
        {
            identifier: 'call-3',
            direction: 'outgoing',
            callerName: 'Stadtwerke Service',
            callerNumber: '0800 1234560',
            calledNumber: '0800 1234560',
            timestampLabel: '03.12.26 16:50',
            timestampIso: new Date(Date.now() - 17 * 60 * 60 * 1000).toISOString(),
            durationSeconds: 240,
            portName: 'FRITZ!App Fon',
        },
        {
            identifier: 'call-4',
            direction: 'missed',
            callerName: 'Unbekannt',
            callerNumber: '030 22334455',
            calledNumber: '981234',
            timestampLabel: '03.12.26 11:20',
            timestampIso: new Date(Date.now() - 22 * 60 * 60 * 1000).toISOString(),
            durationSeconds: 0,
            portName: 'Anrufbeantworter 1',
        },
    ] satisfies FritzCallEntry[],
    smartHomeDevices: [
        {
            ain: '08761 0123456',
            name: 'Schreibtisch Rack',
            productName: 'FRITZ!DECT 200',
            present: true,
            category: 'switch',
            isSwitch: true,
            isPowerMeter: true,
            isThermostat: false,
            isTemperatureSensor: true,
            switchState: true,
            powerWatts: 46.8,
            energyWh: 18420,
            temperatureCelsius: 22.5,
            targetCelsius: null,
            thermostatMode: null,
            windowOpen: false,
            batteryLow: false,
            batteryPercent: null,
        },
        {
            ain: '11630 0654321',
            name: 'Kaffeemaschine',
            productName: 'FRITZ!DECT 210',
            present: true,
            category: 'switch',
            isSwitch: true,
            isPowerMeter: true,
            isThermostat: false,
            isTemperatureSensor: true,
            switchState: false,
            powerWatts: 0.0,
            energyWh: 6120,
            temperatureCelsius: 21.0,
            targetCelsius: null,
            thermostatMode: null,
            windowOpen: false,
            batteryLow: false,
            batteryPercent: null,
        },
        {
            ain: '09995 0456789',
            name: 'Wohnzimmer Heizung',
            productName: 'FRITZ!DECT 302',
            present: true,
            category: 'thermostat',
            isSwitch: false,
            isPowerMeter: false,
            isThermostat: true,
            isTemperatureSensor: true,
            switchState: null,
            powerWatts: null,
            energyWh: null,
            temperatureCelsius: 21.0,
            targetCelsius: 21.5,
            thermostatMode: 'temperature',
            windowOpen: false,
            batteryLow: false,
            batteryPercent: 85,
        },
        {
            ain: '09995 0778899',
            name: 'Arbeitszimmer Heizung',
            productName: 'FRITZ!DECT 301',
            present: true,
            category: 'thermostat',
            isSwitch: false,
            isPowerMeter: false,
            isThermostat: true,
            isTemperatureSensor: true,
            switchState: null,
            powerWatts: null,
            energyWh: null,
            temperatureCelsius: 20.0,
            targetCelsius: 20.5,
            thermostatMode: 'temperature',
            windowOpen: false,
            batteryLow: false,
            batteryPercent: 70,
        },
    ] as FritzSmartHomeDevice[],
    trafficHistory: buildInitialDemoTrafficHistory(),
};

export async function resolveFritzConfig(overrides?: {
    host?: string;
    username?: string;
    guestSsid?: string;
    useHttps?: boolean;
    tr64Port?: number;
}): Promise<FritzResolvedConfig> {
    let persistedHost = '';
    let persistedUsername = '';
    let persistedGuestSsid = '';
    let persistedUseHttps = false;
    let persistedTr64Port: number | undefined;
    let stateDemoEnabled = false;

    try {
        const state = await readPersistedState();
        stateDemoEnabled = isStateDemoModeEnabled(state);
        const fritz = state?.settings?.fritz;
        if (fritz && typeof fritz === 'object' && !Array.isArray(fritz)) {
            const record = fritz as Record<string, unknown>;
            if (typeof record.host === 'string') {
                persistedHost = record.host.trim();
            }
            if (typeof record.username === 'string') {
                persistedUsername = record.username.trim();
            }
            if (typeof record.guestSsid === 'string') {
                persistedGuestSsid = record.guestSsid.trim();
            }
            if (typeof record.useHttps === 'boolean') {
                persistedUseHttps = record.useHttps;
            }
            if (typeof record.tr64Port === 'number' && Number.isFinite(record.tr64Port)) {
                persistedTr64Port = record.tr64Port;
            }
        }
    } catch {
        // Ignore state read issues and fall back to env/defaults
    }

    const environmentHost = process.env.FRITZ_HOST?.trim() || '';
    const environmentUsername = process.env.FRITZ_USERNAME?.trim() || '';
    const environmentPassword = process.env.FRITZ_PASSWORD?.trim() || '';
    const secretPassword = (await readSecret('fritz.password')) || '';

    const rawOverrideHost = overrides?.host?.trim() || '';
    const explicitOverrideHost =
        rawOverrideHost && rawOverrideHost !== DEFAULT_FRITZ_HOST ? rawOverrideHost : '';
    const explicitPersistedHost =
        persistedHost && persistedHost !== DEFAULT_FRITZ_HOST ? persistedHost : '';

    const host =
        explicitOverrideHost ||
        explicitPersistedHost ||
        environmentHost ||
        rawOverrideHost ||
        persistedHost ||
        DEFAULT_FRITZ_HOST;

    const rawOverrideUsername = overrides?.username?.trim() || '';
    const explicitOverrideUsername =
        rawOverrideUsername && rawOverrideUsername !== DEFAULT_FRITZ_USERNAME
            ? rawOverrideUsername
            : '';
    const explicitPersistedUsername =
        persistedUsername && persistedUsername !== DEFAULT_FRITZ_USERNAME ? persistedUsername : '';

    const username =
        explicitOverrideUsername ||
        explicitPersistedUsername ||
        environmentUsername ||
        rawOverrideUsername ||
        persistedUsername ||
        DEFAULT_FRITZ_USERNAME;

    const guestSsid =
        overrides?.guestSsid?.trim() || persistedGuestSsid || DEFAULT_FRITZ_GUEST_SSID;
    const useHttps =
        typeof overrides?.useHttps === 'boolean' ? overrides.useHttps : persistedUseHttps;
    const tr64Port =
        typeof overrides?.tr64Port === 'number' && Number.isFinite(overrides.tr64Port)
            ? overrides.tr64Port
            : persistedTr64Port;

    let password = '';
    let passwordSource: FritzResolvedConfig['passwordSource'] = 'none';
    if (secretPassword) {
        password = secretPassword;
        passwordSource = 'secret';
    } else if (environmentPassword) {
        password = environmentPassword;
        passwordSource = 'env';
    }

    const configured = Boolean(password);
    const mockMode = isEnvironmentDemoOverrideEnabled() || stateDemoEnabled;

    return {
        host,
        username,
        password,
        guestSsid,
        useHttps,
        tr64Port,
        configured,
        mockMode,
        demo: mockMode,
        passwordSource,
        hasEnvironmentHost: Boolean(environmentHost),
        hasEnvironmentUsername: Boolean(environmentUsername),
    };
}

function buildTargetAndCredentials(config: FritzResolvedConfig): {
    target: FritzTarget;
    credentials: FritzCredentials;
} {
    const target = normalizeFritzTarget(config.host, {
        useHttps: config.useHttps,
        tr64Port: config.tr64Port,
    });
    const credentials: FritzCredentials = {
        username: config.username,
        password: config.password,
    };
    return { target, credentials };
}

export async function getFritzConfigStatus(): Promise<FritzConfigStatusPayload> {
    const config = await resolveFritzConfig();
    const defaultPort = config.useHttps ? 49443 : 49000;
    return {
        host: config.host,
        username: config.username,
        guestSsid: config.guestSsid,
        useHttps: config.useHttps,
        tr64Port: config.tr64Port ?? defaultPort,
        hasPassword: config.configured,
        passwordSource: config.passwordSource,
        hasEnvironmentHost: config.hasEnvironmentHost,
        hasEnvironmentUsername: config.hasEnvironmentUsername,
        configured: config.configured,
        demo: config.mockMode || !config.configured,
    };
}

export async function testFritzConnection(parameters?: {
    host?: string;
    username?: string;
    guestSsid?: string;
    useHttps?: boolean;
    tr64Port?: number;
}): Promise<FritzConnectionTestPayload> {
    const config = await resolveFritzConfig(parameters);
    if (!config.password) {
        throw new HttpApiError(
            400,
            'Bitte zuerst ein FRITZ!Box Passwort im Secret-Store hinterlegen.',
        );
    }

    const { target, credentials } = buildTargetAndCredentials(config);

    let tr64Ok = false;
    let ahaOk = false;
    let modelName = 'FRITZ!Box';
    let firmwareVersion = '';
    let guestSsid = config.guestSsid;
    let deviceCount = 0;
    let smartHomeCount = 0;
    let tr64Error: string | undefined;
    let ahaError: string | undefined;

    try {
        const [deviceInfo, hosts, guestWlan] = await Promise.all([
            fetchFritzDeviceInfo(target, credentials),
            fetchFritzHosts(target, credentials),
            fetchFritzGuestWlanInfo(target, credentials, config.guestSsid).catch(() => null),
        ]);
        tr64Ok = true;
        modelName = deviceInfo.modelName;
        firmwareVersion = deviceInfo.softwareVersion;
        deviceCount = hosts.filter((entry) => entry.active).length;
        if (guestWlan?.ssid) {
            guestSsid = guestWlan.ssid;
        }
    } catch (error) {
        tr64Error = error instanceof Error ? error.message : 'TR-064 Verbindung fehlgeschlagen.';
    }

    try {
        await authenticateFritzAhaSession(target, credentials, true);
        const smartHomeDevices = await fetchFritzSmartHomeDevices(target, credentials);
        ahaOk = true;
        smartHomeCount = smartHomeDevices.length;
    } catch (error) {
        ahaError = error instanceof Error ? error.message : 'AHA-HTTP Login fehlgeschlagen.';
    }

    return {
        connected: tr64Ok || ahaOk,
        host: target.hostLabel,
        tr64Ok,
        ahaOk,
        modelName,
        firmwareVersion,
        guestSsid,
        deviceCount,
        smartHomeCount,
        ...(tr64Error ? { tr64Error } : {}),
        ...(ahaError ? { ahaError } : {}),
    };
}

export function invalidateFritzCaches(hostLabel?: string): void {
    if (hostLabel) {
        serverCache.deleteByPrefix(`fritzbox:status:${hostLabel}`);
        serverCache.deleteByPrefix(`fritzbox:devices:${hostLabel}`);
        serverCache.deleteByPrefix(`fritzbox:calls:${hostLabel}`);
        serverCache.deleteByPrefix(`fritzbox:smarthome:${hostLabel}`);
        serverCache.deleteByPrefix(`fritzbox:guestwifi:${hostLabel}`);
        serverCache.deleteByPrefix(`fritzbox:traffic:${hostLabel}`);
        return;
    }
    serverCache.deleteByPrefix('fritzbox:');
}

export async function getFritzStatus(parameters: {
    host?: string;
    username?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<FritzStatusPayload>> {
    const config = await resolveFritzConfig(parameters);

    if (config.demo) {
        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                host: config.host,
                online: true,
                modelName: 'FRITZ!Box 7590',
                firmwareVersion: '8.00',
                externalIp: '87.152.114.88',
                uptimeSeconds: 412840,
                wanAccessType: 'VDSL2',
                guestWifiOn: demoState.guestWifiOn,
                guestSsid: config.guestSsid,
                downMbps: 248,
                upMbps: 42,
                downMaxMbps: 250,
                upMaxMbps: 44,
                connectedDevices: demoState.devices.filter((device) => device.active).length,
            },
        };
    }

    if (!config.configured) {
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                host: config.host,
                online: false,
                modelName: 'FRITZ!Box',
                firmwareVersion: '',
                externalIp: '',
                uptimeSeconds: 0,
                wanAccessType: '',
                guestWifiOn: false,
                guestSsid: config.guestSsid,
                downMbps: 0,
                upMbps: 0,
                downMaxMbps: 0,
                upMaxMbps: 0,
                connectedDevices: 0,
            },
        };
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    const cacheKey = `fritzbox:status:${target.hostLabel}:${config.username}`;

    return serverCache.getOrLoad<FritzStatusPayload>(
        cacheKey,
        { ttlMs: FRITZ_STATUS_TTL_MS, forceRefresh: parameters.forceRefresh },
        async () => {
            const [deviceInfo, wanStatus, hosts, guestInfo] = await Promise.all([
                fetchFritzDeviceInfo(target, credentials).catch(() => ({
                    modelName: 'FRITZ!Box',
                    softwareVersion: '',
                    uptimeSeconds: 0,
                    serialNumber: '',
                })),
                fetchFritzWanLinkAndTraffic(target, credentials),
                fetchFritzHosts(target, credentials).catch(() => []),
                fetchFritzGuestWlanInfo(target, credentials, config.guestSsid).catch(() => null),
            ]);

            const activeDevicesCount = hosts.filter((device) => device.active).length;
            const resolvedDownMbps =
                wanStatus.downMaxMbps > 0 ? wanStatus.downMaxMbps : wanStatus.downCurrentMbps;
            const resolvedUpMbps =
                wanStatus.upMaxMbps > 0 ? wanStatus.upMaxMbps : wanStatus.upCurrentMbps;

            return {
                demo: false,
                configured: true,
                host: target.hostLabel,
                online: wanStatus.online,
                modelName: deviceInfo.modelName,
                firmwareVersion: deviceInfo.softwareVersion,
                externalIp: wanStatus.externalIp,
                uptimeSeconds: wanStatus.uptimeSeconds || deviceInfo.uptimeSeconds,
                wanAccessType: wanStatus.wanAccessType,
                guestWifiOn: guestInfo?.enabled ?? false,
                guestSsid: guestInfo?.ssid || config.guestSsid,
                downMbps: Number(resolvedDownMbps.toFixed(1)),
                upMbps: Number(resolvedUpMbps.toFixed(1)),
                downMaxMbps: wanStatus.downMaxMbps,
                upMaxMbps: wanStatus.upMaxMbps,
                connectedDevices: activeDevicesCount,
            };
        },
    );
}

export async function getFritzDevices(parameters: {
    host?: string;
    username?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<FritzDevicesPayload>> {
    const config = await resolveFritzConfig(parameters);

    if (config.demo) {
        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                host: config.host,
                totalCount: demoState.devices.length,
                onlineCount: demoState.devices.filter((device) => device.active).length,
                devices: demoState.devices,
            },
        };
    }

    if (!config.configured) {
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                host: config.host,
                totalCount: 0,
                onlineCount: 0,
                devices: [],
            },
        };
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    const cacheKey = `fritzbox:devices:${target.hostLabel}:${config.username}`;

    return serverCache.getOrLoad<FritzDevicesPayload>(
        cacheKey,
        { ttlMs: FRITZ_HOSTS_TTL_MS, forceRefresh: parameters.forceRefresh },
        async () => {
            const devices = await fetchFritzHosts(target, credentials);
            const sortedDevices = [...devices].sort((left, right) => {
                if (left.active !== right.active) {
                    return left.active ? -1 : 1;
                }
                return left.name.localeCompare(right.name, 'de');
            });

            return {
                demo: false,
                configured: true,
                host: target.hostLabel,
                totalCount: sortedDevices.length,
                onlineCount: sortedDevices.filter((device) => device.active).length,
                devices: sortedDevices,
            };
        },
    );
}

export async function triggerFritzWakeOnLan(parameters: {
    host?: string;
    macAddress: string;
}): Promise<{ ok: boolean; demo: boolean; macAddress: string }> {
    const cleanMac = validateMacAddress(parameters.macAddress);
    const config = await resolveFritzConfig({ host: parameters.host });

    if (config.demo) {
        return { ok: true, demo: true, macAddress: cleanMac };
    }

    if (!config.configured) {
        throw new HttpApiError(400, 'FRITZ!Box ist nicht konfiguriert.');
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    await wakeFritzHost(target, credentials, cleanMac);
    invalidateFritzCaches(target.hostLabel);
    return { ok: true, demo: false, macAddress: cleanMac };
}

export async function getFritzCalls(parameters: {
    host?: string;
    username?: string;
    maxCalls?: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<FritzCallsPayload>> {
    const config = await resolveFritzConfig(parameters);
    const maxCalls = Math.max(5, Math.min(50, parameters.maxCalls ?? 25));

    if (config.demo) {
        const calls = demoState.calls.slice(0, maxCalls);
        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                host: config.host,
                totalCount: calls.length,
                missedCount: calls.filter((entry) => entry.direction === 'missed').length,
                calls,
            },
        };
    }

    if (!config.configured) {
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                host: config.host,
                totalCount: 0,
                missedCount: 0,
                calls: [],
            },
        };
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    const cacheKey = `fritzbox:calls:${target.hostLabel}:${config.username}:${maxCalls}`;

    return serverCache.getOrLoad<FritzCallsPayload>(
        cacheKey,
        { ttlMs: FRITZ_CALLS_TTL_MS, forceRefresh: parameters.forceRefresh },
        async () => {
            const calls = await fetchFritzCallList(target, credentials, maxCalls);
            return {
                demo: false,
                configured: true,
                host: target.hostLabel,
                totalCount: calls.length,
                missedCount: calls.filter((entry) => entry.direction === 'missed').length,
                calls,
            };
        },
    );
}

export async function getFritzSmartHome(parameters: {
    host?: string;
    username?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<FritzSmartHomePayload>> {
    const config = await resolveFritzConfig(parameters);

    if (config.demo) {
        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                host: config.host,
                devices: demoState.smartHomeDevices,
            },
        };
    }

    if (!config.configured) {
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                host: config.host,
                devices: [],
            },
        };
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    const cacheKey = `fritzbox:smarthome:${target.hostLabel}:${config.username}`;

    return serverCache.getOrLoad<FritzSmartHomePayload>(
        cacheKey,
        { ttlMs: FRITZ_SMARTHOME_TTL_MS, forceRefresh: parameters.forceRefresh },
        async () => {
            const devices = await fetchFritzSmartHomeDevices(target, credentials);
            return {
                demo: false,
                configured: true,
                host: target.hostLabel,
                devices: [...devices].sort((left, right) =>
                    left.name.localeCompare(right.name, 'de'),
                ),
            };
        },
    );
}

export async function toggleFritzSmartHomeSwitch(parameters: {
    host?: string;
    ain: string;
    enabled: boolean;
}): Promise<{ demo: boolean; ain: string; switchState: boolean }> {
    const cleanAin = validateSmartHomeAin(parameters.ain);
    const config = await resolveFritzConfig({ host: parameters.host });

    if (config.demo) {
        const device = demoState.smartHomeDevices.find((entry) => entry.ain === cleanAin);
        if (device && device.isSwitch) {
            device.switchState = parameters.enabled;
            device.powerWatts = parameters.enabled ? 42.5 : 0.0;
        }
        return { demo: true, ain: cleanAin, switchState: parameters.enabled };
    }

    if (!config.configured) {
        throw new HttpApiError(400, 'FRITZ!Box ist nicht konfiguriert.');
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    const switchState = await setFritzSmartHomeSwitch(
        target,
        credentials,
        cleanAin,
        parameters.enabled,
    );
    invalidateFritzCaches(target.hostLabel);
    return { demo: false, ain: cleanAin, switchState };
}

export async function updateFritzSmartHomeTemperature(parameters: {
    host?: string;
    ain: string;
    mode?: 'temperature' | 'off' | 'boost';
    targetCelsius?: number;
}): Promise<{
    demo: boolean;
    ain: string;
    targetCelsius: number | null;
    thermostatMode: 'temperature' | 'off' | 'boost';
}> {
    const cleanAin = validateSmartHomeAin(parameters.ain);
    const config = await resolveFritzConfig({ host: parameters.host });

    if (config.demo) {
        const device = demoState.smartHomeDevices.find((entry) => entry.ain === cleanAin);
        const resolvedMode = parameters.mode || 'temperature';
        const resolvedCelsius =
            resolvedMode === 'temperature'
                ? Math.max(8, Math.min(28, Math.round((parameters.targetCelsius ?? 21) * 2) / 2))
                : null;
        if (device && device.isThermostat) {
            device.thermostatMode = resolvedMode;
            device.targetCelsius = resolvedCelsius;
        }
        return {
            demo: true,
            ain: cleanAin,
            targetCelsius: resolvedCelsius,
            thermostatMode: resolvedMode,
        };
    }

    if (!config.configured) {
        throw new HttpApiError(400, 'FRITZ!Box ist nicht konfiguriert.');
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    const updated = await setFritzSmartHomeTemperature(target, credentials, cleanAin, {
        mode: parameters.mode,
        targetCelsius: parameters.targetCelsius,
    });
    invalidateFritzCaches(target.hostLabel);
    return {
        demo: false,
        ain: cleanAin,
        targetCelsius: updated.targetCelsius,
        thermostatMode: updated.thermostatMode,
    };
}

export async function getFritzGuestWifi(parameters: {
    host?: string;
    username?: string;
    guestSsid?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<FritzGuestWifiPayload>> {
    const config = await resolveFritzConfig(parameters);

    if (config.demo) {
        const ssid = config.guestSsid || DEFAULT_FRITZ_GUEST_SSID;
        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                host: config.host,
                enabled: demoState.guestWifiOn,
                guestWifiOn: demoState.guestWifiOn,
                ssid,
                passphrase: demoState.guestPassphrase,
                encryption: 'WPA2',
                remainingMinutes: demoState.guestWifiOn ? 115 : null,
                qrPayload: buildWifiQrPayload({
                    ssid,
                    passphrase: demoState.guestPassphrase,
                    encryption: 'WPA2',
                }),
            },
        };
    }

    if (!config.configured) {
        const ssid = config.guestSsid || DEFAULT_FRITZ_GUEST_SSID;
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                host: config.host,
                enabled: false,
                guestWifiOn: false,
                ssid,
                passphrase: '',
                encryption: 'nopass',
                remainingMinutes: null,
                qrPayload: '',
            },
        };
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    const cacheKey = `fritzbox:guestwifi:${target.hostLabel}:${config.username}:${config.guestSsid}`;

    return serverCache.getOrLoad<FritzGuestWifiPayload>(
        cacheKey,
        { ttlMs: FRITZ_GUEST_WIFI_TTL_MS, forceRefresh: parameters.forceRefresh },
        async () => {
            const guestInfo = await fetchFritzGuestWlanInfo(target, credentials, config.guestSsid);
            return {
                demo: false,
                configured: true,
                host: target.hostLabel,
                enabled: guestInfo.enabled,
                guestWifiOn: guestInfo.enabled,
                ssid: guestInfo.ssid,
                passphrase: guestInfo.passphrase,
                encryption: guestInfo.encryption,
                remainingMinutes: guestInfo.remainingMinutes,
                qrPayload: buildWifiQrPayload({
                    ssid: guestInfo.ssid,
                    passphrase: guestInfo.passphrase,
                    encryption: guestInfo.encryption,
                }),
            };
        },
    );
}

export async function updateFritzGuestWifi(parameters: {
    host?: string;
    guestSsid?: string;
    enabled: boolean;
}): Promise<FritzGuestWifiPayload> {
    const config = await resolveFritzConfig(parameters);

    if (config.demo) {
        demoState.guestWifiOn = parameters.enabled;
        const ssid = config.guestSsid || DEFAULT_FRITZ_GUEST_SSID;
        return {
            demo: true,
            configured: config.configured,
            host: config.host,
            enabled: demoState.guestWifiOn,
            guestWifiOn: demoState.guestWifiOn,
            ssid,
            passphrase: demoState.guestPassphrase,
            encryption: 'WPA2',
            remainingMinutes: demoState.guestWifiOn ? 120 : null,
            qrPayload: buildWifiQrPayload({
                ssid,
                passphrase: demoState.guestPassphrase,
                encryption: 'WPA2',
            }),
        };
    }

    if (!config.configured) {
        throw new HttpApiError(400, 'FRITZ!Box ist nicht konfiguriert.');
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    const updated = await setFritzGuestWlanEnabled(
        target,
        credentials,
        config.guestSsid,
        parameters.enabled,
    );
    invalidateFritzCaches(target.hostLabel);

    return {
        demo: false,
        configured: true,
        host: target.hostLabel,
        enabled: updated.enabled,
        guestWifiOn: updated.enabled,
        ssid: updated.ssid,
        passphrase: updated.passphrase,
        encryption: updated.encryption,
        remainingMinutes: updated.remainingMinutes,
        qrPayload: buildWifiQrPayload({
            ssid: updated.ssid,
            passphrase: updated.passphrase,
            encryption: updated.encryption,
        }),
    };
}

export async function getFritzTraffic(parameters: {
    host?: string;
    username?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<FritzTrafficPayload>> {
    const config = await resolveFritzConfig(parameters);

    if (config.demo) {
        const lastSample = demoState.trafficHistory[demoState.trafficHistory.length - 1];
        const nextDown = Number(
            Math.max(
                8,
                Math.min(220, (lastSample?.downMbps ?? 40) + (Math.random() - 0.45) * 18),
            ).toFixed(1),
        );
        const nextUp = Number(
            Math.max(
                1.2,
                Math.min(38, (lastSample?.upMbps ?? 6) + (Math.random() - 0.48) * 5),
            ).toFixed(1),
        );
        demoState.trafficHistory = [
            ...demoState.trafficHistory,
            { timestamp: Date.now(), downMbps: nextDown, upMbps: nextUp },
        ].slice(-MAX_TRAFFIC_HISTORY_POINTS);

        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                host: config.host,
                online: true,
                wanAccessType: 'VDSL2',
                downCurrentMbps: nextDown,
                upCurrentMbps: nextUp,
                downMaxMbps: 250,
                upMaxMbps: 44,
                totalBytesReceived: 482_190_000_000,
                totalBytesSent: 69_420_000_000,
                uptimeSeconds: 412840,
                externalIp: '87.152.114.88',
                history: demoState.trafficHistory,
            },
        };
    }

    if (!config.configured) {
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                host: config.host,
                online: false,
                wanAccessType: '',
                downCurrentMbps: 0,
                upCurrentMbps: 0,
                downMaxMbps: 0,
                upMaxMbps: 0,
                totalBytesReceived: 0,
                totalBytesSent: 0,
                uptimeSeconds: 0,
                externalIp: '',
                history: [],
            },
        };
    }

    const { target, credentials } = buildTargetAndCredentials(config);
    const cacheKey = `fritzbox:traffic:${target.hostLabel}:${config.username}`;

    return serverCache.getOrLoad<FritzTrafficPayload>(
        cacheKey,
        { ttlMs: FRITZ_TRAFFIC_TTL_MS, forceRefresh: parameters.forceRefresh },
        async () => {
            const wanStatus = await fetchFritzWanLinkAndTraffic(target, credentials);
            const history = recordTrafficSample(
                target.hostLabel,
                wanStatus.downCurrentMbps,
                wanStatus.upCurrentMbps,
            );
            return {
                demo: false,
                configured: true,
                host: target.hostLabel,
                online: wanStatus.online,
                wanAccessType: wanStatus.wanAccessType,
                downCurrentMbps: wanStatus.downCurrentMbps,
                upCurrentMbps: wanStatus.upCurrentMbps,
                downMaxMbps: wanStatus.downMaxMbps,
                upMaxMbps: wanStatus.upMaxMbps,
                totalBytesReceived: wanStatus.totalBytesReceived,
                totalBytesSent: wanStatus.totalBytesSent,
                uptimeSeconds: wanStatus.uptimeSeconds,
                externalIp: wanStatus.externalIp,
                history,
            };
        },
    );
}
