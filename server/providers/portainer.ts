import { Agent, fetch as undiciFetch, type RequestInit as UndiciRequestInit } from 'undici';
import { assertSafeTargetUrl, safeOutboundFetch } from '../security.ts';
import { applyOutboundUserAgent, HttpApiError, isTimeoutError } from './http.ts';

export type PortainerAuthMode = 'apiKey' | 'credentials';
export type PortainerContainerAction = 'start' | 'stop' | 'restart';
export type PortainerStackAction = 'start' | 'stop';

export interface PortainerEndpointInfo {
    id: string;
    name: string;
    type: number;
    status: 'online' | 'offline';
    url: string;
    dockerVersion: string;
    os: string;
    architecture: string;
    totalCpu: number;
    totalMemoryBytes: number;
    runningContainers: number;
    stoppedContainers: number;
    pausedContainers: number;
    healthyContainers: number;
    unhealthyContainers: number;
    imageCount: number;
    volumeCount: number;
    stackCount: number;
    snapshotTime: number | null;
}

export interface PortainerContainerRecord {
    id: string;
    shortId: string;
    name: string;
    image: string;
    state: 'running' | 'exited' | 'paused' | 'restarting' | 'created' | 'dead';
    running: boolean;
    status: string;
    uptime: string;
    health: 'healthy' | 'unhealthy' | 'starting' | 'none';
    stack: string;
    ports: string[];
    created: number;
    cpu: string;
}

export interface PortainerStackRecord {
    id: string;
    name: string;
    type: 'compose' | 'swarm' | 'kubernetes';
    status: 'active' | 'inactive';
    endpointId: string;
    serviceCount: number;
    runningCount: number;
    stoppedCount: number;
}

export interface PortainerHostInfoRecord {
    endpointId: string;
    endpointName: string;
    status: 'online' | 'offline';
    hostname: string;
    dockerVersion: string;
    os: string;
    architecture: string;
    totalCpu: number;
    totalMemoryBytes: number;
    runningContainers: number;
    stoppedContainers: number;
    pausedContainers: number;
    healthyContainers: number;
    unhealthyContainers: number;
    imageCount: number;
    volumeCount: number;
    stackCount: number;
    updatedAt: number;
}

interface RawPortainerSnapshot {
    Time?: number;
    DockerVersion?: string;
    TotalCPU?: number;
    TotalMemory?: number;
    RunningContainerCount?: number;
    StoppedContainerCount?: number;
    HealthyContainerCount?: number;
    UnhealthyContainerCount?: number;
    VolumeCount?: number;
    ImageCount?: number;
    StackCount?: number;
    DockerSnapshotRaw?: {
        Info?: {
            Name?: string;
            OperatingSystem?: string;
            Architecture?: string;
            ServerVersion?: string;
            NCPU?: number;
            MemTotal?: number;
            ContainersRunning?: number;
            ContainersStopped?: number;
            ContainersPaused?: number;
            Images?: number;
        };
    };
}

interface RawPortainerEndpoint {
    Id?: number | string;
    Name?: string;
    Type?: number;
    URL?: string;
    Status?: number;
    Snapshots?: RawPortainerSnapshot[];
}

interface RawDockerPort {
    IP?: string;
    PrivatePort?: number;
    PublicPort?: number;
    Type?: string;
}

interface RawDockerContainer {
    Id?: string;
    Names?: string[];
    Image?: string;
    State?: string;
    Status?: string;
    Created?: number;
    Ports?: RawDockerPort[];
    Labels?: Record<string, string>;
}

interface RawPortainerStack {
    Id?: number | string;
    Name?: string;
    Type?: number;
    EndpointId?: number | string;
    Status?: number;
}

interface RawDockerInfo {
    Name?: string;
    NCPU?: number;
    MemTotal?: number;
    ServerVersion?: string;
    OperatingSystem?: string;
    Architecture?: string;
    ContainersRunning?: number;
    ContainersPaused?: number;
    ContainersStopped?: number;
    Images?: number;
}

const REQUEST_TIMEOUT_MS = 8500;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;

const insecureLanAgent = new Agent({
    connect: {
        rejectUnauthorized: false,
    },
});

export function sanitizePortainerEndpointId(rawId: string): string {
    const clean = rawId.trim();
    if (!clean || !/^[a-zA-Z0-9_-]{1,64}$/.test(clean)) {
        throw new HttpApiError(400, 'Ungültige Portainer Endpoint-ID.');
    }
    return clean;
}

export function sanitizeDockerContainerId(rawId: string): string {
    const clean = rawId.trim();
    if (!clean || clean.includes('..') || !/^[a-zA-Z0-9_.-]{1,128}$/.test(clean)) {
        throw new HttpApiError(400, 'Ungültige Container-ID.');
    }
    return clean;
}

export function sanitizePortainerStackId(rawId: string): string {
    const clean = rawId.trim();
    if (!clean || !/^[a-zA-Z0-9_-]{1,64}$/.test(clean)) {
        throw new HttpApiError(400, 'Ungültige Stack-ID.');
    }
    return clean;
}

export async function normalizePortainerBaseUrl(rawUrl: string): Promise<string> {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
        throw new HttpApiError(400, 'Bitte eine Portainer-URL angeben.');
    }

    const withScheme = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `${/:(9443|443)(\/|$)/.test(trimmed) ? 'https' : 'http'}://${trimmed}`;

    let parsed: URL;
    try {
        parsed = new URL(withScheme);
    } catch {
        throw new HttpApiError(400, 'Ungültige Portainer-URL.');
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new HttpApiError(400, 'Nur HTTP und HTTPS werden für Portainer unterstützt.');
    }

    if (parsed.username || parsed.password) {
        throw new HttpApiError(
            400,
            'Zugangsdaten dürfen nicht direkt in der Portainer-URL stehen.',
        );
    }

    let cleanPath = parsed.pathname.replace(/\/+$/, '');
    if (cleanPath.toLowerCase() === '/api') {
        cleanPath = '';
    }
    const candidate = `${parsed.protocol}//${parsed.host}${cleanPath}`;
    const safeUrl = await assertSafeTargetUrl(candidate, {
        allowPrivateLan: true,
        blockLoopback: true,
    });
    return safeUrl.toString().replace(/\/+$/, '');
}

function collectFetchErrorDetails(error: unknown): { codes: string[]; messages: string[] } {
    const codes: string[] = [];
    const messages: string[] = [];
    const visited = new Set<unknown>();
    const queue: Array<{ item: unknown; depth: number }> = [{ item: error, depth: 0 }];

    while (queue.length > 0) {
        const current = queue.shift();
        if (!current || current.depth > 4 || !current.item || visited.has(current.item)) {
            continue;
        }
        visited.add(current.item);

        if (typeof current.item === 'object') {
            const record = current.item as {
                code?: unknown;
                message?: unknown;
                cause?: unknown;
                errors?: unknown;
            };
            if (typeof record.code === 'string' && record.code.trim()) {
                codes.push(record.code.trim());
            }
            if (
                typeof record.message === 'string' &&
                record.message.trim() &&
                record.message.trim().toLowerCase() !== 'fetch failed'
            ) {
                messages.push(record.message.trim());
            }
            if (record.cause !== undefined) {
                queue.push({ item: record.cause, depth: current.depth + 1 });
            }
            if (Array.isArray(record.errors)) {
                for (const nested of record.errors.slice(0, 3)) {
                    queue.push({ item: nested, depth: current.depth + 1 });
                }
            }
        }
    }

    return {
        codes: [...new Set(codes)],
        messages: [...new Set(messages)],
    };
}

export function formatPortainerFetchError(
    error: unknown,
    targetUrl: string,
    allowSelfSigned?: boolean,
): string {
    let hostLabel = targetUrl;
    let hostname = targetUrl;
    try {
        const parsed = new URL(targetUrl);
        hostLabel = parsed.host || targetUrl;
        hostname = parsed.hostname || targetUrl;
    } catch {
        // Keep raw targetUrl
    }

    const { codes, messages } = collectFetchErrorDetails(error);
    const combinedText = `${codes.join(' ')} ${messages.join(' ')}`.toLowerCase();

    const isTlsCertError =
        codes.some((code) =>
            [
                'DEPTH_ZERO_SELF_SIGNED_CERT',
                'SELF_SIGNED_CERT_IN_CHAIN',
                'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
                'ERR_TLS_CERT_ALTNAME_INVALID',
                'CERT_HAS_EXPIRED',
                'ERR_TLS_SELF_SIGNED_CERT',
            ].includes(code),
        ) ||
        /self[- ]signed|unable to verify.*certificate|certificate has expired|altnames|hostname\/ip does not match/i.test(
            combinedText,
        );

    if (isTlsCertError) {
        const detail = codes[0] || messages[0] || 'TLS';
        if (!allowSelfSigned) {
            return `Portainer-TLS-Zertifikat nicht vertrauenswürdig (${detail}) — aktiviere „Selbstsigniertes TLS-Zertifikat erlauben“.`;
        }
        return `Portainer-TLS-Zertifikat von ${hostLabel} abgelehnt (${detail}).`;
    }

    const isWrongSslVersion =
        codes.some((code) =>
            ['ERR_SSL_WRONG_VERSION_NUMBER', 'ERR_SSL_PACKET_LENGTH_TOO_LONG', 'EPROTO'].includes(
                code,
            ),
        ) || /wrong version number|packet length too long|ssl routines/i.test(combinedText);

    if (isWrongSslVersion) {
        const detail = codes[0] || 'ERR_SSL_WRONG_VERSION_NUMBER';
        return `TLS-Handshake zu ${hostLabel} fehlgeschlagen (${detail}) — läuft Portainer dort per http:// statt https:// (z. B. Port 9000)?`;
    }

    if (codes.includes('ECONNREFUSED')) {
        return `Portainer-Verbindung zu ${hostLabel} abgelehnt (ECONNREFUSED — Host, Port und Erreichbarkeit aus dem Container/Server prüfen).`;
    }

    if (codes.includes('ENOTFOUND') || codes.includes('EAI_AGAIN')) {
        return `Portainer-Host „${hostname}“ konnte nicht aufgelöst werden (${codes[0]}).`;
    }

    if (codes.includes('EHOSTUNREACH') || codes.includes('ENETUNREACH')) {
        return `Portainer-Host ${hostLabel} vom Server nicht erreichbar (${codes[0]}).`;
    }

    if (codes.includes('ETIMEDOUT') || codes.includes('UND_ERR_CONNECT_TIMEOUT')) {
        return `Zeitüberschreitung beim Verbindungsaufbau zu ${hostLabel} (${codes[0]}).`;
    }

    if (
        codes.includes('ECONNRESET') ||
        codes.includes('UND_ERR_SOCKET') ||
        codes.includes('EPIPE')
    ) {
        const detail = codes[0] || messages[0] || 'Socket';
        return `Portainer-Verbindung zu ${hostLabel} unerwartet getrennt (${detail}) — bei Port 9443 https:// und ggf. selbstsigniertes Zertifikat aktivieren.`;
    }

    const fallbackDetails = [...codes, ...messages].filter(Boolean);
    if (fallbackDetails.length > 0) {
        return `Portainer nicht erreichbar: ${fallbackDetails.slice(0, 2).join(' — ')}`;
    }
    if (error instanceof Error && error.message) {
        return `Portainer nicht erreichbar: ${error.message}`;
    }
    return 'Verbindung zu Portainer fehlgeschlagen.';
}

async function portainerFetch(
    targetUrl: string,
    options: {
        method?: string;
        headers?: Record<string, string>;
        body?: string;
        allowSelfSigned?: boolean;
        timeoutMs?: number;
    },
): Promise<{ status: number; buffer: Buffer; contentType: string }> {
    try {
        await assertSafeTargetUrl(targetUrl, {
            allowPrivateLan: true,
            blockLoopback: true,
        });
    } catch (error) {
        throw new HttpApiError(
            400,
            error instanceof Error ? error.message : 'Ungültige Portainer-Zieladresse.',
        );
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const init: Omit<UndiciRequestInit, 'dispatcher' | 'redirect'> = {
            method: options.method || 'GET',
            headers: applyOutboundUserAgent(options.headers),
            body: options.body,
            signal: controller.signal,
        };

        const response = options.allowSelfSigned
            ? await undiciFetch(targetUrl, {
                  ...init,
                  redirect: 'manual',
                  dispatcher: insecureLanAgent,
              })
            : await safeOutboundFetch(targetUrl, init, {
                  publicOnly: false,
                  allowPrivateLan: true,
                  blockLoopback: true,
              });

        if (response.status >= 300 && response.status < 400) {
            throw new HttpApiError(
                502,
                `Unerwartete Weiterleitung von Portainer (HTTP ${response.status}) — bitte http:// bzw. https:// in der URL prüfen.`,
            );
        }

        const contentLengthRaw = response.headers.get('content-length');
        if (contentLengthRaw) {
            const declaredLength = Number.parseInt(contentLengthRaw, 10);
            if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
                throw new HttpApiError(502, 'Portainer-Antwort überschreitet das Größenlimit.');
            }
        }

        const arrayBuffer = await response.arrayBuffer();
        if (arrayBuffer.byteLength > MAX_RESPONSE_BYTES) {
            throw new HttpApiError(502, 'Portainer-Antwort überschreitet das Größenlimit.');
        }

        return {
            status: response.status,
            buffer: Buffer.from(arrayBuffer),
            contentType: response.headers.get('content-type') || '',
        };
    } catch (error: unknown) {
        if (error instanceof HttpApiError) {
            throw error;
        }
        if (isTimeoutError(error)) {
            throw new HttpApiError(504, 'Portainer antwortet nicht rechtzeitig (Timeout).');
        }
        throw new HttpApiError(
            502,
            formatPortainerFetchError(error, targetUrl, options.allowSelfSigned),
        );
    } finally {
        clearTimeout(timer);
    }
}

function parsePortainerErrorMessage(buffer: Buffer, status: number): string {
    const text = buffer.toString('utf8').trim();
    if (text) {
        try {
            const parsed = JSON.parse(text) as {
                message?: unknown;
                details?: unknown;
                err?: unknown;
            };
            if (typeof parsed.message === 'string' && parsed.message.trim()) {
                return parsed.message.trim();
            }
            if (typeof parsed.details === 'string' && parsed.details.trim()) {
                return parsed.details.trim();
            }
            if (typeof parsed.err === 'string' && parsed.err.trim()) {
                return parsed.err.trim();
            }
        } catch {
            if (!text.startsWith('<')) {
                return text.slice(0, 180);
            }
        }
    }
    return `Portainer-API-Fehler (HTTP ${status})`;
}

async function portainerJsonRequest<T>(options: {
    baseUrl: string;
    path: string;
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
    allowSelfSigned?: boolean;
    allowNotModified?: boolean;
}): Promise<T | null> {
    const url = `${options.baseUrl}${options.path}`;
    const headers: Record<string, string> = {
        Accept: 'application/json',
        ...(options.headers || {}),
    };
    let serializedBody: string | undefined;
    if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        serializedBody = JSON.stringify(options.body);
    }

    const result = await portainerFetch(url, {
        method: options.method || 'GET',
        headers,
        body: serializedBody,
        allowSelfSigned: options.allowSelfSigned,
    });

    if (options.allowNotModified && result.status === 304) {
        return null;
    }
    if (result.status === 401 || result.status === 403) {
        throw new HttpApiError(
            result.status,
            result.status === 401
                ? 'Portainer-Authentifizierung fehlgeschlagen (401).'
                : 'Fehlende Berechtigung in Portainer (403).',
        );
    }
    if (result.status < 200 || result.status >= 300) {
        throw new HttpApiError(
            result.status >= 400 && result.status < 500 ? result.status : 502,
            parsePortainerErrorMessage(result.buffer, result.status),
        );
    }

    if (result.status === 204 || result.buffer.length === 0) {
        return null;
    }

    const text = result.buffer.toString('utf8').trim();
    if (!text) {
        return null;
    }
    try {
        return JSON.parse(text) as T;
    } catch {
        throw new HttpApiError(502, 'Portainer lieferte eine ungültige JSON-Antwort.');
    }
}

export async function authenticatePortainerJwt(parameters: {
    baseUrl: string;
    username: string;
    password: string;
    allowSelfSigned?: boolean;
}): Promise<string> {
    const cleanUser = parameters.username.trim();
    if (!cleanUser || !parameters.password) {
        throw new HttpApiError(400, 'Portainer-Benutzername und Passwort sind erforderlich.');
    }
    const response = await portainerJsonRequest<{ jwt?: unknown }>({
        baseUrl: parameters.baseUrl,
        path: '/api/auth',
        method: 'POST',
        body: {
            Username: cleanUser,
            Password: parameters.password,
        },
        allowSelfSigned: parameters.allowSelfSigned,
    });

    if (!response || typeof response.jwt !== 'string' || !response.jwt.trim()) {
        throw new HttpApiError(502, 'Portainer-Login lieferte kein gültiges JWT-Token.');
    }
    return response.jwt.trim();
}

export async function fetchPortainerEndpoints(parameters: {
    baseUrl: string;
    authHeaders: Record<string, string>;
    allowSelfSigned?: boolean;
}): Promise<PortainerEndpointInfo[]> {
    const rawList = await portainerJsonRequest<RawPortainerEndpoint[]>({
        baseUrl: parameters.baseUrl,
        path: '/api/endpoints',
        headers: parameters.authHeaders,
        allowSelfSigned: parameters.allowSelfSigned,
    });

    if (!Array.isArray(rawList)) {
        return [];
    }

    return rawList
        .filter((ep) => ep && (typeof ep.Id === 'number' || typeof ep.Id === 'string'))
        .map((ep) => {
            const snap =
                Array.isArray(ep.Snapshots) && ep.Snapshots.length > 0
                    ? ep.Snapshots[0]
                    : undefined;
            const rawInfo = snap?.DockerSnapshotRaw?.Info;
            return {
                id: String(ep.Id),
                name: (ep.Name || `Endpoint ${String(ep.Id)}`).trim(),
                type: typeof ep.Type === 'number' ? ep.Type : 1,
                status: ep.Status === 1 ? 'online' : 'offline',
                url: typeof ep.URL === 'string' ? ep.URL : '',
                dockerVersion: snap?.DockerVersion || rawInfo?.ServerVersion || '',
                os: rawInfo?.OperatingSystem || '',
                architecture: rawInfo?.Architecture || '',
                totalCpu: Number(snap?.TotalCPU ?? rawInfo?.NCPU ?? 0) || 0,
                totalMemoryBytes: Number(snap?.TotalMemory ?? rawInfo?.MemTotal ?? 0) || 0,
                runningContainers:
                    Number(snap?.RunningContainerCount ?? rawInfo?.ContainersRunning ?? 0) || 0,
                stoppedContainers:
                    Number(snap?.StoppedContainerCount ?? rawInfo?.ContainersStopped ?? 0) || 0,
                pausedContainers: Number(rawInfo?.ContainersPaused ?? 0) || 0,
                healthyContainers: Number(snap?.HealthyContainerCount ?? 0) || 0,
                unhealthyContainers: Number(snap?.UnhealthyContainerCount ?? 0) || 0,
                imageCount: Number(snap?.ImageCount ?? rawInfo?.Images ?? 0) || 0,
                volumeCount: Number(snap?.VolumeCount ?? 0) || 0,
                stackCount: Number(snap?.StackCount ?? 0) || 0,
                snapshotTime: typeof snap?.Time === 'number' ? snap.Time : null,
            };
        });
}

function normalizeContainerState(rawState?: string): PortainerContainerRecord['state'] {
    const lower = (rawState || '').trim().toLowerCase();
    if (lower === 'running') {
        return 'running';
    }
    if (lower === 'paused') {
        return 'paused';
    }
    if (lower === 'restarting') {
        return 'restarting';
    }
    if (lower === 'created') {
        return 'created';
    }
    if (lower === 'dead') {
        return 'dead';
    }
    return 'exited';
}

function extractHealthStatus(rawStatus?: string): PortainerContainerRecord['health'] {
    const lower = (rawStatus || '').toLowerCase();
    if (lower.includes('(unhealthy)')) {
        return 'unhealthy';
    }
    if (lower.includes('(healthy)')) {
        return 'healthy';
    }
    if (lower.includes('(health: starting)')) {
        return 'starting';
    }
    return 'none';
}

function extractConciseUptime(rawStatus?: string): string {
    const clean = (rawStatus || '')
        .replace(/\s*\([^)]*\)\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return clean || '—';
}

function formatContainerPorts(ports?: RawDockerPort[]): string[] {
    if (!Array.isArray(ports) || ports.length === 0) {
        return [];
    }
    const seen = new Set<string>();
    const formatted: string[] = [];

    for (const port of ports) {
        if (!port || typeof port.PrivatePort !== 'number') {
            continue;
        }
        const proto = (port.Type || 'tcp').toLowerCase();
        const label =
            typeof port.PublicPort === 'number' && port.PublicPort > 0
                ? port.PublicPort === port.PrivatePort
                    ? `${port.PublicPort}/${proto}`
                    : `${port.PublicPort}:${port.PrivatePort}/${proto}`
                : `${port.PrivatePort}/${proto}`;
        if (!seen.has(label)) {
            seen.add(label);
            formatted.push(label);
        }
    }
    return formatted.slice(0, 4);
}

export async function fetchPortainerContainers(parameters: {
    baseUrl: string;
    endpointId: string;
    authHeaders: Record<string, string>;
    allowSelfSigned?: boolean;
}): Promise<PortainerContainerRecord[]> {
    const safeEndpoint = sanitizePortainerEndpointId(parameters.endpointId);
    const rawList = await portainerJsonRequest<RawDockerContainer[]>({
        baseUrl: parameters.baseUrl,
        path: `/api/endpoints/${encodeURIComponent(safeEndpoint)}/docker/containers/json?all=1`,
        headers: parameters.authHeaders,
        allowSelfSigned: parameters.allowSelfSigned,
    });

    if (!Array.isArray(rawList)) {
        return [];
    }

    return rawList
        .filter((item) => item && typeof item.Id === 'string' && item.Id.trim().length > 0)
        .map((item) => {
            const rawName = Array.isArray(item.Names) && item.Names[0] ? item.Names[0] : item.Id!;
            const name = rawName.replace(/^\/+/, '').trim() || item.Id!.slice(0, 12);
            const state = normalizeContainerState(item.State);
            const status = (item.Status || '').trim() || state;
            const labels = item.Labels && typeof item.Labels === 'object' ? item.Labels : {};
            const stack =
                (typeof labels['com.docker.compose.project'] === 'string' &&
                    labels['com.docker.compose.project'].trim()) ||
                (typeof labels['com.docker.stack.namespace'] === 'string' &&
                    labels['com.docker.stack.namespace'].trim()) ||
                '';

            return {
                id: item.Id!,
                shortId: item.Id!.slice(0, 12),
                name,
                image: (item.Image || 'unknown').trim(),
                state,
                running: state === 'running',
                status,
                uptime: extractConciseUptime(status),
                health: extractHealthStatus(status),
                stack,
                ports: formatContainerPorts(item.Ports),
                created: typeof item.Created === 'number' ? item.Created : 0,
                cpu: '—',
            };
        })
        .sort((left, right) => {
            if (left.running !== right.running) {
                return left.running ? -1 : 1;
            }
            return left.name.localeCompare(right.name, 'en');
        });
}

export async function performPortainerContainerAction(parameters: {
    baseUrl: string;
    endpointId: string;
    containerId: string;
    action: PortainerContainerAction;
    authHeaders: Record<string, string>;
    allowSelfSigned?: boolean;
}): Promise<void> {
    const safeEndpoint = sanitizePortainerEndpointId(parameters.endpointId);
    const safeContainer = sanitizeDockerContainerId(parameters.containerId);
    const query = parameters.action === 'stop' || parameters.action === 'restart' ? '?t=10' : '';

    await portainerJsonRequest<unknown>({
        baseUrl: parameters.baseUrl,
        path: `/api/endpoints/${encodeURIComponent(safeEndpoint)}/docker/containers/${encodeURIComponent(safeContainer)}/${parameters.action}${query}`,
        method: 'POST',
        headers: parameters.authHeaders,
        allowSelfSigned: parameters.allowSelfSigned,
        allowNotModified: true,
    });
}

export function decodeDockerLogsBuffer(buffer: Buffer): string[] {
    if (buffer.length === 0) {
        return [];
    }

    // Check for Docker Engine multiplexed stream framing:
    // [streamType (0, 1, or 2), 0, 0, 0, uint32BE payloadLength]
    const looksMultiplexed =
        buffer.length >= 8 &&
        (buffer[0] === 0 || buffer[0] === 1 || buffer[0] === 2) &&
        buffer[1] === 0 &&
        buffer[2] === 0 &&
        buffer[3] === 0;

    let decodedText: string;
    if (looksMultiplexed) {
        const chunks: string[] = [];
        let offset = 0;
        let parsedCleanly = true;

        while (offset + 8 <= buffer.length) {
            const streamType = buffer[offset];
            if (
                (streamType !== 0 && streamType !== 1 && streamType !== 2) ||
                buffer[offset + 1] !== 0 ||
                buffer[offset + 2] !== 0 ||
                buffer[offset + 3] !== 0
            ) {
                parsedCleanly = false;
                break;
            }
            const frameLength = buffer.readUInt32BE(offset + 4);
            offset += 8;
            if (frameLength > buffer.length - offset) {
                chunks.push(buffer.subarray(offset).toString('utf8'));
                break;
            }
            chunks.push(buffer.subarray(offset, offset + frameLength).toString('utf8'));
            offset += frameLength;
        }

        decodedText = parsedCleanly ? chunks.join('') : buffer.toString('utf8');
    } else {
        decodedText = buffer.toString('utf8');
    }

    // Strip ANSI escape sequences and control characters (except newline/tab)
    // eslint-disable-next-line no-control-regex
    const sanitized = decodedText.replace(/\u001b\[[0-9;]*[a-zA-Z]/g, '');
    return sanitized
        .split(/\r?\n/)
        .map((line) => line.trimEnd())
        .filter((line) => line.length > 0)
        .slice(-120);
}

export async function fetchPortainerContainerLogs(parameters: {
    baseUrl: string;
    endpointId: string;
    containerId: string;
    tail?: number;
    authHeaders: Record<string, string>;
    allowSelfSigned?: boolean;
}): Promise<string[]> {
    const safeEndpoint = sanitizePortainerEndpointId(parameters.endpointId);
    const safeContainer = sanitizeDockerContainerId(parameters.containerId);
    const safeTail = Math.max(10, Math.min(200, Math.round(parameters.tail ?? 80)));

    const result = await portainerFetch(
        `${parameters.baseUrl}/api/endpoints/${encodeURIComponent(safeEndpoint)}/docker/containers/${encodeURIComponent(safeContainer)}/logs?stdout=1&stderr=1&timestamps=1&tail=${safeTail}`,
        {
            method: 'GET',
            headers: parameters.authHeaders,
            allowSelfSigned: parameters.allowSelfSigned,
        },
    );

    if (result.status === 401 || result.status === 403) {
        throw new HttpApiError(result.status, 'Keine Berechtigung für Container-Logs.');
    }
    if (result.status < 200 || result.status >= 300) {
        throw new HttpApiError(
            result.status >= 400 && result.status < 500 ? result.status : 502,
            parsePortainerErrorMessage(result.buffer, result.status),
        );
    }

    return decodeDockerLogsBuffer(result.buffer);
}

export async function fetchPortainerStacks(parameters: {
    baseUrl: string;
    endpointId: string;
    authHeaders: Record<string, string>;
    allowSelfSigned?: boolean;
}): Promise<PortainerStackRecord[]> {
    const safeEndpoint = sanitizePortainerEndpointId(parameters.endpointId);
    const rawStacks = await portainerJsonRequest<RawPortainerStack[]>({
        baseUrl: parameters.baseUrl,
        path: '/api/stacks',
        headers: parameters.authHeaders,
        allowSelfSigned: parameters.allowSelfSigned,
    });

    if (!Array.isArray(rawStacks)) {
        return [];
    }

    return rawStacks
        .filter((stack) => stack && (typeof stack.Id === 'number' || typeof stack.Id === 'string'))
        .filter((stack) => {
            if (!stack.EndpointId) {
                return true;
            }
            return String(stack.EndpointId) === safeEndpoint;
        })
        .map((stack) => {
            const type: PortainerStackRecord['type'] =
                stack.Type === 1 ? 'swarm' : stack.Type === 3 ? 'kubernetes' : 'compose';
            const status: PortainerStackRecord['status'] =
                stack.Status === 1 ? 'active' : 'inactive';
            return {
                id: String(stack.Id),
                name: (stack.Name || `Stack ${String(stack.Id)}`).trim(),
                type,
                status,
                endpointId: stack.EndpointId ? String(stack.EndpointId) : safeEndpoint,
                serviceCount: 0,
                runningCount: 0,
                stoppedCount: 0,
            };
        })
        .sort((left, right) => left.name.localeCompare(right.name, 'en'));
}

export async function performPortainerStackAction(parameters: {
    baseUrl: string;
    endpointId: string;
    stackId: string;
    action: PortainerStackAction;
    authHeaders: Record<string, string>;
    allowSelfSigned?: boolean;
}): Promise<void> {
    const safeEndpoint = sanitizePortainerEndpointId(parameters.endpointId);
    const safeStack = sanitizePortainerStackId(parameters.stackId);

    await portainerJsonRequest<unknown>({
        baseUrl: parameters.baseUrl,
        path: `/api/stacks/${encodeURIComponent(safeStack)}/${parameters.action}?endpointId=${encodeURIComponent(safeEndpoint)}`,
        method: 'POST',
        headers: parameters.authHeaders,
        allowSelfSigned: parameters.allowSelfSigned,
    });
}

export async function fetchPortainerDockerInfo(parameters: {
    baseUrl: string;
    endpointId: string;
    authHeaders: Record<string, string>;
    allowSelfSigned?: boolean;
}): Promise<RawDockerInfo | null> {
    const safeEndpoint = sanitizePortainerEndpointId(parameters.endpointId);
    return portainerJsonRequest<RawDockerInfo>({
        baseUrl: parameters.baseUrl,
        path: `/api/endpoints/${encodeURIComponent(safeEndpoint)}/docker/info`,
        headers: parameters.authHeaders,
        allowSelfSigned: parameters.allowSelfSigned,
    });
}
