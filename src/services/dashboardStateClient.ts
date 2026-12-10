import {
    DEFAULT_DIRECT_JUMPS,
    DEFAULT_SCREENS_CONFIG,
    DEFAULT_SCREEN_ORDER,
    DEFAULT_SETTINGS,
    DEFAULT_TODO_ITEMS,
    DEFAULT_WIDGET_INSTANCES,
    SEARCH_BANGS,
    VALID_ACCENT_PRESETS,
    WIDGET_PACKAGES,
    cloneDefaultOrders,
    cloneDefaultTileSizes,
    createInitialScreensConfig,
    createInitialWidgetInstances,
} from '@/services/api';
import {
    CLOCK_SIZES,
    CURRENT_STATE_VERSION,
    FRITZ_FLEX_SIZES,
    NOTE_SIZES,
    TODO_SIZES,
} from '@/services/constants';
import { translate } from '@/i18n';
import { handleUnauthorizedResponse } from '@/services/authClient';
import { REGISTERED_PACKAGE_LIST, WIDGET_CATALOG } from '@/services/packageRegistry';
import {
    PRODUCTION_MAIN_DESCRIPTION,
    PRODUCTION_MAIN_TITLE,
    buildProductionWidgets,
} from '@/services/productionPresetHelpers';
import { extractSecretPlaceholders } from '@/services/secretsClient';
import {
    SHOWCASE_TODO_ITEMS,
    buildShowcasePresetBundle,
    buildShowcaseScreenKey,
} from '@/services/showcasePresetHelpers';
import type {
    AccentPreset,
    AppLanguage,
    AppProfile,
    DashboardSettings,
    DirectJump,
    PersistedDashboardState,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    TileSize,
    UnvalidatedDashboardState,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export { CURRENT_STATE_VERSION };
export type { PersistedDashboardState, UnvalidatedDashboardState };

export class StateConflictError extends Error {
    readonly currentRevision: number;
    readonly serverState: PersistedDashboardState;

    constructor(
        message: string,
        currentRevision: number,
        serverState: PersistedDashboardState,
    ) {
        super(message);
        this.name = 'StateConflictError';
        this.currentRevision = currentRevision;
        this.serverState = serverState;
    }
}

export interface SaveDashboardStateOptions {
    keepalive?: boolean;
    signal?: AbortSignal;
    lang?: AppLanguage;
    forceOverwrite?: boolean;
}

export interface SaveDashboardStateResult {
    updatedAt?: number;
    revision?: number;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function stateUrl(suffix = ''): string {
    return `${API_BASE_URL}/api/state${suffix}`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function mergePackageConfigs(
    defaults: Record<string, Record<string, unknown>> | undefined,
    incoming: unknown,
): Record<string, Record<string, unknown>> {
    const merged: Record<string, Record<string, unknown>> = {};
    if (defaults) {
        for (const [slug, config] of Object.entries(defaults)) {
            if (isPlainRecord(config)) {
                merged[slug] = { ...config };
            }
        }
    }
    if (isPlainRecord(incoming)) {
        for (const [slug, config] of Object.entries(incoming)) {
            if (isPlainRecord(config)) {
                merged[slug] = {
                    ...(merged[slug] || {}),
                    ...config,
                };
            }
        }
    }
    return merged;
}

export function mergeSettingsWithDefaults(
    partial?: Partial<DashboardSettings> | null,
): DashboardSettings {
    if (!partial || typeof partial !== 'object') {
        return {
            ...DEFAULT_SETTINGS,
            search: { ...DEFAULT_SETTINGS.search },
            clock: { ...DEFAULT_SETTINGS.clock },
            core: { ...DEFAULT_SETTINGS.core },
            hue: { ...DEFAULT_SETTINGS.hue },
            fritz: { ...DEFAULT_SETTINGS.fritz },
            weather: { ...DEFAULT_SETTINGS.weather },
            news: { ...DEFAULT_SETTINGS.news },
            docker: { ...DEFAULT_SETTINGS.docker },
            finance: { ...DEFAULT_SETTINGS.finance },
            sports: { ...DEFAULT_SETTINGS.sports },
            calendar: { ...DEFAULT_SETTINGS.calendar },
            household: { ...DEFAULT_SETTINGS.household },
            mail: {
                ...DEFAULT_SETTINGS.mail,
                accounts: [],
            },
            mailShop: { ...DEFAULT_SETTINGS.mailShop },
            shop: { ...DEFAULT_SETTINGS.shop },
            packageConfigs: mergePackageConfigs(DEFAULT_SETTINGS.packageConfigs, undefined),
        };
    }

    const accentColor: AccentPreset =
        typeof partial.accentColor === 'string' &&
        VALID_ACCENT_PRESETS.has(partial.accentColor as AccentPreset)
            ? (partial.accentColor as AccentPreset)
            : DEFAULT_SETTINGS.accentColor;

    const language =
        partial.language === 'de' || partial.language === 'en'
            ? partial.language
            : DEFAULT_SETTINGS.language;

    const knownPackageSlugs = new Set(WIDGET_PACKAGES.map((packageItem) => packageItem.slug));
    const disabledPackages = Array.isArray(partial.disabledPackages)
        ? Array.from(
              new Set(
                  partial.disabledPackages
                      .flatMap((slug) => (slug === 'homelab' ? ['docker'] : [slug]))
                      .filter(
                          (slug): slug is string =>
                              typeof slug === 'string' &&
                              slug !== 'core' &&
                              knownPackageSlugs.has(slug),
                      ),
              ),
          )
        : [...DEFAULT_SETTINGS.disabledPackages];

    const legacyRecord = partial as Record<string, unknown>;
    const legacyNetwork = isPlainRecord(legacyRecord.network) ? legacyRecord.network : null;
    const legacyCalendar = isPlainRecord(legacyRecord.calendar) ? legacyRecord.calendar : null;
    const legacyPingSec =
        legacyNetwork && typeof legacyNetwork.pingSec === 'number'
            ? legacyNetwork.pingSec
            : undefined;
    const legacyMaskPublicIp =
        legacyNetwork && typeof legacyNetwork.maskPublicIp === 'boolean'
            ? legacyNetwork.maskPublicIp
            : undefined;

    const calendarSettings: DashboardSettings['calendar'] = {
        ...DEFAULT_SETTINGS.calendar,
        ...(partial.calendar || {}),
    };
    delete (calendarSettings as unknown as Record<string, unknown>).wasteReminder;

    return {
        language,
        themeMode:
            partial.themeMode === 'light' ||
            partial.themeMode === 'dark' ||
            partial.themeMode === 'system'
                ? partial.themeMode
                : DEFAULT_SETTINGS.themeMode,
        accentColor,
        glassMode:
            typeof partial.glassMode === 'boolean'
                ? partial.glassMode
                : DEFAULT_SETTINGS.glassMode,
        openLinksNewTab:
            typeof partial.openLinksNewTab === 'boolean'
                ? partial.openLinksNewTab
                : DEFAULT_SETTINGS.openLinksNewTab,
        mockMode:
            typeof partial.mockMode === 'boolean'
                ? partial.mockMode
                : DEFAULT_SETTINGS.mockMode,
        disabledPackages,
        search: { ...DEFAULT_SETTINGS.search, ...(partial.search || {}) },
        clock: { ...DEFAULT_SETTINGS.clock, ...(partial.clock || {}) },
        core: {
            ...DEFAULT_SETTINGS.core,
            ...(legacyPingSec !== undefined ? { pingSec: legacyPingSec } : {}),
            ...(legacyMaskPublicIp !== undefined ? { maskPublicIp: legacyMaskPublicIp } : {}),
            ...(partial.core || {}),
        },
        hue: { ...DEFAULT_SETTINGS.hue, ...(partial.hue || {}) },
        fritz: { ...DEFAULT_SETTINGS.fritz, ...(partial.fritz || {}) },
        weather: { ...DEFAULT_SETTINGS.weather, ...(partial.weather || {}) },
        news: { ...DEFAULT_SETTINGS.news, ...(partial.news || {}) },
        docker: {
            ...DEFAULT_SETTINGS.docker,
            ...(legacyNetwork ? (legacyNetwork as Partial<DashboardSettings['docker']>) : {}),
            ...(legacyPingSec !== undefined ? { pollSec: legacyPingSec } : {}),
            ...(partial.docker || {}),
        },
        finance: { ...DEFAULT_SETTINGS.finance, ...(partial.finance || {}) },
        sports: { ...DEFAULT_SETTINGS.sports, ...(partial.sports || {}) },
        calendar: calendarSettings,
        household: {
            ...DEFAULT_SETTINGS.household,
            ...(legacyCalendar && typeof legacyCalendar.wasteReminder === 'boolean'
                ? { wasteReminder: legacyCalendar.wasteReminder }
                : {}),
            ...(partial.household || {}),
        },
        mail: {
            pollSec:
                partial.mail &&
                typeof partial.mail.pollSec === 'number' &&
                Number.isFinite(partial.mail.pollSec)
                    ? partial.mail.pollSec
                    : typeof partial.mailShop?.imapPollSec === 'number' &&
                        Number.isFinite(partial.mailShop.imapPollSec)
                      ? partial.mailShop.imapPollSec
                      : DEFAULT_SETTINGS.mail.pollSec,
            accounts: Array.isArray(partial.mail?.accounts) ? partial.mail.accounts : [],
        },
        mailShop: { ...DEFAULT_SETTINGS.mailShop, ...(partial.mailShop || {}) },
        shop: {
            storeDomain:
                typeof partial.shop?.storeDomain === 'string' && partial.shop.storeDomain.trim()
                    ? partial.shop.storeDomain.trim()
                    : typeof partial.mailShop?.shopifyDomain === 'string' &&
                        partial.mailShop.shopifyDomain.trim()
                      ? partial.mailShop.shopifyDomain.trim()
                      : DEFAULT_SETTINGS.shop.storeDomain,
            apiVersion:
                typeof partial.shop?.apiVersion === 'string' && partial.shop.apiVersion.trim()
                    ? partial.shop.apiVersion.trim()
                    : DEFAULT_SETTINGS.shop.apiVersion,
            pollMin:
                partial.shop &&
                typeof partial.shop.pollMin === 'number' &&
                Number.isFinite(partial.shop.pollMin)
                    ? partial.shop.pollMin
                    : typeof partial.mailShop?.shopifyPollMin === 'number' &&
                        Number.isFinite(partial.mailShop.shopifyPollMin)
                      ? partial.mailShop.shopifyPollMin
                      : DEFAULT_SETTINGS.shop.pollMin,
            lowStockThreshold:
                partial.shop &&
                typeof partial.shop.lowStockThreshold === 'number' &&
                Number.isFinite(partial.shop.lowStockThreshold)
                    ? Math.max(1, Math.min(500, Math.round(partial.shop.lowStockThreshold)))
                    : DEFAULT_SETTINGS.shop.lowStockThreshold,
            ...(typeof partial.shop?.tokenPlaceholder === 'string' &&
            partial.shop.tokenPlaceholder.trim()
                ? { tokenPlaceholder: partial.shop.tokenPlaceholder.trim() }
                : {}),
        },
        packageConfigs: mergePackageConfigs(
            DEFAULT_SETTINGS.packageConfigs,
            partial.packageConfigs,
        ),
    };
}

export function buildPresetDashboardState(profile: AppProfile): PersistedDashboardState {
    if (profile === 'prod') {
        const productionWidgets = buildProductionWidgets(DEFAULT_WIDGET_INSTANCES);
        const productionTileSizes: Record<string, TileSize> = {};
        for (const widget of productionWidgets) {
            productionTileSizes[widget.id] = widget.size;
        }

        return {
            version: CURRENT_STATE_VERSION,
            activeProfile: 'prod',
            screenOrder: ['main'],
            screensConfig: {
                main: {
                    ...DEFAULT_SCREENS_CONFIG.main,
                    title: PRODUCTION_MAIN_TITLE,
                    description: PRODUCTION_MAIN_DESCRIPTION,
                },
            },
            settings: mergeSettingsWithDefaults(),
            tileOrders: {
                main: productionWidgets.map((widget) => widget.id),
            },
            tileSizes: {
                main: productionTileSizes,
            },
            widgetInstances: productionWidgets,
            todos: [],
            searchBangs: SEARCH_BANGS.map((bang) => ({ ...bang })),
            directJumps: [],
        };
    }

    if (profile === 'showcase') {
        const showcase = buildShowcasePresetBundle(REGISTERED_PACKAGE_LIST, WIDGET_CATALOG);
        const showcaseDirectJumps: DirectJump[] = [
            {
                id: 'sc-dj-clock',
                prefix: '!clock',
                aliases: ['uhr', 'time'],
                title: 'Kern: Uhrzeit & Datum',
                targetType: 'dashboard',
                target: buildShowcaseScreenKey('core', 'clock'),
            },
            {
                id: 'sc-dj-rss',
                prefix: '!rss',
                aliases: ['news'],
                title: 'Nachrichten: RSS-Feed',
                targetType: 'dashboard',
                target: buildShowcaseScreenKey('news', 'news:rss'),
            },
            {
                id: 'sc-dj-weather',
                prefix: '!wetter',
                aliases: ['weather'],
                title: 'Wetter & Vorhersage',
                targetType: 'dashboard',
                target: buildShowcaseScreenKey('weather', 'weather:forecast'),
            },
            {
                id: 'sc-dj-fritz',
                prefix: '!fritz',
                aliases: ['router'],
                title: 'FRITZ!Box Status',
                targetType: 'dashboard',
                target: buildShowcaseScreenKey('fritzbox', 'fritzbox:status'),
            },
            {
                id: 'sc-dj-docker',
                prefix: '!docker',
                aliases: ['containers', 'portainer'],
                title: 'Docker: Container',
                targetType: 'dashboard',
                target: buildShowcaseScreenKey('docker', 'docker:containers'),
            },
        ];

        return {
            version: CURRENT_STATE_VERSION,
            activeProfile: 'showcase',
            screenOrder: showcase.screenOrder,
            screensConfig: showcase.screensConfig,
            settings: mergeSettingsWithDefaults({ mockMode: true }),
            tileOrders: showcase.tileOrders,
            tileSizes: showcase.tileSizes,
            widgetInstances: showcase.widgetInstances,
            todos: SHOWCASE_TODO_ITEMS.map((item) => ({ ...item })),
            searchBangs: SEARCH_BANGS.map((bang) => ({ ...bang })),
            directJumps: showcaseDirectJumps,
        };
    }

    return {
        version: CURRENT_STATE_VERSION,
        activeProfile: 'demo',
        screenOrder: [...DEFAULT_SCREEN_ORDER],
        screensConfig: createInitialScreensConfig(),
        settings: mergeSettingsWithDefaults(),
        tileOrders: cloneDefaultOrders(),
        tileSizes: cloneDefaultTileSizes(),
        widgetInstances: createInitialWidgetInstances(),
        todos: DEFAULT_TODO_ITEMS.map((t) => ({ ...t })),
        searchBangs: SEARCH_BANGS.map((b) => ({ ...b })),
        directJumps: DEFAULT_DIRECT_JUMPS.map((index) => ({ ...index })),
    };
}

export function buildDefaultDashboardState(
    profile: AppProfile = 'demo',
): PersistedDashboardState {
    return buildPresetDashboardState(profile);
}

const REMOVED_LEGACY_SCREENS = new Set<string>(['bible', 'proxmox']);

function isRemovedLegacyScreen(screenKey: string): boolean {
    return REMOVED_LEGACY_SCREENS.has(screenKey) || screenKey.startsWith('show-proxmox-');
}

export function normalizeHydratedStateWithMeta(
    remote: UnvalidatedDashboardState | null | undefined,
    fallbackProfile: AppProfile = 'demo',
): { state: PersistedDashboardState; migrated: boolean } {
    const fallback = buildPresetDashboardState(fallbackProfile);
    if (!remote || typeof remote !== 'object') {
        return { state: fallback, migrated: false };
    }

    const activeProfile: AppProfile =
        remote.activeProfile === 'prod' ||
        remote.activeProfile === 'demo' ||
        remote.activeProfile === 'showcase'
            ? remote.activeProfile
            : fallbackProfile;

    const screensConfig: Record<ScreenKey, ScreenConfig> =
        remote.screensConfig && Object.keys(remote.screensConfig).length > 0
            ? Object.fromEntries(
                  Object.entries(remote.screensConfig)
                      .filter(([key]) => !isRemovedLegacyScreen(key))
                      .map(([key, config]) => {
                          const nextConfig: ScreenConfig = { ...config };
                          if (typeof nextConfig.glassMode !== 'boolean') {
                              delete nextConfig.glassMode;
                          }
                          return [key, nextConfig];
                      }),
              )
            : { ...fallback.screensConfig };

    const screenOrder =
        Array.isArray(remote.screenOrder) && remote.screenOrder.length > 0
            ? remote.screenOrder.filter(
                  (screenKey) =>
                      !isRemovedLegacyScreen(screenKey) && Boolean(screensConfig[screenKey]),
              )
            : [...fallback.screenOrder];

    const effectiveScreenOrder =
        screenOrder.length > 0 ? screenOrder : Object.keys(screensConfig);

    const tileOrders: Record<ScreenKey, string[]> =
        remote.tileOrders && typeof remote.tileOrders === 'object'
            ? Object.fromEntries(
                  Object.entries(remote.tileOrders)
                      .filter(([key]) => !isRemovedLegacyScreen(key))
                      .map(([key, list]) => [key, Array.isArray(list) ? [...list] : []]),
              )
            : { ...fallback.tileOrders };

    const tileSizes: Record<ScreenKey, Record<string, TileSize>> =
        remote.tileSizes && typeof remote.tileSizes === 'object'
            ? Object.fromEntries(
                  Object.entries(remote.tileSizes)
                      .filter(([key]) => !isRemovedLegacyScreen(key))
                      .map(([key, sizeMap]) => [
                          key,
                          sizeMap && typeof sizeMap === 'object' ? { ...sizeMap } : {},
                      ]),
              )
            : { ...fallback.tileSizes };

    const widgetInstances: WidgetInstanceConfig[] =
        Array.isArray(remote.widgetInstances) && remote.widgetInstances.length > 0
            ? remote.widgetInstances
                  .filter(
                      (widget) =>
                          !isRemovedLegacyScreen(widget.screen) &&
                          widget.id !== 'm-nav-bible' &&
                          widget.id !== 'm-nav-proxmox' &&
                          widget.id !== 'show-sec-proxmox' &&
                          widget.type !== 'bible:filter' &&
                          widget.type !== 'bible:verse' &&
                          widget.type !== 'bible:book' &&
                          widget.type !== 'proxmox:host' &&
                          widget.type !== 'homelab:proxmox' &&
                          !(
                              widget.type === 'dashboard' &&
                              typeof widget.detailValue === 'string' &&
                              isRemovedLegacyScreen(widget.detailValue)
                          ),
                  )
                  .map((widget) => ({
                      ...widget,
                      type: widget.type === 'bible:daily' ? 'daily-verse' : widget.type,
                      availableSizes:
                          widget.type === 'clock'
                              ? [...CLOCK_SIZES]
                              : widget.type === 'notes'
                                ? [...NOTE_SIZES]
                                : widget.type === 'todo'
                                  ? [...TODO_SIZES]
                                  : widget.type === 'fritzbox:status' ||
                                      widget.type === 'fritzbox:smarthome' ||
                                      widget.type === 'fritzbox:guestwifi' ||
                                      widget.type === 'fritzbox:traffic'
                                    ? [...FRITZ_FLEX_SIZES]
                                    : widget.availableSizes,
                      size: tileSizes[widget.screen]?.[widget.id] || widget.size,
                  }))
            : [...fallback.widgetInstances];

    const mergedSettings = mergeSettingsWithDefaults(remote.settings);

    const searchBangs: SearchBang[] = Array.isArray(remote.searchBangs)
        ? remote.searchBangs.map((bang) => ({ ...bang }))
        : fallback.searchBangs;

    const directJumps: DirectJump[] = Array.isArray(remote.directJumps)
        ? remote.directJumps
              .filter(
                  (jump) =>
                      !(jump.targetType === 'dashboard' && isRemovedLegacyScreen(jump.target)),
              )
              .map((jump) => ({ ...jump }))
        : fallback.directJumps;

    const revision =
        typeof remote.revision === 'number' &&
        Number.isInteger(remote.revision) &&
        remote.revision >= 1
            ? remote.revision
            : undefined;

    return {
        migrated: false,
        state: {
            version: CURRENT_STATE_VERSION,
            ...(revision !== undefined ? { revision } : {}),
            updatedAt: remote.updatedAt,
            activeProfile,
            screenOrder: effectiveScreenOrder,
            screensConfig,
            settings: mergedSettings,
            tileOrders,
            tileSizes,
            widgetInstances,
            todos: Array.isArray(remote.todos) ? remote.todos : fallback.todos,
            searchBangs,
            directJumps,
        },
    };
}

export function normalizeHydratedState(
    remote: UnvalidatedDashboardState | null | undefined,
    fallbackProfile: AppProfile = 'demo',
): PersistedDashboardState {
    return normalizeHydratedStateWithMeta(remote, fallbackProfile).state;
}

export async function fetchDashboardState(
    signal?: AbortSignal,
    lang: AppLanguage = 'de',
): Promise<{
    serverProfile: AppProfile;
    initialized: boolean;
    migrated: boolean;
    storageWritable: boolean;
    storageError?: string;
    state: PersistedDashboardState;
}> {
    const response = await fetch(stateUrl(), {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        signal,
    });
    handleUnauthorizedResponse(response);
    if (!response.ok) {
        throw new Error(translate(lang, 'errors.loadStateHttp', { status: response.status }));
    }
    const payload = (await response.json()) as {
        serverProfile?: string;
        initialized?: boolean;
        storageWritable?: boolean;
        storageError?: string;
        state?: UnvalidatedDashboardState | null;
    };
    const serverProfile: AppProfile = payload.serverProfile === 'prod' ? 'prod' : 'demo';
    const storageWritable = payload.storageWritable !== false;
    const storageError =
        typeof payload.storageError === 'string' && payload.storageError.trim()
            ? payload.storageError.trim()
            : undefined;
    const initialized = Boolean(payload.initialized && payload.state);
    if (!initialized) {
        return {
            serverProfile,
            initialized: false,
            migrated: false,
            storageWritable,
            ...(storageError ? { storageError } : {}),
            state: buildPresetDashboardState(serverProfile),
        };
    }

    const { state, migrated } = normalizeHydratedStateWithMeta(payload.state, serverProfile);
    return {
        serverProfile,
        initialized: true,
        migrated,
        storageWritable,
        ...(storageError ? { storageError } : {}),
        state,
    };
}

export async function saveDashboardState(
    state: PersistedDashboardState,
    options?: SaveDashboardStateOptions,
): Promise<SaveDashboardStateResult> {
    const language = options?.lang || 'de';
    const requestPayload =
        !options?.forceOverwrite && typeof state.revision === 'number'
            ? { ...state, baseRevision: state.revision }
            : state;

    const response = await fetch(stateUrl(), {
        method: 'PUT',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestPayload),
        keepalive: options?.keepalive,
        signal: options?.signal,
    });
    handleUnauthorizedResponse(response);

    if (response.status === 409) {
        let conflictMessage = translate(language, 'errors.stateConflict');
        let currentRevision = 1;
        let normalizedServerState: PersistedDashboardState | null = null;

        try {
            const conflictBody = (await response.json()) as {
                error?: string;
                currentRevision?: number;
                state?: UnvalidatedDashboardState;
            };
            if (conflictBody?.error) {
                conflictMessage = conflictBody.error;
            }
            if (
                typeof conflictBody?.currentRevision === 'number' &&
                Number.isInteger(conflictBody.currentRevision)
            ) {
                currentRevision = conflictBody.currentRevision;
            }
            if (conflictBody?.state) {
                const fallbackProfile: AppProfile =
                    conflictBody.state.activeProfile === 'prod' ||
                    conflictBody.state.activeProfile === 'showcase'
                        ? conflictBody.state.activeProfile
                        : 'demo';
                normalizedServerState = normalizeHydratedState(
                    conflictBody.state,
                    fallbackProfile,
                );
                if (typeof normalizedServerState.revision === 'number') {
                    currentRevision = normalizedServerState.revision;
                }
            }
        } catch {
            // Ignore non-JSON conflict response
        }

        if (normalizedServerState) {
            throw new StateConflictError(
                conflictMessage,
                currentRevision,
                normalizedServerState,
            );
        }
        throw new Error(conflictMessage);
    }

    if (!response.ok) {
        let message = translate(language, 'errors.saveStateHttp', { status: response.status });
        try {
            const errorBody = (await response.json()) as { error?: string };
            if (errorBody?.error) {
                message = errorBody.error;
            }
        } catch {
            // Ignore non-JSON error
        }
        throw new Error(message);
    }

    try {
        const responseBody = (await response.json()) as {
            updatedAt?: unknown;
            revision?: unknown;
        };
        return {
            updatedAt:
                typeof responseBody.updatedAt === 'number'
                    ? responseBody.updatedAt
                    : undefined,
            revision:
                typeof responseBody.revision === 'number'
                    ? responseBody.revision
                    : undefined,
        };
    } catch {
        return {};
    }
}

export async function uploadDashboardWallpaper(
    file: File,
    lang: AppLanguage = 'de',
): Promise<string> {
    const response = await fetch(stateUrl('/wallpaper'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': file.type,
        },
        body: file,
    });
    handleUnauthorizedResponse(response);

    if (!response.ok) {
        let message = translate(lang, 'errors.wallpaperUploadFailed');
        try {
            const errorBody = (await response.json()) as { error?: string };
            if (errorBody?.error) {
                message = errorBody.error;
            }
        } catch {
            // Ignore non-JSON error
        }
        throw new Error(message);
    }

    const data = (await response.json()) as { url?: string };
    if (!data?.url) {
        throw new Error(translate(lang, 'errors.wallpaperNoUrl'));
    }
    return data.url;
}

export interface BackupPreviewSummary {
    rawPayload: unknown;
    screenCount: number;
    widgetCount: number;
    embeddedWallpaperCount: number;
    requiredSecrets: string[];
    activeProfile?: AppProfile;
    exportedAt?: string;
}

function collectFallbackRequiredSecrets(candidateState: Record<string, unknown>): string[] {
    const keys = new Set<string>();
    const settingsRecord =
        candidateState.settings &&
        typeof candidateState.settings === 'object' &&
        !Array.isArray(candidateState.settings)
            ? (candidateState.settings as Record<string, unknown>)
            : null;
    if (
        settingsRecord?.hue &&
        typeof settingsRecord.hue === 'object' &&
        !Array.isArray(settingsRecord.hue)
    ) {
        const hueApiUser = (settingsRecord.hue as Record<string, unknown>).apiUser;
        if (typeof hueApiUser === 'string') {
            for (const key of extractSecretPlaceholders(hueApiUser)) {
                keys.add(key);
            }
        }
    }

    if (
        settingsRecord?.fritz &&
        typeof settingsRecord.fritz === 'object' &&
        !Array.isArray(settingsRecord.fritz)
    ) {
        const passwordPlaceholder = (settingsRecord.fritz as Record<string, unknown>)
            .passwordPlaceholder;
        if (typeof passwordPlaceholder === 'string') {
            for (const key of extractSecretPlaceholders(passwordPlaceholder)) {
                keys.add(key);
            }
        }
    }

    if (
        settingsRecord?.calendar &&
        typeof settingsRecord.calendar === 'object' &&
        !Array.isArray(settingsRecord.calendar)
    ) {
        const calRecord = settingsRecord.calendar as Record<string, unknown>;
        if (typeof calRecord.passwordPlaceholder === 'string') {
            for (const key of extractSecretPlaceholders(calRecord.passwordPlaceholder)) {
                keys.add(key);
            }
        }
        if (Array.isArray(calRecord.sources)) {
            for (const source of calRecord.sources) {
                if (!source || typeof source !== 'object' || Array.isArray(source)) {
                    continue;
                }
                const sourceRecord = source as Record<string, unknown>;
                for (const field of ['passwordPlaceholder', 'icsUrlPlaceholder']) {
                    const rawVal = sourceRecord[field];
                    if (typeof rawVal === 'string') {
                        for (const key of extractSecretPlaceholders(rawVal)) {
                            keys.add(key);
                        }
                    }
                }
            }
        }
    }

    const portainerSettings = isPlainRecord(settingsRecord?.docker)
        ? settingsRecord.docker
        : isPlainRecord(settingsRecord?.network)
          ? settingsRecord.network
          : null;
    if (portainerSettings) {
        for (const fieldName of ['portainerApiKeyPlaceholder', 'portainerPasswordPlaceholder']) {
            const rawField = portainerSettings[fieldName];
            if (typeof rawField === 'string') {
                for (const key of extractSecretPlaceholders(rawField)) {
                    keys.add(key);
                }
            }
        }
    }

    if (Array.isArray(candidateState.widgetInstances)) {
        for (const widgetItem of candidateState.widgetInstances) {
            if (!widgetItem || typeof widgetItem !== 'object' || Array.isArray(widgetItem)) {
                continue;
            }
            const configRecord = (widgetItem as Record<string, unknown>).config;
            if (!configRecord || typeof configRecord !== 'object' || Array.isArray(configRecord)) {
                continue;
            }
            const widgetConfig = configRecord as Record<string, unknown>;
            for (const fieldName of ['headersText', 'bodyText', 'payloadText']) {
                const rawField = widgetConfig[fieldName];
                if (typeof rawField === 'string') {
                    for (const key of extractSecretPlaceholders(rawField)) {
                        keys.add(key);
                    }
                }
            }
        }
    }

    return Array.from(keys).sort((left, right) => left.localeCompare(right, 'en'));
}

export function parseBackupFileText(
    text: string,
    lang: AppLanguage = 'de',
): BackupPreviewSummary {
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch {
        throw new Error(translate(lang, 'errors.backupInvalidJson'));
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error(translate(lang, 'errors.backupInvalidObject'));
    }

    const record = parsed as Record<string, unknown>;
    let candidateState: Record<string, unknown> | null = null;
    let exportedAt: string | undefined;
    let embeddedWallpaperCount = 0;

    if (record.format === 'smart-local-dashboard-backup') {
        if (record.backupVersion !== 1) {
            throw new Error(translate(lang, 'errors.backupUnsupportedVersion'));
        }
        if (
            record.state &&
            typeof record.state === 'object' &&
            !Array.isArray(record.state)
        ) {
            candidateState = record.state as Record<string, unknown>;
        }
        if (typeof record.exportedAt === 'string') {
            exportedAt = record.exportedAt;
        }
        if (
            record.embeddedWallpapers &&
            typeof record.embeddedWallpapers === 'object' &&
            !Array.isArray(record.embeddedWallpapers)
        ) {
            embeddedWallpaperCount = Object.keys(record.embeddedWallpapers).length;
        }
    } else if ('screenOrder' in record && 'screensConfig' in record) {
        candidateState = record;
    }

    if (
        !candidateState ||
        !Array.isArray(candidateState.screenOrder) ||
        candidateState.screenOrder.length === 0 ||
        !candidateState.screensConfig ||
        typeof candidateState.screensConfig !== 'object' ||
        !Array.isArray(candidateState.widgetInstances)
    ) {
        throw new Error(translate(lang, 'errors.backupNoDashboardData'));
    }

    if (candidateState.version !== CURRENT_STATE_VERSION) {
        throw new Error(translate(lang, 'errors.backupUnsupportedVersion'));
    }

    const activeProfile =
        candidateState.activeProfile === 'prod' ||
        candidateState.activeProfile === 'demo' ||
        candidateState.activeProfile === 'showcase'
            ? candidateState.activeProfile
            : undefined;

    const declaredSecrets = Array.isArray(record.requiredSecrets)
        ? record.requiredSecrets.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        : [];
    const requiredSecrets =
        declaredSecrets.length > 0
            ? declaredSecrets
            : collectFallbackRequiredSecrets(candidateState);

    return {
        rawPayload: parsed,
        screenCount: candidateState.screenOrder.length,
        widgetCount: candidateState.widgetInstances.length,
        embeddedWallpaperCount,
        requiredSecrets,
        activeProfile,
        exportedAt,
    };
}

export async function exportDashboardBackup(
    currentSnapshot: PersistedDashboardState,
    lang: AppLanguage = 'de',
): Promise<{ filename: string; revision?: number }> {
    // Persist latest in-memory snapshot so export always includes current dashboards & edits
    const saveResult = await saveDashboardState(currentSnapshot, { lang });

    const response = await fetch(stateUrl('/backup'), {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
    });
    handleUnauthorizedResponse(response);
    if (!response.ok) {
        let message = translate(lang, 'errors.backupExportFailed');
        try {
            const errorBody = (await response.json()) as { error?: string };
            if (errorBody?.error) {
                message = errorBody.error;
            }
        } catch {
            // Ignore non-JSON error
        }
        throw new Error(message);
    }

    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition') || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename =
        match?.[1] || `smart-dashboard-backup-${new Date().toISOString().slice(0, 10)}.json`;

    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    return { filename, revision: saveResult.revision };
}

export async function importDashboardBackup(
    rawPayload: unknown,
    fallbackProfile: AppProfile,
    lang: AppLanguage = 'de',
): Promise<{ state: PersistedDashboardState; restoredWallpapers: number }> {
    const response = await fetch(stateUrl('/backup'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(rawPayload),
    });
    handleUnauthorizedResponse(response);

    if (!response.ok) {
        let message = translate(lang, 'errors.backupImportFailed');
        try {
            const errorBody = (await response.json()) as { error?: string };
            if (errorBody?.error) {
                message = errorBody.error;
            }
        } catch {
            // Ignore non-JSON error
        }
        throw new Error(message);
    }

    const data = (await response.json()) as {
        state?: UnvalidatedDashboardState;
        restoredWallpapers?: number;
    };
    if (!data?.state) {
        throw new Error(translate(lang, 'errors.backupInvalidServerState'));
    }

    const { state: migratedState, migrated } = normalizeHydratedStateWithMeta(
        data.state,
        fallbackProfile,
    );
    if (migrated) {
        const saveResult = await saveDashboardState(migratedState, { lang });
        if (typeof saveResult.revision === 'number') {
            migratedState.revision = saveResult.revision;
        }
    }

    return {
        state: migratedState,
        restoredWallpapers: Number(data.restoredWallpapers) || 0,
    };
}


