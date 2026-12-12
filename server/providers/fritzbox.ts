import crypto from 'node:crypto';
import net from 'node:net';
import {
    Agent,
    fetch as undiciFetch,
    type Headers as UndiciHeaders,
    type RequestInit as UndiciRequestInit,
} from 'undici';
import {
    applyOutboundUserAgent,
    HttpApiError,
    isTimeoutError,
    type OutboundHeadersInput,
} from './http.ts';
import {
    escapeXmlText,
    extractSoapFault,
    extractXmlAttribute,
    extractXmlTagBlocks,
    extractXmlTagText,
} from './fritzboxXml.ts';

export interface FritzTarget {
    hostLabel: string;
    hostname: string;
    useHttps: boolean;
    tr64Port: number;
    ahaBaseUrl: string;
    tr64BaseUrl: string;
}

export interface FritzCredentials {
    username: string;
    password: string;
}

export interface FritzDeviceInfo {
    modelName: string;
    softwareVersion: string;
    uptimeSeconds: number;
    serialNumber: string;
}

export interface FritzWanStatus {
    online: boolean;
    wanAccessType: string;
    physicalLinkStatus: string;
    connectionStatus: string;
    externalIp: string;
    uptimeSeconds: number;
    downMaxMbps: number;
    upMaxMbps: number;
    downCurrentMbps: number;
    upCurrentMbps: number;
    totalBytesReceived: number;
    totalBytesSent: number;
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

export interface FritzGuestWlanInfo {
    serviceIndex: number;
    enabled: boolean;
    ssid: string;
    passphrase: string;
    encryption: 'WPA2' | 'WPA' | 'nopass';
    remainingMinutes: number | null;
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

interface DigestChallenge {
    realm: string;
    nonce: string;
    qop?: string;
    opaque?: string;
    algorithm?: string;
}

interface CachedAhaSession {
    sid: string;
    expiresAtMs: number;
}

const AHA_SESSION_TTL_MS = 15 * 60 * 1000;
const ahaSessionCache = new Map<string, CachedAhaSession>();
const guestWlanIndexCache = new Map<string, number>();

const insecureRouterDispatcher = new Agent({
    connect: {
        rejectUnauthorized: false,
    },
});

function isDisallowedFritzHost(hostname: string): boolean {
    const clean = hostname
        .trim()
        .toLowerCase()
        .replace(/^\[|\]$/g, '');
    if (!clean) {
        return true;
    }
    if (clean === 'localhost' || clean.endsWith('.localhost')) {
        return true;
    }

    const ipVersion = net.isIP(clean);
    if (ipVersion === 4) {
        const octets = clean.split('.').map(Number);
        const firstOctet = octets[0];
        const secondOctet = octets[1];
        if (firstOctet === 0 || firstOctet === 127) {
            return true;
        }
        if (firstOctet === 169 && secondOctet === 254) {
            return true;
        }
        if (firstOctet >= 224) {
            return true;
        }
        return false;
    }

    if (ipVersion === 6) {
        if (clean === '::' || clean === '::1') {
            return true;
        }
        if (clean.startsWith('fe80:')) {
            return true;
        }
        return false;
    }

    return false;
}

export function normalizeFritzTarget(
    rawHost: string,
    options?: { useHttps?: boolean; tr64Port?: number },
): FritzTarget {
    const trimmed = rawHost.trim();
    if (!trimmed) {
        throw new HttpApiError(400, 'Bitte eine FRITZ!Box Adresse oder IP angeben.');
    }

    const explicitHttps = /^https:\/\//i.test(trimmed);
    const useHttps = typeof options?.useHttps === 'boolean' ? options.useHttps : explicitHttps;
    const withScheme = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `${useHttps ? 'https' : 'http'}://${trimmed}`;

    let parsed: URL;
    try {
        parsed = new URL(withScheme);
    } catch {
        throw new HttpApiError(400, 'Ungültige FRITZ!Box Adresse.');
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new HttpApiError(400, 'Nur HTTP und HTTPS werden für die FRITZ!Box unterstützt.');
    }

    if (parsed.username || parsed.password) {
        throw new HttpApiError(400, 'Zugangsdaten gehören nicht in die Router-Adresse.');
    }

    const hostname = parsed.hostname;
    if (!hostname || isDisallowedFritzHost(hostname)) {
        throw new HttpApiError(400, 'Diese Adresse ist als FRITZ!Box Ziel nicht zulässig.');
    }

    if (!/^[a-zA-Z0-9.-]+$/.test(hostname) && net.isIP(hostname.replace(/^\[|\]$/g, '')) === 0) {
        throw new HttpApiError(400, 'Ungültiger FRITZ!Box Hostname.');
    }

    const defaultTr64Port = useHttps ? 49443 : 49000;
    const requestedPort =
        typeof options?.tr64Port === 'number' &&
        Number.isFinite(options.tr64Port) &&
        options.tr64Port >= 1 &&
        options.tr64Port <= 65535
            ? Math.round(options.tr64Port)
            : defaultTr64Port;

    const ahaScheme = useHttps ? 'https' : 'http';
    const tr64Scheme = useHttps ? 'https' : 'http';
    const hostPart = parsed.port ? `${hostname}:${parsed.port}` : hostname;

    return {
        hostLabel: hostPart,
        hostname,
        useHttps,
        tr64Port: requestedPort,
        ahaBaseUrl: `${ahaScheme}://${hostPart}`,
        tr64BaseUrl: `${tr64Scheme}://${hostname}:${requestedPort}`,
    };
}

function buildFetchInit(
    target: FritzTarget,
    init: UndiciRequestInit,
    signal: AbortSignal,
): UndiciRequestInit {
    const requestInit: UndiciRequestInit = {
        ...init,
        headers: applyOutboundUserAgent(init.headers as OutboundHeadersInput | undefined),
        signal,
    };
    if (target.useHttps) {
        requestInit.dispatcher = insecureRouterDispatcher;
    }
    return requestInit;
}

async function fetchFritzText(
    target: FritzTarget,
    url: string,
    init: UndiciRequestInit,
    timeoutMilliseconds = 6000,
): Promise<{ status: number; headers: UndiciHeaders; body: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMilliseconds);

    try {
        const response = await undiciFetch(url, buildFetchInit(target, init, controller.signal));
        const body = await response.text();
        return {
            status: response.status,
            headers: response.headers,
            body,
        };
    } catch (error) {
        if (error instanceof HttpApiError) {
            throw error;
        }
        if (isTimeoutError(error)) {
            throw new HttpApiError(
                504,
                'FRITZ!Box im lokalen Netzwerk nicht rechtzeitig erreichbar (Zeitüberschreitung).',
            );
        }
        throw new HttpApiError(502, 'FRITZ!Box im lokalen Netzwerk nicht erreichbar.');
    } finally {
        clearTimeout(timer);
    }
}

function parseDigestHeader(headerValue: string): DigestChallenge | null {
    if (!/^digest\s+/i.test(headerValue)) {
        return null;
    }
    const rawParameters = headerValue.replace(/^digest\s+/i, '');
    const values: Record<string, string> = {};
    const parameterPattern = /([a-zA-Z0-9_-]+)=("([^"]*)"|([^,\s]+))/g;
    let match: RegExpExecArray | null;
    while ((match = parameterPattern.exec(rawParameters)) !== null) {
        const key = match[1].toLowerCase();
        const value = match[3] ?? match[4] ?? '';
        values[key] = value;
    }

    if (!values.realm || !values.nonce) {
        return null;
    }

    return {
        realm: values.realm,
        nonce: values.nonce,
        qop: values.qop,
        opaque: values.opaque,
        algorithm: values.algorithm,
    };
}

function hashDigestValue(algorithmName: string, input: string): string {
    const normalized = algorithmName.toUpperCase();
    const hashAlgorithm = normalized.startsWith('SHA-256') ? 'sha256' : 'md5';
    return crypto.createHash(hashAlgorithm).update(input, 'utf8').digest('hex');
}

function buildDigestAuthorizationHeader(options: {
    challenge: DigestChallenge;
    method: string;
    uriPath: string;
    username: string;
    password: string;
}): string {
    const { challenge, method, uriPath, username, password } = options;
    const algorithmName = (challenge.algorithm || 'MD5').toUpperCase();
    const clientNonce = crypto.randomBytes(8).toString('hex');
    const nonceCount = '00000001';

    let hashA1 = hashDigestValue(algorithmName, `${username}:${challenge.realm}:${password}`);
    if (algorithmName.endsWith('-SESS')) {
        hashA1 = hashDigestValue(algorithmName, `${hashA1}:${challenge.nonce}:${clientNonce}`);
    }

    const hashA2 = hashDigestValue(algorithmName, `${method}:${uriPath}`);
    const qopOptions = (challenge.qop || '')
        .split(',')
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean);
    const chosenQop = qopOptions.includes('auth') ? 'auth' : qopOptions[0];

    const responseDigest = chosenQop
        ? hashDigestValue(
              algorithmName,
              `${hashA1}:${challenge.nonce}:${nonceCount}:${clientNonce}:${chosenQop}:${hashA2}`,
          )
        : hashDigestValue(algorithmName, `${hashA1}:${challenge.nonce}:${hashA2}`);

    const segments: string[] = [
        `username="${username.replace(/"/g, '')}"`,
        `realm="${challenge.realm}"`,
        `nonce="${challenge.nonce}"`,
        `uri="${uriPath}"`,
        `response="${responseDigest}"`,
    ];
    if (challenge.algorithm) {
        segments.push(`algorithm=${challenge.algorithm}`);
    }
    if (challenge.opaque) {
        segments.push(`opaque="${challenge.opaque}"`);
    }
    if (chosenQop) {
        segments.push(`qop=${chosenQop}`);
        segments.push(`nc=${nonceCount}`);
        segments.push(`cnonce="${clientNonce}"`);
    }

    return `Digest ${segments.join(', ')}`;
}

async function tr64SoapRequest(options: {
    target: FritzTarget;
    credentials?: FritzCredentials;
    controlPath: string;
    serviceType: string;
    action: string;
    argumentsMap?: Record<string, string | number | boolean>;
    timeoutMilliseconds?: number;
}): Promise<string> {
    const {
        target,
        credentials,
        controlPath,
        serviceType,
        action,
        argumentsMap,
        timeoutMilliseconds = 6500,
    } = options;

    const normalizedPath = controlPath.startsWith('/') ? controlPath : `/${controlPath}`;
    const argumentXml = Object.entries(argumentsMap || {})
        .map(([key, value]) => `<${key}>${escapeXmlText(String(value))}</${key}>`)
        .join('');

    const soapEnvelope = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">',
        '<s:Body>',
        `<u:${action} xmlns:u="${escapeXmlText(serviceType)}">${argumentXml}</u:${action}>`,
        '</s:Body>',
        '</s:Envelope>',
    ].join('');

    const endpointUrl = `${target.tr64BaseUrl}${normalizedPath}`;
    const baseHeaders: Record<string, string> = {
        'Content-Type': 'text/xml; charset="utf-8"',
        SOAPAction: `"${serviceType}#${action}"`,
    };

    let response = await fetchFritzText(
        target,
        endpointUrl,
        {
            method: 'POST',
            headers: baseHeaders,
            body: soapEnvelope,
        },
        timeoutMilliseconds,
    );

    if (response.status === 401) {
        const authenticateHeader = response.headers.get('www-authenticate') || '';
        const challenge = parseDigestHeader(authenticateHeader);
        if (!challenge || !credentials?.password) {
            throw new HttpApiError(
                401,
                'FRITZ!Box TR-064 Authentifizierung fehlgeschlagen. Benutzername und Passwort prüfen.',
            );
        }

        const effectiveUsername = credentials.username.trim() || 'dslf-config';
        const authorizationHeader = buildDigestAuthorizationHeader({
            challenge,
            method: 'POST',
            uriPath: normalizedPath,
            username: effectiveUsername,
            password: credentials.password,
        });

        response = await fetchFritzText(
            target,
            endpointUrl,
            {
                method: 'POST',
                headers: {
                    ...baseHeaders,
                    Authorization: authorizationHeader,
                },
                body: soapEnvelope,
            },
            timeoutMilliseconds,
        );
    }

    if (response.status === 401) {
        throw new HttpApiError(
            401,
            'FRITZ!Box Anmeldung abgelehnt. Bitte Benutzername, Passwort und TR-064-Rechte prüfen.',
        );
    }

    const fault = extractSoapFault(response.body);
    if (fault) {
        if (fault.errorCode === 606 || fault.errorCode === 401) {
            throw new HttpApiError(
                403,
                'FRITZ!Box Benutzer hat keine Berechtigung für diese TR-064 Aktion.',
            );
        }
        const detail = fault.errorDescription || fault.faultString || 'SOAP Fehler';
        throw new HttpApiError(502, `FRITZ!Box TR-064 Fehler (${action}): ${detail}`);
    }

    if (response.status < 200 || response.status >= 300) {
        throw new HttpApiError(
            502,
            `FRITZ!Box TR-064 antwortete mit HTTP ${response.status} (${action}).`,
        );
    }

    return response.body;
}

async function fetchAuthorizedTr64Path(
    target: FritzTarget,
    credentials: FritzCredentials,
    rawRelativeOrAbsoluteUrl: string,
    timeoutMilliseconds = 7500,
): Promise<string> {
    let relativePathWithQuery = rawRelativeOrAbsoluteUrl.trim();
    if (/^https?:\/\//i.test(relativePathWithQuery)) {
        const parsed = new URL(relativePathWithQuery);
        relativePathWithQuery = `${parsed.pathname}${parsed.search}`;
    } else if (!relativePathWithQuery.startsWith('/')) {
        relativePathWithQuery = `/${relativePathWithQuery}`;
    }

    const endpointUrl = `${target.tr64BaseUrl}${relativePathWithQuery}`;
    let response = await fetchFritzText(
        target,
        endpointUrl,
        {
            method: 'GET',
            headers: { Accept: 'text/xml, application/xml' },
        },
        timeoutMilliseconds,
    );

    if (response.status === 401) {
        const challenge = parseDigestHeader(response.headers.get('www-authenticate') || '');
        if (!challenge || !credentials.password) {
            throw new HttpApiError(401, 'FRITZ!Box XML-Liste konnte nicht autorisiert werden.');
        }

        const effectiveUsername = credentials.username.trim() || 'dslf-config';
        const authorizationHeader = buildDigestAuthorizationHeader({
            challenge,
            method: 'GET',
            uriPath: relativePathWithQuery,
            username: effectiveUsername,
            password: credentials.password,
        });

        response = await fetchFritzText(
            target,
            endpointUrl,
            {
                method: 'GET',
                headers: {
                    Accept: 'text/xml, application/xml',
                    Authorization: authorizationHeader,
                },
            },
            timeoutMilliseconds,
        );
    }

    if (response.status < 200 || response.status >= 300) {
        throw new HttpApiError(
            502,
            `FRITZ!Box XML-Abruf fehlgeschlagen (HTTP ${response.status}).`,
        );
    }

    return response.body;
}

export async function fetchFritzDeviceInfo(
    target: FritzTarget,
    credentials: FritzCredentials,
): Promise<FritzDeviceInfo> {
    const xml = await tr64SoapRequest({
        target,
        credentials,
        controlPath: '/upnp/control/deviceinfo',
        serviceType: 'urn:dslforum-org:service:DeviceInfo:1',
        action: 'GetInfo',
    });

    const uptimeRaw = extractXmlTagText(xml, 'NewUpTime');
    return {
        modelName: extractXmlTagText(xml, 'NewModelName') || 'FRITZ!Box',
        softwareVersion: extractXmlTagText(xml, 'NewSoftwareVersion') || '',
        uptimeSeconds: uptimeRaw ? Math.max(0, Number.parseInt(uptimeRaw, 10) || 0) : 0,
        serialNumber: extractXmlTagText(xml, 'NewSerialNumber') || '',
    };
}

function parseFirstMonitorSampleMbps(rawCsv: string | null): number {
    if (!rawCsv) {
        return 0;
    }
    const firstToken = rawCsv.split(',')[0]?.trim();
    if (!firstToken) {
        return 0;
    }
    const bytesPerSecond = Number.parseFloat(firstToken);
    if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) {
        return 0;
    }
    return Number(((bytesPerSecond * 8) / 1_000_000).toFixed(2));
}

export interface FritzWanMaxRateInputs {
    layer1DownMaxBits?: number;
    layer1UpMaxBits?: number;
    monitorDownMaxMbps?: number;
    monitorUpMaxMbps?: number;
    dslCurrDownKbps?: number;
    dslCurrUpKbps?: number;
}

export function parseFritzDslLinkRatesKbps(xml: string): {
    downCurrKbps: number;
    upCurrKbps: number;
} {
    const rawStatus = (extractXmlTagText(xml, 'NewStatus') || '').trim().toLowerCase();
    if (rawStatus && rawStatus !== 'up') {
        return { downCurrKbps: 0, upCurrKbps: 0 };
    }
    const downCurrKbps = Number.parseFloat(extractXmlTagText(xml, 'NewDownstreamCurrRate') || '0');
    const upCurrKbps = Number.parseFloat(extractXmlTagText(xml, 'NewUpstreamCurrRate') || '0');
    return {
        downCurrKbps: Number.isFinite(downCurrKbps) && downCurrKbps > 0 ? downCurrKbps : 0,
        upCurrKbps: Number.isFinite(upCurrKbps) && upCurrKbps > 0 ? upCurrKbps : 0,
    };
}

function resolveSingleDirectionMaxMbps(params: {
    monitorMaxMbps?: number;
    dslCurrKbps?: number;
    layer1MaxBits?: number;
}): number {
    const monitorMbps =
        typeof params.monitorMaxMbps === 'number' &&
        Number.isFinite(params.monitorMaxMbps) &&
        params.monitorMaxMbps > 0
            ? params.monitorMaxMbps
            : 0;
    const dslCurrMbps =
        typeof params.dslCurrKbps === 'number' &&
        Number.isFinite(params.dslCurrKbps) &&
        params.dslCurrKbps > 0
            ? params.dslCurrKbps / 1_000
            : 0;
    const layer1Mbps =
        typeof params.layer1MaxBits === 'number' &&
        Number.isFinite(params.layer1MaxBits) &&
        params.layer1MaxBits > 0
            ? params.layer1MaxBits / 1_000_000
            : 0;

    if (monitorMbps > 0 && dslCurrMbps > 0) {
        return Number(Math.min(monitorMbps, dslCurrMbps).toFixed(1));
    }
    if (monitorMbps > 0) {
        return Number(monitorMbps.toFixed(1));
    }
    if (dslCurrMbps > 0) {
        return Number(dslCurrMbps.toFixed(1));
    }
    if (layer1Mbps > 0) {
        return Number(layer1Mbps.toFixed(1));
    }
    return 0;
}

export function resolveFritzWanMaxRatesMbps(inputs: FritzWanMaxRateInputs): {
    downMaxMbps: number;
    upMaxMbps: number;
} {
    return {
        downMaxMbps: resolveSingleDirectionMaxMbps({
            monitorMaxMbps: inputs.monitorDownMaxMbps,
            dslCurrKbps: inputs.dslCurrDownKbps,
            layer1MaxBits: inputs.layer1DownMaxBits,
        }),
        upMaxMbps: resolveSingleDirectionMaxMbps({
            monitorMaxMbps: inputs.monitorUpMaxMbps,
            dslCurrKbps: inputs.dslCurrUpKbps,
            layer1MaxBits: inputs.layer1UpMaxBits,
        }),
    };
}

export interface FritzWanConnectionCandidate {
    connectionStatus: string;
    uptimeSeconds: number;
    externalIpv4: string;
    externalIpv6: string;
}

export function normalizeFritzExternalIp(rawValue: string | null | undefined): string {
    const trimmed = (rawValue || '').trim();
    if (!trimmed || trimmed === '0.0.0.0' || trimmed === '::' || trimmed === '::1') {
        return '';
    }
    return net.isIP(trimmed) !== 0 ? trimmed : '';
}

export function parseFritzWanConnectionCandidate(
    statusXml: string,
    externalIpXml?: string | null,
    externalIpv6Xml?: string | null,
): FritzWanConnectionCandidate {
    const connectionStatus = (extractXmlTagText(statusXml, 'NewConnectionStatus') || '').trim();
    const rawUptime = Number.parseInt(extractXmlTagText(statusXml, 'NewUptime') || '0', 10);
    const uptimeSeconds = Number.isFinite(rawUptime) && rawUptime > 0 ? rawUptime : 0;
    const externalIpv4 = normalizeFritzExternalIp(
        externalIpXml ? extractXmlTagText(externalIpXml, 'NewExternalIPAddress') : null,
    );
    const externalIpv6 = normalizeFritzExternalIp(
        externalIpv6Xml ? extractXmlTagText(externalIpv6Xml, 'NewExternalIPv6Address') : null,
    );

    return {
        connectionStatus,
        uptimeSeconds,
        externalIpv4,
        externalIpv6,
    };
}

export function selectBestFritzWanConnection(
    candidates: ReadonlyArray<FritzWanConnectionCandidate>,
    physicalLinkStatus: string,
): {
    connectionStatus: string;
    externalIp: string;
    uptimeSeconds: number;
} {
    const fallbackStatus =
        physicalLinkStatus.trim().toLowerCase() === 'up' ? 'Connected' : 'Disconnected';
    const isConnectedStatus = (status: string) => status.trim().toLowerCase() === 'connected';
    const isConfiguredStatus = (status: string) => {
        const normalized = status.trim().toLowerCase();
        return Boolean(normalized) && normalized !== 'unconfigured';
    };

    const bestIpCandidate =
        candidates.find(
            (entry) => isConnectedStatus(entry.connectionStatus) && entry.externalIpv4,
        ) ||
        candidates.find((entry) => entry.externalIpv4) ||
        candidates.find(
            (entry) => isConnectedStatus(entry.connectionStatus) && entry.externalIpv6,
        ) ||
        candidates.find((entry) => entry.externalIpv6);

    const bestStatusCandidate =
        candidates.find(
            (entry) => isConnectedStatus(entry.connectionStatus) && entry.externalIpv4,
        ) ||
        candidates.find(
            (entry) => isConnectedStatus(entry.connectionStatus) && entry.externalIpv6,
        ) ||
        candidates.find((entry) => isConnectedStatus(entry.connectionStatus)) ||
        candidates.find((entry) => isConfiguredStatus(entry.connectionStatus)) ||
        candidates[0];

    return {
        connectionStatus: bestStatusCandidate?.connectionStatus || fallbackStatus,
        externalIp: bestIpCandidate?.externalIpv4 || bestIpCandidate?.externalIpv6 || '',
        uptimeSeconds: bestStatusCandidate?.uptimeSeconds || bestIpCandidate?.uptimeSeconds || 0,
    };
}

export async function fetchFritzWanLinkAndTraffic(
    target: FritzTarget,
    credentials: FritzCredentials,
): Promise<FritzWanStatus> {
    let linkPropertiesXml: string;
    try {
        linkPropertiesXml = await tr64SoapRequest({
            target,
            credentials,
            controlPath: '/upnp/control/wancommonifconfig1',
            serviceType: 'urn:dslforum-org:service:WANCommonInterfaceConfig:1',
            action: 'GetCommonLinkProperties',
        });
    } catch {
        linkPropertiesXml = await tr64SoapRequest({
            target,
            credentials,
            controlPath: '/igdupnp/control/WANCommonIFC1',
            serviceType: 'urn:schemas-upnp-org:service:WANCommonInterfaceConfig:1',
            action: 'GetCommonLinkProperties',
        });
    }

    const wanAccessType = extractXmlTagText(linkPropertiesXml, 'NewWANAccessType') || 'DSL';
    const physicalLinkStatus =
        extractXmlTagText(linkPropertiesXml, 'NewPhysicalLinkStatus') || 'Up';
    const downMaxBits = Number.parseFloat(
        extractXmlTagText(linkPropertiesXml, 'NewLayer1DownstreamMaxBitRate') || '0',
    );
    const upMaxBits = Number.parseFloat(
        extractXmlTagText(linkPropertiesXml, 'NewLayer1UpstreamMaxBitRate') || '0',
    );

    const isDslLink = wanAccessType.trim() === '' || wanAccessType.toLowerCase().includes('dsl');

    let downCurrentMbps = 0;
    let upCurrentMbps = 0;
    let monitorDownMaxMbps = 0;
    let monitorUpMaxMbps = 0;
    let dslCurrDownKbps = 0;
    let dslCurrUpKbps = 0;

    const [monitorResult, dslInfoResult] = await Promise.allSettled([
        tr64SoapRequest({
            target,
            credentials,
            controlPath: '/upnp/control/wancommonifconfig1',
            serviceType: 'urn:dslforum-org:service:WANCommonInterfaceConfig:1',
            action: 'X_AVM-DE_GetOnlineMonitor',
            argumentsMap: { NewSyncGroupIndex: 0 },
        }),
        isDslLink
            ? tr64SoapRequest({
                  target,
                  credentials,
                  controlPath: '/upnp/control/wandslifconfig1',
                  serviceType: 'urn:dslforum-org:service:WANDSLInterfaceConfig:1',
                  action: 'GetInfo',
              })
            : Promise.resolve(''),
    ]);

    if (monitorResult.status === 'fulfilled' && monitorResult.value) {
        downCurrentMbps = parseFirstMonitorSampleMbps(
            extractXmlTagText(monitorResult.value, 'Newds_current_bps'),
        );
        upCurrentMbps = parseFirstMonitorSampleMbps(
            extractXmlTagText(monitorResult.value, 'Newus_current_bps'),
        );
        monitorDownMaxMbps = parseFirstMonitorSampleMbps(
            extractXmlTagText(monitorResult.value, 'Newmax_ds'),
        );
        monitorUpMaxMbps = parseFirstMonitorSampleMbps(
            extractXmlTagText(monitorResult.value, 'Newmax_us'),
        );
    }

    if (dslInfoResult.status === 'fulfilled' && dslInfoResult.value) {
        const dslRates = parseFritzDslLinkRatesKbps(dslInfoResult.value);
        dslCurrDownKbps = dslRates.downCurrKbps;
        dslCurrUpKbps = dslRates.upCurrKbps;
    }

    let totalBytesReceived = 0;
    let totalBytesSent = 0;
    try {
        const [receivedXml, sentXml] = await Promise.all([
            tr64SoapRequest({
                target,
                credentials,
                controlPath: '/upnp/control/wancommonifconfig1',
                serviceType: 'urn:dslforum-org:service:WANCommonInterfaceConfig:1',
                action: 'GetTotalBytesReceived',
            }),
            tr64SoapRequest({
                target,
                credentials,
                controlPath: '/upnp/control/wancommonifconfig1',
                serviceType: 'urn:dslforum-org:service:WANCommonInterfaceConfig:1',
                action: 'GetTotalBytesSent',
            }),
        ]);
        totalBytesReceived =
            Number.parseInt(extractXmlTagText(receivedXml, 'NewTotalBytesReceived') || '0', 10) ||
            0;
        totalBytesSent =
            Number.parseInt(extractXmlTagText(sentXml, 'NewTotalBytesSent') || '0', 10) || 0;
    } catch {
        // Optional counters
    }

    const wanConnections: Array<{
        controlPath: string;
        serviceType: string;
        ipv6Action: string;
    }> = [
        {
            controlPath: '/upnp/control/wanipconnection1',
            serviceType: 'urn:dslforum-org:service:WANIPConnection:1',
            ipv6Action: 'X_AVM-DE_GetExternalIPv6Address',
        },
        {
            controlPath: '/upnp/control/wanpppconnection1',
            serviceType: 'urn:dslforum-org:service:WANPPPConnection:1',
            ipv6Action: 'X_AVM-DE_GetExternalIPv6Address',
        },
        {
            controlPath: '/igdupnp/control/WANIPConn1',
            serviceType: 'urn:schemas-upnp-org:service:WANIPConnection:1',
            ipv6Action: 'X_AVM_DE_GetExternalIPv6Address',
        },
    ];

    const candidateResults: FritzWanConnectionCandidate[] = [];

    for (const candidate of wanConnections) {
        let statusXml: string;
        try {
            statusXml = await tr64SoapRequest({
                target,
                credentials,
                controlPath: candidate.controlPath,
                serviceType: candidate.serviceType,
                action: 'GetStatusInfo',
            });
        } catch {
            continue;
        }

        const rawStatus = (extractXmlTagText(statusXml, 'NewConnectionStatus') || '').trim();
        const isUnconfigured = rawStatus.toLowerCase() === 'unconfigured';

        let externalIpXml: string | null = null;
        if (!isUnconfigured) {
            try {
                externalIpXml = await tr64SoapRequest({
                    target,
                    credentials,
                    controlPath: candidate.controlPath,
                    serviceType: candidate.serviceType,
                    action: 'GetExternalIPAddress',
                });
            } catch {
                // Optional on IPv6-only / DS-Lite connections
            }
        }

        const preliminary = parseFritzWanConnectionCandidate(statusXml, externalIpXml);
        let externalIpv6Xml: string | null = null;
        if (!isUnconfigured && !preliminary.externalIpv4) {
            try {
                externalIpv6Xml = await tr64SoapRequest({
                    target,
                    credentials,
                    controlPath: candidate.controlPath,
                    serviceType: candidate.serviceType,
                    action: candidate.ipv6Action,
                });
            } catch {
                // Optional IPv6 extension
            }
        }

        const parsedCandidate = externalIpv6Xml
            ? parseFritzWanConnectionCandidate(statusXml, externalIpXml, externalIpv6Xml)
            : preliminary;
        candidateResults.push(parsedCandidate);

        if (
            parsedCandidate.connectionStatus.toLowerCase() === 'connected' &&
            parsedCandidate.externalIpv4
        ) {
            break;
        }
    }

    const { connectionStatus, externalIp, uptimeSeconds } = selectBestFritzWanConnection(
        candidateResults,
        physicalLinkStatus,
    );

    const { downMaxMbps, upMaxMbps } = resolveFritzWanMaxRatesMbps({
        layer1DownMaxBits: downMaxBits,
        layer1UpMaxBits: upMaxBits,
        monitorDownMaxMbps,
        monitorUpMaxMbps,
        dslCurrDownKbps,
        dslCurrUpKbps,
    });

    return {
        online:
            physicalLinkStatus.toLowerCase() === 'up' &&
            connectionStatus.toLowerCase() !== 'disconnected',
        wanAccessType,
        physicalLinkStatus,
        connectionStatus,
        externalIp,
        uptimeSeconds,
        downMaxMbps,
        upMaxMbps,
        downCurrentMbps,
        upCurrentMbps,
        totalBytesReceived,
        totalBytesSent,
    };
}

function mapHostInterfaceType(
    rawInterface: string | null,
    isGuest: boolean,
): FritzHostDevice['interfaceType'] {
    if (isGuest) {
        return 'Guest';
    }
    const normalized = (rawInterface || '').trim().toLowerCase();
    if (normalized === 'ethernet' || normalized === 'lan') {
        return 'LAN';
    }
    if (normalized === '802.11' || normalized === 'wlan' || normalized === 'wifi') {
        return 'WLAN';
    }
    return 'Other';
}

export async function fetchFritzHosts(
    target: FritzTarget,
    credentials: FritzCredentials,
): Promise<FritzHostDevice[]> {
    try {
        const listPathXml = await tr64SoapRequest({
            target,
            credentials,
            controlPath: '/upnp/control/hosts',
            serviceType: 'urn:dslforum-org:service:Hosts:1',
            action: 'X_AVM-DE_GetHostListPath',
        });
        const hostListPath = extractXmlTagText(listPathXml, 'NewX_AVM-DE_HostListPath');
        if (hostListPath) {
            const hostsXml = await fetchAuthorizedTr64Path(target, credentials, hostListPath);
            const itemBlocks = extractXmlTagBlocks(hostsXml, 'Item');
            return itemBlocks.map((block, index) => {
                const name =
                    extractXmlTagText(block, 'HostName') ||
                    extractXmlTagText(block, 'IPAddress') ||
                    `Gerät ${index + 1}`;
                const ipAddress = extractXmlTagText(block, 'IPAddress') || '';
                const macAddress = extractXmlTagText(block, 'MACAddress') || '';
                const active = extractXmlTagText(block, 'Active') === '1';
                const guest = extractXmlTagText(block, 'X_AVM-DE_Guest') === '1';
                const speedMbps =
                    Number.parseInt(extractXmlTagText(block, 'X_AVM-DE_Speed') || '0', 10) || 0;
                const interfaceType = mapHostInterfaceType(
                    extractXmlTagText(block, 'InterfaceType'),
                    guest,
                );
                const modelName = extractXmlTagText(block, 'X_AVM-DE_Model') || '';
                return {
                    identifier: macAddress || ipAddress || `host-${index}`,
                    name,
                    ipAddress,
                    macAddress,
                    active,
                    interfaceType,
                    speedMbps,
                    guest,
                    modelName,
                    wakeOnLanSupported: Boolean(macAddress && interfaceType === 'LAN'),
                };
            });
        }
    } catch {
        // Fall back to generic TR-064 host enumeration below
    }

    const countXml = await tr64SoapRequest({
        target,
        credentials,
        controlPath: '/upnp/control/hosts',
        serviceType: 'urn:dslforum-org:service:Hosts:1',
        action: 'GetHostNumberOfEntries',
    });
    const totalCount = Math.min(
        64,
        Math.max(
            0,
            Number.parseInt(extractXmlTagText(countXml, 'NewHostNumberOfEntries') || '0', 10) || 0,
        ),
    );
    const hosts: FritzHostDevice[] = [];

    for (let index = 0; index < totalCount; index += 1) {
        const entryXml = await tr64SoapRequest({
            target,
            credentials,
            controlPath: '/upnp/control/hosts',
            serviceType: 'urn:dslforum-org:service:Hosts:1',
            action: 'GetGenericHostEntry',
            argumentsMap: { NewIndex: index },
        });
        const ipAddress = extractXmlTagText(entryXml, 'NewIPAddress') || '';
        const macAddress = extractXmlTagText(entryXml, 'NewMACAddress') || '';
        const interfaceType = mapHostInterfaceType(
            extractXmlTagText(entryXml, 'NewInterfaceType'),
            false,
        );
        hosts.push({
            identifier: macAddress || ipAddress || `host-${index}`,
            name: extractXmlTagText(entryXml, 'NewHostName') || ipAddress || `Gerät ${index + 1}`,
            ipAddress,
            macAddress,
            active: extractXmlTagText(entryXml, 'NewActive') === '1',
            interfaceType,
            speedMbps: 0,
            guest: false,
            modelName: '',
            wakeOnLanSupported: Boolean(macAddress && interfaceType === 'LAN'),
        });
    }

    return hosts;
}

export function validateMacAddress(rawMac: string): string {
    const clean = rawMac.trim().toUpperCase();
    if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(clean)) {
        throw new HttpApiError(400, 'Ungültige MAC-Adresse für Wake-on-LAN.');
    }
    return clean;
}

export async function wakeFritzHost(
    target: FritzTarget,
    credentials: FritzCredentials,
    rawMacAddress: string,
): Promise<void> {
    const macAddress = validateMacAddress(rawMacAddress);
    await tr64SoapRequest({
        target,
        credentials,
        controlPath: '/upnp/control/hosts',
        serviceType: 'urn:dslforum-org:service:Hosts:1',
        action: 'X_AVM-DE_WakeOnLANByMACAddress',
        argumentsMap: {
            NewMACAddress: macAddress,
        },
    });
}

function parseFritzCallDateToIso(rawDate: string): string {
    const match = /^(\d{2})\.(\d{2})\.(\d{2})\s+(\d{2}):(\d{2})$/.exec(rawDate.trim());
    if (!match) {
        return '';
    }
    const day = Number.parseInt(match[1], 10);
    const month = Number.parseInt(match[2], 10) - 1;
    const year = 2000 + Number.parseInt(match[3], 10);
    const hours = Number.parseInt(match[4], 10);
    const minutes = Number.parseInt(match[5], 10);
    const parsed = new Date(year, month, day, hours, minutes);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

function parseCallDurationSeconds(rawDuration: string): number {
    const trimmed = rawDuration.trim();
    const parts = trimmed.split(':').map((segment) => Number.parseInt(segment, 10));
    if (parts.length === 2 && parts.every((value) => Number.isFinite(value))) {
        return parts[0] * 3600 + parts[1] * 60;
    }
    if (parts.length === 3 && parts.every((value) => Number.isFinite(value))) {
        return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    const numeric = Number.parseInt(trimmed, 10);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
}

function mapCallDirection(rawType: string | null): FritzCallDirection {
    switch (rawType?.trim()) {
        case '2':
            return 'missed';
        case '3':
            return 'outgoing';
        case '10':
            return 'rejected';
        default:
            return 'incoming';
    }
}

export async function fetchFritzCallList(
    target: FritzTarget,
    credentials: FritzCredentials,
    maxCalls = 30,
): Promise<FritzCallEntry[]> {
    const callListSoap = await tr64SoapRequest({
        target,
        credentials,
        controlPath: '/upnp/control/x_contact',
        serviceType: 'urn:dslforum-org:service:X_AVM-DE_OnTel:1',
        action: 'GetCallList',
    });

    const callListUrl = extractXmlTagText(callListSoap, 'NewCallListURL');
    if (!callListUrl) {
        return [];
    }

    const separator = callListUrl.includes('?') ? '&' : '?';
    const boundedUrl = `${callListUrl}${separator}max=${Math.max(1, Math.min(100, maxCalls))}`;
    const callListXml = await fetchAuthorizedTr64Path(target, credentials, boundedUrl);
    const callBlocks = extractXmlTagBlocks(callListXml, 'Call');

    return callBlocks.slice(0, maxCalls).map((block, index) => {
        const direction = mapCallDirection(extractXmlTagText(block, 'Type'));
        const callerNumber = extractXmlTagText(block, 'Caller') || '';
        const calledNumber = extractXmlTagText(block, 'Called') || '';
        const name = extractXmlTagText(block, 'Name') || '';
        const rawDate = extractXmlTagText(block, 'Date') || '';
        const durationSeconds = parseCallDurationSeconds(
            extractXmlTagText(block, 'Duration') || '0:00',
        );
        const portName =
            extractXmlTagText(block, 'Device') || extractXmlTagText(block, 'Port') || '';
        const identifier = extractXmlTagText(block, 'Id') || `call-${index}`;

        const displayNumber =
            direction === 'outgoing' ? calledNumber || callerNumber : callerNumber;
        return {
            identifier,
            direction,
            callerName: name || displayNumber || 'Unbekannt',
            callerNumber: displayNumber || 'Unbekannt',
            calledNumber,
            timestampLabel: rawDate,
            timestampIso: parseFritzCallDateToIso(rawDate),
            durationSeconds,
            portName,
        };
    });
}

async function discoverWlanServiceIndices(target: FritzTarget): Promise<number[]> {
    try {
        const response = await fetchFritzText(
            target,
            `${target.tr64BaseUrl}/tr64desc.xml`,
            { method: 'GET', headers: { Accept: 'text/xml, application/xml' } },
            4500,
        );
        if (response.status >= 200 && response.status < 300) {
            const matches = Array.from(
                response.body.matchAll(/urn:dslforum-org:service:WLANConfiguration:(\d+)/gi),
            ).map((match) => Number.parseInt(match[1], 10));
            const uniqueIndices = Array.from(
                new Set(matches.filter((value) => value >= 1 && value <= 6)),
            );
            if (uniqueIndices.length > 0) {
                return uniqueIndices.sort((left, right) => right - left);
            }
        }
    } catch {
        // Fall back to standard probe order
    }
    return [4, 3, 2];
}

export async function resolveGuestWlanServiceIndex(
    target: FritzTarget,
    credentials: FritzCredentials,
    configuredSsid: string,
): Promise<number> {
    const cacheKey = `${target.hostLabel}:${configuredSsid.trim().toLowerCase()}`;
    const cachedIndex = guestWlanIndexCache.get(cacheKey);
    if (cachedIndex) {
        return cachedIndex;
    }

    const candidateIndices = await discoverWlanServiceIndices(target);
    const normalizedConfiguredSsid = configuredSsid.trim().toLowerCase();

    let fallbackHighestIndex: number | null = null;
    for (const serviceIndex of candidateIndices) {
        try {
            const infoXml = await tr64SoapRequest({
                target,
                credentials,
                controlPath: `/upnp/control/wlanconfig${serviceIndex}`,
                serviceType: `urn:dslforum-org:service:WLANConfiguration:${serviceIndex}`,
                action: 'GetInfo',
            });
            const ssid = (extractXmlTagText(infoXml, 'NewSSID') || '').trim();
            if (fallbackHighestIndex === null) {
                fallbackHighestIndex = serviceIndex;
            }
            if (normalizedConfiguredSsid && ssid.toLowerCase() === normalizedConfiguredSsid) {
                guestWlanIndexCache.set(cacheKey, serviceIndex);
                return serviceIndex;
            }
        } catch {
            // Try next candidate index
        }
    }

    const resolvedIndex = fallbackHighestIndex ?? 3;
    guestWlanIndexCache.set(cacheKey, resolvedIndex);
    return resolvedIndex;
}

export async function fetchFritzGuestWlanInfo(
    target: FritzTarget,
    credentials: FritzCredentials,
    configuredSsid: string,
): Promise<FritzGuestWlanInfo> {
    const serviceIndex = await resolveGuestWlanServiceIndex(target, credentials, configuredSsid);
    const controlPath = `/upnp/control/wlanconfig${serviceIndex}`;
    const serviceType = `urn:dslforum-org:service:WLANConfiguration:${serviceIndex}`;

    const infoXml = await tr64SoapRequest({
        target,
        credentials,
        controlPath,
        serviceType,
        action: 'GetInfo',
    });

    const enabled = extractXmlTagText(infoXml, 'NewEnable') === '1';
    const ssid = extractXmlTagText(infoXml, 'NewSSID') || configuredSsid || 'FRITZ!Box Gast';
    const beaconType = (extractXmlTagText(infoXml, 'NewBeaconType') || '').toLowerCase();

    let passphrase = '';
    try {
        const securityXml = await tr64SoapRequest({
            target,
            credentials,
            controlPath,
            serviceType,
            action: 'GetSecurityKeys',
        });
        passphrase =
            extractXmlTagText(securityXml, 'NewKeyPassphrase') ||
            extractXmlTagText(securityXml, 'NewPreSharedKey') ||
            '';
    } catch {
        // Optional if user role does not allow reading Wi-Fi keys
    }

    let remainingMinutes: number | null = null;
    try {
        const extensionXml = await tr64SoapRequest({
            target,
            credentials,
            controlPath,
            serviceType,
            action: 'X_AVM-DE_GetWLANExtInfo',
        });
        const rawTimeRemain = extractXmlTagText(extensionXml, 'NewX_AVM-DE_TimeRemain');
        const secondsRemaining = rawTimeRemain ? Number.parseInt(rawTimeRemain, 10) : 0;
        if (Number.isFinite(secondsRemaining) && secondsRemaining > 0) {
            remainingMinutes = Math.ceil(secondsRemaining / 60);
        }
    } catch {
        // Optional extension
    }

    const encryption: FritzGuestWlanInfo['encryption'] =
        beaconType === 'none' ? 'nopass' : passphrase ? 'WPA2' : 'WPA';

    return {
        serviceIndex,
        enabled,
        ssid,
        passphrase,
        encryption,
        remainingMinutes,
    };
}

export async function setFritzGuestWlanEnabled(
    target: FritzTarget,
    credentials: FritzCredentials,
    configuredSsid: string,
    enabled: boolean,
): Promise<FritzGuestWlanInfo> {
    const serviceIndex = await resolveGuestWlanServiceIndex(target, credentials, configuredSsid);
    const controlPath = `/upnp/control/wlanconfig${serviceIndex}`;
    const serviceType = `urn:dslforum-org:service:WLANConfiguration:${serviceIndex}`;

    await tr64SoapRequest({
        target,
        credentials,
        controlPath,
        serviceType,
        action: 'SetEnable',
        argumentsMap: {
            NewEnable: enabled ? 1 : 0,
        },
    });

    return fetchFritzGuestWlanInfo(target, credentials, configuredSsid);
}

function solvePbkdf2Challenge(challenge: string, password: string): string {
    const segments = challenge.split('$');
    if (segments.length !== 5 || segments[0] !== '2') {
        throw new HttpApiError(502, 'Unbekanntes FRITZ!Box PBKDF2-Challenge-Format.');
    }

    const firstIterations = Number.parseInt(segments[1], 10);
    const firstSalt = Buffer.from(segments[2], 'hex');
    const secondIterations = Number.parseInt(segments[3], 10);
    const secondSaltHex = segments[4];
    const secondSalt = Buffer.from(secondSaltHex, 'hex');

    if (
        !Number.isFinite(firstIterations) ||
        !Number.isFinite(secondIterations) ||
        firstIterations < 1 ||
        secondIterations < 1
    ) {
        throw new HttpApiError(502, 'Ungültige PBKDF2-Parameter von FRITZ!Box erhalten.');
    }

    const firstDigest = crypto.pbkdf2Sync(
        Buffer.from(password, 'utf8'),
        firstSalt,
        firstIterations,
        32,
        'sha256',
    );
    const secondDigest = crypto.pbkdf2Sync(firstDigest, secondSalt, secondIterations, 32, 'sha256');

    return `${secondSaltHex}$${secondDigest.toString('hex')}`;
}

function solveLegacyMd5Challenge(challenge: string, password: string): string {
    const input = Buffer.from(`${challenge}-${password}`, 'utf16le');
    const md5Hex = crypto.createHash('md5').update(input).digest('hex');
    return `${challenge}-${md5Hex}`;
}

export async function authenticateFritzAhaSession(
    target: FritzTarget,
    credentials: FritzCredentials,
    forceRefresh = false,
): Promise<string> {
    const cacheKey = `${target.ahaBaseUrl}:${credentials.username}`;
    const cached = ahaSessionCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAtMs > Date.now()) {
        return cached.sid;
    }

    const challengeResponse = await fetchFritzText(
        target,
        `${target.ahaBaseUrl}/login_sid.lua?version=2`,
        {
            method: 'GET',
            headers: { Accept: 'application/xml, text/xml' },
        },
        5500,
    );

    if (challengeResponse.status < 200 || challengeResponse.status >= 300) {
        throw new HttpApiError(
            502,
            `FRITZ!Box Login-Endpunkt antwortete mit HTTP ${challengeResponse.status}.`,
        );
    }

    const initialSid = extractXmlTagText(challengeResponse.body, 'SID') || '0000000000000000';
    if (initialSid !== '0000000000000000' && /^[0-9a-fA-F]{16}$/.test(initialSid)) {
        ahaSessionCache.set(cacheKey, {
            sid: initialSid,
            expiresAtMs: Date.now() + AHA_SESSION_TTL_MS,
        });
        return initialSid;
    }

    const challenge = extractXmlTagText(challengeResponse.body, 'Challenge') || '';
    const blockTime = Number.parseInt(
        extractXmlTagText(challengeResponse.body, 'BlockTime') || '0',
        10,
    );
    if (blockTime > 0) {
        throw new HttpApiError(
            429,
            `FRITZ!Box Login ist wegen Fehlversuchen noch ${blockTime} Sekunden gesperrt.`,
        );
    }
    if (!challenge) {
        throw new HttpApiError(502, 'FRITZ!Box lieferte keine Login-Challenge.');
    }

    const responseToken = challenge.startsWith('2$')
        ? solvePbkdf2Challenge(challenge, credentials.password)
        : solveLegacyMd5Challenge(challenge, credentials.password);

    const formBody = new URLSearchParams({
        username: credentials.username.trim(),
        response: responseToken,
    });

    const loginResponse = await fetchFritzText(
        target,
        `${target.ahaBaseUrl}/login_sid.lua?version=2`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                Accept: 'application/xml, text/xml',
            },
            body: formBody.toString(),
        },
        6000,
    );

    const sid = extractXmlTagText(loginResponse.body, 'SID') || '0000000000000000';
    const nextBlockTime = Number.parseInt(
        extractXmlTagText(loginResponse.body, 'BlockTime') || '0',
        10,
    );

    if (sid === '0000000000000000' || !/^[0-9a-fA-F]{16}$/.test(sid)) {
        if (nextBlockTime > 0) {
            throw new HttpApiError(
                401,
                `FRITZ!Box Zugangsdaten ungültig (Sperrzeit ${nextBlockTime}s).`,
            );
        }
        throw new HttpApiError(
            401,
            'FRITZ!Box Session-Login fehlgeschlagen. Benutzername und Passwort prüfen.',
        );
    }

    ahaSessionCache.set(cacheKey, {
        sid,
        expiresAtMs: Date.now() + AHA_SESSION_TTL_MS,
    });
    return sid;
}

async function executeAhaCommand(
    target: FritzTarget,
    credentials: FritzCredentials,
    queryParameters: Record<string, string>,
): Promise<string> {
    let sid = await authenticateFritzSessionWithRetry(target, credentials, false);
    const buildUrl = (sessionId: string) => {
        const searchParameters = new URLSearchParams({
            ...queryParameters,
            sid: sessionId,
        });
        return `${target.ahaBaseUrl}/webservices/homeautoswitch.lua?${searchParameters.toString()}`;
    };

    let response = await fetchFritzText(
        target,
        buildUrl(sid),
        { method: 'GET', headers: { Accept: 'application/xml, text/plain' } },
        6000,
    );

    if (response.status === 403 || response.status === 401) {
        sid = await authenticateFritzSessionWithRetry(target, credentials, true);
        response = await fetchFritzText(
            target,
            buildUrl(sid),
            { method: 'GET', headers: { Accept: 'application/xml, text/plain' } },
            6000,
        );
    }

    if (response.status === 403) {
        throw new HttpApiError(403, 'FRITZ!Box Benutzer hat keine Smart-Home-Berechtigung.');
    }
    if (response.status < 200 || response.status >= 300) {
        throw new HttpApiError(
            502,
            `FRITZ!Box Smart-Home API antwortete mit HTTP ${response.status}.`,
        );
    }

    return response.body;
}

async function authenticateFritzSessionWithRetry(
    target: FritzTarget,
    credentials: FritzCredentials,
    forceRefresh: boolean,
): Promise<string> {
    return authenticateFritzAhaSession(target, credentials, forceRefresh);
}

function parseHkrTemperature(rawValue: string | null): {
    celsius: number | null;
    mode: FritzSmartHomeDevice['thermostatMode'];
} {
    if (!rawValue) {
        return { celsius: null, mode: null };
    }
    const numeric = Number.parseInt(rawValue, 10);
    if (!Number.isFinite(numeric)) {
        return { celsius: null, mode: null };
    }
    if (numeric === 253) {
        return { celsius: null, mode: 'off' };
    }
    if (numeric === 254) {
        return { celsius: null, mode: 'boost' };
    }
    if (numeric >= 16 && numeric <= 56) {
        return {
            celsius: Number((numeric * 0.5).toFixed(1)),
            mode: 'temperature',
        };
    }
    return { celsius: null, mode: null };
}

export async function fetchFritzSmartHomeDevices(
    target: FritzTarget,
    credentials: FritzCredentials,
): Promise<FritzSmartHomeDevice[]> {
    const xml = await executeAhaCommand(target, credentials, {
        switchcmd: 'getdevicelistinfos',
    });

    const deviceBlocks = extractXmlTagBlocks(xml, 'device');
    const devices: FritzSmartHomeDevice[] = [];

    for (const block of deviceBlocks) {
        const ain = extractXmlAttribute(block, 'identifier') || '';
        if (!ain) {
            continue;
        }
        const functionBitmask =
            Number.parseInt(extractXmlAttribute(block, 'functionbitmask') || '0', 10) || 0;
        const productName = extractXmlAttribute(block, 'productname') || 'FRITZ!Smart Home';
        const name = extractXmlTagText(block, 'name') || ain;
        const present = extractXmlTagText(block, 'present') === '1';

        const switchBlock = extractXmlTagBlocks(block, 'switch')[0] || '';
        const powerBlock = extractXmlTagBlocks(block, 'powermeter')[0] || '';
        const temperatureBlock = extractXmlTagBlocks(block, 'temperature')[0] || '';
        const hkrBlock = extractXmlTagBlocks(block, 'hkr')[0] || '';

        const isThermostat = Boolean(hkrBlock) || (functionBitmask & 64) !== 0;
        const isSwitch = Boolean(switchBlock) || (functionBitmask & 512) !== 0;
        const isPowerMeter = Boolean(powerBlock) || (functionBitmask & 128) !== 0;
        const isTemperatureSensor = Boolean(temperatureBlock) || (functionBitmask & 256) !== 0;

        if (!isThermostat && !isSwitch && !isPowerMeter && !isTemperatureSensor) {
            continue;
        }

        const rawSwitchState = switchBlock ? extractXmlTagText(switchBlock, 'state') : null;
        const switchState = rawSwitchState === '1' ? true : rawSwitchState === '0' ? false : null;

        const rawPowerMw = powerBlock ? extractXmlTagText(powerBlock, 'power') : null;
        const powerWatts =
            rawPowerMw !== null && /^\d+$/.test(rawPowerMw)
                ? Number((Number.parseInt(rawPowerMw, 10) / 1000).toFixed(1))
                : null;

        const rawEnergyWh = powerBlock ? extractXmlTagText(powerBlock, 'energy') : null;
        const energyWh =
            rawEnergyWh !== null && /^\d+$/.test(rawEnergyWh)
                ? Number.parseInt(rawEnergyWh, 10)
                : null;

        const rawCelsiusTenths = temperatureBlock
            ? extractXmlTagText(temperatureBlock, 'celsius')
            : null;
        const rawHkrTist = hkrBlock ? extractXmlTagText(hkrBlock, 'tist') : null;
        let temperatureCelsius: number | null = null;
        if (rawCelsiusTenths !== null && /^-?\d+$/.test(rawCelsiusTenths)) {
            temperatureCelsius = Number((Number.parseInt(rawCelsiusTenths, 10) / 10).toFixed(1));
        } else if (rawHkrTist !== null && /^\d+$/.test(rawHkrTist)) {
            temperatureCelsius = Number((Number.parseInt(rawHkrTist, 10) * 0.5).toFixed(1));
        }

        const parsedTarget = parseHkrTemperature(
            hkrBlock ? extractXmlTagText(hkrBlock, 'tsoll') : null,
        );
        const windowOpen = hkrBlock
            ? extractXmlTagText(hkrBlock, 'windowopenactiv') === '1'
            : false;
        const batteryLow = extractXmlTagText(block, 'batterylow') === '1';
        const rawBattery = extractXmlTagText(block, 'battery');
        const batteryPercent =
            rawBattery !== null && /^\d+$/.test(rawBattery)
                ? Math.max(0, Math.min(100, Number.parseInt(rawBattery, 10)))
                : null;

        const category: FritzSmartHomeCategory = isThermostat
            ? 'thermostat'
            : isSwitch
              ? 'switch'
              : 'sensor';

        devices.push({
            ain,
            name,
            productName,
            present,
            category,
            isSwitch,
            isPowerMeter,
            isThermostat,
            isTemperatureSensor,
            switchState,
            powerWatts,
            energyWh,
            temperatureCelsius,
            targetCelsius: parsedTarget.celsius,
            thermostatMode: parsedTarget.mode,
            windowOpen,
            batteryLow,
            batteryPercent,
        });
    }

    return devices;
}

export function validateSmartHomeAin(rawAin: string): string {
    const clean = rawAin.trim();
    if (!clean || !/^[0-9A-Za-z_ :-]{4,48}$/.test(clean)) {
        throw new HttpApiError(400, 'Ungültige Smart-Home Geräte-AIN.');
    }
    return clean;
}

export async function setFritzSmartHomeSwitch(
    target: FritzTarget,
    credentials: FritzCredentials,
    rawAin: string,
    enabled: boolean,
): Promise<boolean> {
    const ain = validateSmartHomeAin(rawAin);
    const resultText = await executeAhaCommand(target, credentials, {
        ain,
        switchcmd: enabled ? 'setswitchon' : 'setswitchoff',
    });
    const trimmed = resultText.trim();
    if (trimmed === '1') {
        return true;
    }
    if (trimmed === '0') {
        return false;
    }
    return enabled;
}

export async function setFritzSmartHomeTemperature(
    target: FritzTarget,
    credentials: FritzCredentials,
    rawAin: string,
    options: { mode?: 'temperature' | 'off' | 'boost'; targetCelsius?: number },
): Promise<{ targetCelsius: number | null; thermostatMode: 'temperature' | 'off' | 'boost' }> {
    const ain = validateSmartHomeAin(rawAin);
    let parameterValue: string;
    let resolvedMode: 'temperature' | 'off' | 'boost' = 'temperature';
    let resolvedCelsius: number | null = null;

    if (options.mode === 'off') {
        parameterValue = '253';
        resolvedMode = 'off';
    } else if (options.mode === 'boost') {
        parameterValue = '254';
        resolvedMode = 'boost';
    } else {
        if (typeof options.targetCelsius !== 'number' || !Number.isFinite(options.targetCelsius)) {
            throw new HttpApiError(
                400,
                'Bitte eine gültige Zieltemperatur zwischen 8 und 28 °C angeben.',
            );
        }
        const clamped = Math.max(8, Math.min(28, Math.round(options.targetCelsius * 2) / 2));
        parameterValue = String(Math.round(clamped * 2));
        resolvedCelsius = clamped;
    }

    await executeAhaCommand(target, credentials, {
        ain,
        switchcmd: 'sethkrtsoll',
        param: parameterValue,
    });

    return {
        targetCelsius: resolvedCelsius,
        thermostatMode: resolvedMode,
    };
}
