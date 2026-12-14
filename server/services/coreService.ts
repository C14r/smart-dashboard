import crypto from 'node:crypto';
import fsPromises from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { serverCache, type CacheLoadResult } from '../cache.ts';
import { executeTargetHttpRequest, type AllowedHttpMethod } from '../providers/core.ts';
import { HttpApiError } from '../providers/http.ts';
import { doesHostMatchAllowedHosts, resolveSecretsForOutboundRequest } from '../secretStore.ts';
import { sanitizeCustomHeaders } from '../security.ts';

const REDACTED_SECRET_MARKER = '[REDACTED_SECRET]';

export type ThresholdMode = 'none' | 'above' | 'below';
export type ThresholdState = 'normal' | 'warn' | 'crit';

export interface CustomApiResultPayload {
    renderedValue: string;
    secondaryRendered?: string;
    numericValue: number | null;
    thresholdState: ThresholdState;
    statusCode: number;
    latencyMs: number;
    fetchedAt: number;
    host: string;
    availablePaths?: Array<{ path: string; preview: string }>;
}

export interface WebhookTriggerResultPayload {
    ok: boolean;
    status: number;
    statusText: string;
    latencyMs: number;
    responsePreview: string;
    triggeredAt: number;
    host: string;
}

export type BookmarkStatusState = 'ok' | 'warn' | 'down' | 'blocked';

export interface BookmarkStatusResultPayload {
    status: BookmarkStatusState;
    statusCode: number | null;
    latencyMs: number;
    checkedAt: number;
    host: string;
    detail?: string;
}

function parseJsonPathTokens(rawPath: string): Array<string | number> {
    let clean = rawPath.trim();
    if (clean.startsWith('$.')) {
        clean = clean.slice(2);
    } else if (clean.startsWith('$')) {
        clean = clean.slice(1);
    }
    if (!clean) {
        return [];
    }

    const tokens: Array<string | number> = [];
    const segmentRegex = /([^.[\]]+)|\[(\d+|"[^"]+"|'[^']+')\]/g;
    let match: RegExpExecArray | null;
    while ((match = segmentRegex.exec(clean)) !== null) {
        if (match[1] !== undefined) {
            tokens.push(match[1]);
        } else if (match[2] !== undefined) {
            const bracketValue = match[2];
            if (/^\d+$/.test(bracketValue)) {
                tokens.push(Number(bracketValue));
            } else {
                tokens.push(bracketValue.slice(1, -1));
            }
        }
    }
    return tokens;
}

export function extractJsonValueByPath(root: unknown, rawPath: string): unknown {
    const tokens = parseJsonPathTokens(rawPath);
    if (tokens.length === 0) {
        return root;
    }

    let current: unknown = root;
    for (const token of tokens) {
        if (current === null || current === undefined) {
            return undefined;
        }
        if (typeof token === 'number') {
            if (!Array.isArray(current) || token < 0 || token >= current.length) {
                return undefined;
            }
            current = current[token];
        } else {
            if (typeof current !== 'object' || Array.isArray(current)) {
                return undefined;
            }
            if (token === '__proto__' || token === 'constructor' || token === 'prototype') {
                return undefined;
            }
            current = (current as Record<string, unknown>)[token];
        }
    }
    return current;
}

function formatExtractedPrimitive(value: unknown): string {
    if (value === undefined || value === null) {
        return '—';
    }
    if (typeof value === 'string') {
        return value;
    }
    if (typeof value === 'number') {
        return Number.isInteger(value) ? String(value) : String(Math.round(value * 1000) / 1000);
    }
    if (typeof value === 'boolean') {
        return value ? 'true' : 'false';
    }
    if (Array.isArray(value)) {
        return `${value.length} Elemente`;
    }
    return JSON.stringify(value).slice(0, 120);
}

function toFiniteNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'string') {
        const normalized = value.trim().replace(',', '.');
        if (/^-?\d+(\.\d+)?$/.test(normalized)) {
            const parsed = Number(normalized);
            return Number.isFinite(parsed) ? parsed : null;
        }
    }
    return null;
}

export function resolveTemplateOrPath(
    template: string,
    json: unknown,
): { rendered: string; numericValue: number | null } {
    const cleanTemplate = template.trim();
    if (!cleanTemplate) {
        return {
            rendered: formatExtractedPrimitive(json),
            numericValue: toFiniteNumber(json),
        };
    }

    const placeholderRegex = /\{\{\s*([^}]+?)\s*\}\}/g;
    if (!placeholderRegex.test(cleanTemplate)) {
        const direct = extractJsonValueByPath(json, cleanTemplate);
        return {
            rendered: formatExtractedPrimitive(direct),
            numericValue: toFiniteNumber(direct),
        };
    }

    let firstNumeric: number | null = null;
    const rendered = cleanTemplate.replace(
        /\{\{\s*([^}]+?)\s*\}\}/g,
        (_full, expression: string) => {
            const value = extractJsonValueByPath(json, expression);
            if (firstNumeric === null) {
                firstNumeric = toFiniteNumber(value);
            }
            return formatExtractedPrimitive(value);
        },
    );

    return {
        rendered,
        numericValue: firstNumeric,
    };
}

function collectSampleJsonPaths(
    value: unknown,
    prefix = '',
    out: Array<{ path: string; preview: string }> = [],
    depth = 0,
): Array<{ path: string; preview: string }> {
    if (out.length >= 16 || depth > 4 || value === null || value === undefined) {
        return out;
    }

    if (typeof value !== 'object') {
        if (prefix) {
            out.push({
                path: prefix,
                preview: formatExtractedPrimitive(value).slice(0, 48),
            });
        }
        return out;
    }

    if (Array.isArray(value)) {
        for (let index = 0; index < Math.min(value.length, 3); index += 1) {
            collectSampleJsonPaths(value[index], `${prefix}[${index}]`, out, depth + 1);
            if (out.length >= 16) {
                break;
            }
        }
        return out;
    }

    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
            continue;
        }
        const nextPath = prefix ? `${prefix}.${key}` : key;
        collectSampleJsonPaths(child, nextPath, out, depth + 1);
        if (out.length >= 16) {
            break;
        }
    }

    return out;
}

function evaluateThreshold(
    numericValue: number | null,
    mode: ThresholdMode,
    warnThreshold?: number,
    critThreshold?: number,
): ThresholdState {
    if (numericValue === null || mode === 'none') {
        return 'normal';
    }

    const hasWarn = typeof warnThreshold === 'number' && Number.isFinite(warnThreshold);
    const hasCrit = typeof critThreshold === 'number' && Number.isFinite(critThreshold);

    if (mode === 'above') {
        if (hasCrit && numericValue >= critThreshold) {
            return 'crit';
        }
        if (hasWarn && numericValue >= warnThreshold) {
            return 'warn';
        }
        return 'normal';
    }

    if (hasCrit && numericValue <= critThreshold) {
        return 'crit';
    }
    if (hasWarn && numericValue <= warnThreshold) {
        return 'warn';
    }
    return 'normal';
}

function buildSecretNeedles(secretValues: readonly string[]): string[] {
    const needles = new Set<string>();
    for (const rawValue of secretValues) {
        if (!rawValue || rawValue.length < 3) {
            continue;
        }
        needles.add(rawValue);
        const urlEncoded = encodeURIComponent(rawValue);
        if (urlEncoded.length >= 3) {
            needles.add(urlEncoded);
        }
        const base64Encoded = Buffer.from(rawValue, 'utf8').toString('base64');
        if (base64Encoded.length >= 4) {
            needles.add(base64Encoded);
        }
    }
    return Array.from(needles).sort((left, right) => right.length - left.length);
}

function scrubSecretsFromText(text: string, needles: readonly string[]): string {
    if (!text || needles.length === 0) {
        return text;
    }
    let scrubbed = text;
    for (const needle of needles) {
        if (scrubbed.includes(needle)) {
            scrubbed = scrubbed.split(needle).join(REDACTED_SECRET_MARKER);
        }
    }
    return scrubbed;
}

function scrubSecretsFromJsonValue(value: unknown, needles: readonly string[], depth = 0): unknown {
    if (needles.length === 0 || depth > 12 || value === null || value === undefined) {
        return value;
    }
    if (typeof value === 'string') {
        return scrubSecretsFromText(value, needles);
    }
    if (typeof value === 'number') {
        return needles.includes(String(value)) ? REDACTED_SECRET_MARKER : value;
    }
    if (Array.isArray(value)) {
        return value.map((item) => scrubSecretsFromJsonValue(item, needles, depth + 1));
    }
    if (typeof value === 'object') {
        const sanitizedObject: Record<string, unknown> = {};
        for (const [key, childValue] of Object.entries(value as Record<string, unknown>)) {
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
                continue;
            }
            const cleanKey = scrubSecretsFromText(key, needles);
            sanitizedObject[cleanKey] = scrubSecretsFromJsonValue(childValue, needles, depth + 1);
        }
        return sanitizedObject;
    }
    return value;
}

function buildRedirectHostGuard(
    allowedHostSets: ReadonlyArray<readonly string[]>,
): ((nextUrl: URL) => void) | undefined {
    if (allowedHostSets.length === 0) {
        return undefined;
    }
    return (nextUrl: URL) => {
        const nextHost = nextUrl.hostname
            .trim()
            .toLowerCase()
            .replace(/^\[|\]$/g, '');
        for (const allowedHosts of allowedHostSets) {
            if (!doesHostMatchAllowedHosts(nextHost, allowedHosts)) {
                throw new HttpApiError(
                    403,
                    `Weiterleitung an Host „${nextHost}“ blockiert: verwendete Secrets sind für diesen Ziel-Host nicht freigegeben.`,
                );
            }
        }
    };
}

export async function fetchCustomApiData(parameters: {
    url: string;
    method?: 'GET' | 'POST';
    headersText?: string;
    bodyText?: string;
    template?: string;
    secondaryTemplate?: string;
    pollSec?: number;
    thresholdMode?: ThresholdMode;
    warnThreshold?: number;
    critThreshold?: number;
    includePaths?: boolean;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<CustomApiResultPayload>> {
    const method: 'GET' | 'POST' = parameters.method === 'POST' ? 'POST' : 'GET';
    const headerResolution = await resolveSecretsForOutboundRequest(parameters.headersText || '', {
        targetUrl: parameters.url,
        blockPackageSecrets: true,
        requireAllowedHost: true,
    });
    const bodyResolution =
        method === 'POST' && parameters.bodyText
            ? await resolveSecretsForOutboundRequest(parameters.bodyText, {
                  targetUrl: parameters.url,
                  blockPackageSecrets: true,
                  requireAllowedHost: true,
              })
            : { resolvedText: undefined, resolvedValues: [], allowedHostSets: [] };

    const cleanHeaders = sanitizeCustomHeaders(headerResolution.resolvedText);
    const resolvedBodyText = bodyResolution.resolvedText;
    const secretNeedles = buildSecretNeedles([
        ...headerResolution.resolvedValues,
        ...bodyResolution.resolvedValues,
    ]);
    const redirectGuard = buildRedirectHostGuard([
        ...headerResolution.allowedHostSets,
        ...bodyResolution.allowedHostSets,
    ]);

    const template = (parameters.template || '').trim().slice(0, 240);
    const secondaryTemplate = (parameters.secondaryTemplate || '').trim().slice(0, 240);
    const pollSec = Math.max(15, Math.min(3600, Math.round(parameters.pollSec ?? 60)));
    const thresholdMode: ThresholdMode =
        parameters.thresholdMode === 'above' || parameters.thresholdMode === 'below'
            ? parameters.thresholdMode
            : 'none';

    const executeAndMap = async (): Promise<CustomApiResultPayload> => {
        const response = await executeTargetHttpRequest({
            url: parameters.url,
            method,
            headers: cleanHeaders,
            bodyText: method === 'POST' ? resolvedBodyText : undefined,
            timeoutMs: 7000,
            assertRedirectAllowed: redirectGuard,
        });

        if (!response.ok) {
            throw new HttpApiError(502, `API antwortete mit HTTP ${response.status}`);
        }
        const resp = response;

        let parsedJson: unknown;
        try {
            parsedJson = JSON.parse(resp.bodyText);
        } catch {
            throw new HttpApiError(502, 'Antwort der API ist kein gültiges JSON');
        }

        const sanitizedJson = scrubSecretsFromJsonValue(parsedJson, secretNeedles);

        const primary = resolveTemplateOrPath(template, sanitizedJson);
        const secondary = secondaryTemplate
            ? resolveTemplateOrPath(secondaryTemplate, sanitizedJson).rendered
            : undefined;
        const scrubbedPrimary = scrubSecretsFromText(primary.rendered, secretNeedles);
        const scrubbedSecondary = secondary
            ? scrubSecretsFromText(secondary, secretNeedles)
            : undefined;

        const thresholdState = evaluateThreshold(
            primary.numericValue,
            thresholdMode,
            parameters.warnThreshold,
            parameters.critThreshold,
        );

        let host: string;
        try {
            host = new URL(resp.finalUrl).hostname;
        } catch {
            host = '';
        }

        return {
            renderedValue: scrubbedPrimary,
            ...(scrubbedSecondary ? { secondaryRendered: scrubbedSecondary } : {}),
            numericValue: primary.numericValue,
            thresholdState,
            statusCode: resp.status,
            latencyMs: resp.latencyMs,
            fetchedAt: Date.now(),
            host,
            ...(parameters.includePaths
                ? {
                      availablePaths: collectSampleJsonPaths(sanitizedJson).map((entry) => ({
                          path: scrubSecretsFromText(entry.path, secretNeedles),
                          preview: scrubSecretsFromText(entry.preview, secretNeedles),
                      })),
                  }
                : {}),
        };
    };

    if (method === 'POST' || parameters.includePaths) {
        const data = await executeAndMap();
        return { data, hit: false };
    }

    const headerDigest = crypto
        .createHash('sha256')
        .update(JSON.stringify(cleanHeaders))
        .digest('hex')
        .slice(0, 16);

    const cacheKey = `core:custom-api:${parameters.url.trim()}:${headerDigest}:${template}:${secondaryTemplate}:${thresholdMode}:${parameters.warnThreshold ?? ''}:${parameters.critThreshold ?? ''}`;
    const ttlMs = Math.min(Math.max(pollSec, 15), 300) * 1000;

    return serverCache.getOrLoad<CustomApiResultPayload>(
        cacheKey,
        {
            ttlMs,
            forceRefresh: parameters.forceRefresh,
        },
        executeAndMap,
    );
}

export async function triggerWebhook(parameters: {
    url: string;
    method?: AllowedHttpMethod;
    headersText?: string;
    payloadText?: string;
}): Promise<WebhookTriggerResultPayload> {
    const allowedMethods = new Set<AllowedHttpMethod>(['POST', 'PUT', 'PATCH', 'GET']);
    const method: AllowedHttpMethod =
        parameters.method && allowedMethods.has(parameters.method) ? parameters.method : 'POST';
    const headerResolution = await resolveSecretsForOutboundRequest(parameters.headersText || '', {
        targetUrl: parameters.url,
        blockPackageSecrets: true,
        requireAllowedHost: true,
    });
    const payloadResolution =
        method !== 'GET' && parameters.payloadText
            ? await resolveSecretsForOutboundRequest(parameters.payloadText, {
                  targetUrl: parameters.url,
                  blockPackageSecrets: true,
                  requireAllowedHost: true,
              })
            : { resolvedText: undefined, resolvedValues: [], allowedHostSets: [] };

    const cleanHeaders = sanitizeCustomHeaders(headerResolution.resolvedText);
    const resolvedPayloadText = payloadResolution.resolvedText;
    const secretNeedles = buildSecretNeedles([
        ...headerResolution.resolvedValues,
        ...payloadResolution.resolvedValues,
    ]);
    const redirectGuard = buildRedirectHostGuard([
        ...headerResolution.allowedHostSets,
        ...payloadResolution.allowedHostSets,
    ]);

    const resp = await executeTargetHttpRequest({
        url: parameters.url,
        method,
        headers: cleanHeaders,
        bodyText: method !== 'GET' ? resolvedPayloadText : undefined,
        timeoutMs: 7000,
        assertRedirectAllowed: redirectGuard,
    });

    let host: string;
    try {
        host = new URL(resp.finalUrl).hostname;
    } catch {
        host = '';
    }

    const compactPreview = scrubSecretsFromText(
        resp.bodyText.replace(/\s+/g, ' ').trim().slice(0, 180),
        secretNeedles,
    );

    return {
        ok: resp.ok,
        status: resp.status,
        statusText: resp.statusText,
        latencyMs: resp.latencyMs,
        responsePreview: compactPreview,
        triggeredAt: Date.now(),
        host,
    };
}

function isLocalPolicyErrorMessage(message: string): boolean {
    return /nicht zulässig|blockiert|Nur HTTP\/HTTPS-URLs|Ungültige URL/i.test(message);
}

export async function checkBookmarkStatus(parameters: {
    url: string;
    timeoutMs?: number;
    checkIntervalSec?: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<BookmarkStatusResultPayload>> {
    const cleanUrl = parameters.url.trim();
    const timeoutMs = Math.max(1500, Math.min(6000, Math.round(parameters.timeoutMs ?? 3500)));
    const intervalSec = Math.max(30, Math.min(300, Math.round(parameters.checkIntervalSec ?? 60)));

    let host = '';
    try {
        host = new URL(cleanUrl).hostname;
    } catch {
        host = '';
    }

    const probe = async (): Promise<BookmarkStatusResultPayload> => {
        const start = performance.now();
        try {
            let resp = await executeTargetHttpRequest({
                url: cleanUrl,
                method: 'HEAD',
                timeoutMs,
            });

            if (resp.status === 405 || resp.status === 501) {
                resp = await executeTargetHttpRequest({
                    url: cleanUrl,
                    method: 'GET',
                    timeoutMs,
                });
            }

            let finalHost = host;
            try {
                finalHost = new URL(resp.finalUrl).hostname || host;
            } catch {
                // Keep initial host
            }

            const statusCode = resp.status;
            const latencyMs = resp.latencyMs;

            let status: BookmarkStatusState = 'ok';
            if (statusCode >= 500 || statusCode === 404) {
                status = 'down';
            } else if (
                statusCode >= 300 ||
                statusCode === 401 ||
                statusCode === 403 ||
                latencyMs > 1000
            ) {
                status = 'warn';
            }

            return {
                status,
                statusCode,
                latencyMs,
                checkedAt: Date.now(),
                host: finalHost,
            };
        } catch (error) {
            const latencyMs = Math.max(1, Math.round(performance.now() - start));
            const message =
                error instanceof Error && error.message ? error.message : 'Ziel nicht erreichbar';
            const status: BookmarkStatusState = isLocalPolicyErrorMessage(message)
                ? 'blocked'
                : 'down';
            return {
                status,
                statusCode: null,
                latencyMs,
                checkedAt: Date.now(),
                host,
                detail: message,
            };
        }
    };

    const cacheKey = `core:bookmark-status:${cleanUrl}`;
    return serverCache.getOrLoad<BookmarkStatusResultPayload>(
        cacheKey,
        {
            ttlMs: Math.min(intervalSec, 300) * 1000,
            forceRefresh: parameters.forceRefresh,
            shouldCache: (res) => res.status !== 'blocked',
        },
        probe,
    );
}

export interface HostSystemStatsPayload {
    hostname: string;
    platform: string;
    arch: string;
    uptimeSec: number;
    processUptimeSec: number;
    cpu: {
        percent: number;
        cores: number;
        model: string;
        loadAvg1m: number;
        loadAvg5m: number;
    };
    memory: {
        totalBytes: number;
        usedBytes: number;
        freeBytes: number;
        percent: number;
    };
    disk: {
        path: string;
        totalBytes: number;
        usedBytes: number;
        freeBytes: number;
        percent: number;
        error?: string;
    };
    temperatureC: number | null;
    fetchedAt: number;
}

interface CpuTickSample {
    idle: number;
    total: number;
}

let lastCpuSample: CpuTickSample | null = null;

function readCpuTickSample(): CpuTickSample {
    const cpus = os.cpus();
    let idle = 0;
    let total = 0;
    for (const cpu of cpus) {
        const times = cpu.times;
        idle += times.idle;
        total += times.user + times.nice + times.sys + times.irq + times.idle;
    }
    return { idle, total };
}

async function measureCpuPercent(): Promise<number> {
    let previous = lastCpuSample;
    if (!previous) {
        previous = readCpuTickSample();
        await new Promise((resolve) => setTimeout(resolve, 120));
    }
    const current = readCpuTickSample();
    lastCpuSample = current;

    const totalDiff = current.total - previous.total;
    const idleDiff = current.idle - previous.idle;
    if (totalDiff <= 0) {
        return 0;
    }
    const busyRatio = (totalDiff - idleDiff) / totalDiff;
    const clamped = Math.max(0, Math.min(1, busyRatio));
    return Math.round(clamped * 1000) / 10;
}

async function readLinuxMemAvailableBytes(): Promise<number | null> {
    if (process.platform !== 'linux') {
        return null;
    }
    try {
        const content = await fsPromises.readFile('/proc/meminfo', 'utf8');
        const match = /^MemAvailable:\s+(\d+)\s+kB/m.exec(content);
        if (!match) {
            return null;
        }
        const kb = Number(match[1]);
        return Number.isFinite(kb) && kb >= 0 ? kb * 1024 : null;
    } catch {
        return null;
    }
}

async function readLinuxCpuTemperatureC(): Promise<number | null> {
    if (process.platform !== 'linux') {
        return null;
    }
    const candidates = [
        '/sys/class/thermal/thermal_zone0/temp',
        '/sys/class/hwmon/hwmon0/temp1_input',
        '/sys/class/hwmon/hwmon1/temp1_input',
    ];
    for (const filePath of candidates) {
        try {
            const raw = (await fsPromises.readFile(filePath, 'utf8')).trim();
            const number_ = Number(raw);
            if (!Number.isFinite(number_)) {
                continue;
            }
            const celsius = number_ > 1000 ? number_ / 1000 : number_;
            if (celsius >= 5 && celsius <= 125) {
                return Math.round(celsius);
            }
        } catch {
            // Try next thermal source
        }
    }
    return null;
}

function normalizeDiskMountPath(rawPath?: string): string {
    const trimmed = (rawPath || '').trim();
    if (!trimmed || trimmed.includes('\0')) {
        return process.platform === 'win32' ? path.parse(process.cwd()).root : '/';
    }
    if (process.platform !== 'win32' && !trimmed.startsWith('/')) {
        return '/';
    }
    return path.resolve(trimmed.slice(0, 240));
}

export async function getHostSystemStats(parameters: {
    diskPath?: string;
    pollSec?: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<HostSystemStatsPayload>> {
    const diskPath = normalizeDiskMountPath(parameters.diskPath);
    const pollSec = Math.max(5, Math.min(300, Math.round(parameters.pollSec ?? 15)));
    const ttlMs = Math.min(Math.max(3, Math.floor(pollSec / 2)), 30) * 1000;

    const loadStats = async (): Promise<HostSystemStatsPayload> => {
        const [cpuPercent, linuxMemAvail, temperatureC, diskStat] = await Promise.all([
            measureCpuPercent(),
            readLinuxMemAvailableBytes(),
            readLinuxCpuTemperatureC(),
            fsPromises
                .statfs(diskPath)
                .then((stat) => ({ ok: true as const, stat }))
                .catch((error: unknown) => ({
                    ok: false as const,
                    error: error instanceof Error ? error.message : 'Pfad nicht lesbar',
                })),
        ]);

        const cpus = os.cpus();
        const [load1 = 0, load5 = 0] = os.loadavg();
        const totalMem = os.totalmem();
        const freeMem = linuxMemAvail !== null ? Math.min(totalMem, linuxMemAvail) : os.freemem();
        const usedMem = Math.max(0, totalMem - freeMem);
        const memPercent = totalMem > 0 ? Math.round((usedMem / totalMem) * 1000) / 10 : 0;

        let disk: HostSystemStatsPayload['disk'];
        if (diskStat.ok) {
            const bsize = Number(diskStat.stat.bsize) || 0;
            const blocks = Number(diskStat.stat.blocks) || 0;
            const bfree = Number(diskStat.stat.bfree) || 0;
            const bavail = Number(diskStat.stat.bavail) || 0;
            const totalBytes = Math.max(0, blocks * bsize);
            const freeBytes = Math.max(0, bavail * bsize);
            const usedBytes = Math.max(0, (blocks - bfree) * bsize);
            const diskPercent =
                totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 1000) / 10 : 0;
            disk = {
                path: diskPath,
                totalBytes,
                usedBytes,
                freeBytes,
                percent: diskPercent,
            };
        } else {
            disk = {
                path: diskPath,
                totalBytes: 0,
                usedBytes: 0,
                freeBytes: 0,
                percent: 0,
                error: diskStat.error,
            };
        }

        return {
            hostname: os.hostname() || 'localhost',
            platform: os.platform(),
            arch: os.arch(),
            uptimeSec: Math.max(0, Math.floor(os.uptime())),
            processUptimeSec: Math.max(0, Math.floor(process.uptime())),
            cpu: {
                percent: cpuPercent,
                cores: cpus.length || 1,
                model: (cpus[0]?.model || '').trim(),
                loadAvg1m: Math.round(load1 * 100) / 100,
                loadAvg5m: Math.round(load5 * 100) / 100,
            },
            memory: {
                totalBytes: totalMem,
                usedBytes: usedMem,
                freeBytes: freeMem,
                percent: memPercent,
            },
            disk,
            temperatureC,
            fetchedAt: Date.now(),
        };
    };

    return serverCache.getOrLoad<HostSystemStatsPayload>(
        `core:host-info:${diskPath}`,
        {
            ttlMs,
            forceRefresh: parameters.forceRefresh,
        },
        loadStats,
    );
}
