import {
    DEFAULT_DIRECT_JUMPS,
    DEFAULT_SCREENS_CONFIG,
    DEFAULT_SCREEN_ORDER,
    DEFAULT_SETTINGS,
    DEFAULT_TODO_ITEMS,
    DEFAULT_WIDGET_INSTANCES,
    SEARCH_BANGS,
    cloneDefaultOrders,
    cloneDefaultTileSizes,
    createInitialScreensConfig,
    createInitialWidgetInstances,
} from '@/services/api';
import type {
    AppProfile,
    DashboardSettings,
    DirectJump,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    TileSize,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export interface PersistedDashboardState {
    version: 1;
    updatedAt?: number;
    activeProfile?: AppProfile;
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    settings: DashboardSettings;
    tileOrders: Record<ScreenKey, string[]>;
    tileSizes: Record<ScreenKey, Record<string, TileSize>>;
    widgetInstances: WidgetInstanceConfig[];
    todos: TodoItem[];
    searchBangs: SearchBang[];
    directJumps: DirectJump[];
    selectedTestament?: 'all' | 'at' | 'nt';
    selectedBibleBookId?: string;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function stateUrl(suffix = ''): string {
    return `${API_BASE_URL}/api/state${suffix}`;
}

export function mergeSettingsWithDefaults(
    partial?: Partial<DashboardSettings> | null,
): DashboardSettings {
    if (!partial || typeof partial !== 'object') {
        return {
            ...DEFAULT_SETTINGS,
            search: { ...DEFAULT_SETTINGS.search },
            clock: { ...DEFAULT_SETTINGS.clock },
            hue: { ...DEFAULT_SETTINGS.hue },
            fritz: { ...DEFAULT_SETTINGS.fritz },
            weather: { ...DEFAULT_SETTINGS.weather },
            news: { ...DEFAULT_SETTINGS.news },
            network: { ...DEFAULT_SETTINGS.network },
            finance: { ...DEFAULT_SETTINGS.finance },
            sports: { ...DEFAULT_SETTINGS.sports },
            calendar: { ...DEFAULT_SETTINGS.calendar },
            mailShop: { ...DEFAULT_SETTINGS.mailShop },
            bible: { ...DEFAULT_SETTINGS.bible },
        };
    }

    return {
        themeMode:
            partial.themeMode === 'light' ||
            partial.themeMode === 'dark' ||
            partial.themeMode === 'system'
                ? partial.themeMode
                : DEFAULT_SETTINGS.themeMode,
        glassMode:
            typeof partial.glassMode === 'boolean'
                ? partial.glassMode
                : DEFAULT_SETTINGS.glassMode,
        openLinksNewTab:
            typeof partial.openLinksNewTab === 'boolean'
                ? partial.openLinksNewTab
                : DEFAULT_SETTINGS.openLinksNewTab,
        search: { ...DEFAULT_SETTINGS.search, ...(partial.search || {}) },
        clock: { ...DEFAULT_SETTINGS.clock, ...(partial.clock || {}) },
        hue: { ...DEFAULT_SETTINGS.hue, ...(partial.hue || {}) },
        fritz: { ...DEFAULT_SETTINGS.fritz, ...(partial.fritz || {}) },
        weather: { ...DEFAULT_SETTINGS.weather, ...(partial.weather || {}) },
        news: { ...DEFAULT_SETTINGS.news, ...(partial.news || {}) },
        network: { ...DEFAULT_SETTINGS.network, ...(partial.network || {}) },
        finance: { ...DEFAULT_SETTINGS.finance, ...(partial.finance || {}) },
        sports: { ...DEFAULT_SETTINGS.sports, ...(partial.sports || {}) },
        calendar: { ...DEFAULT_SETTINGS.calendar, ...(partial.calendar || {}) },
        mailShop: { ...DEFAULT_SETTINGS.mailShop, ...(partial.mailShop || {}) },
        bible: { ...DEFAULT_SETTINGS.bible, ...(partial.bible || {}) },
    };
}

export function buildPresetDashboardState(profile: AppProfile): PersistedDashboardState {
    if (profile === 'prod') {
        const prodWidgetIds = ['w-clock', 'w-weather', 'm-nav-settings'] as const;
        const prodWidgetSet = new Set<string>(prodWidgetIds);
        const prodWidgets = DEFAULT_WIDGET_INSTANCES.filter((w) => prodWidgetSet.has(w.id)).map(
            (w) => ({
                ...w,
                availableSizes: [...w.availableSizes],
            }),
        );
        const prodTileSizes: Record<string, TileSize> = {};
        for (const w of prodWidgets) {
            prodTileSizes[w.id] = w.size;
        }

        return {
            version: 1,
            activeProfile: 'prod',
            screenOrder: ['main'],
            screensConfig: {
                main: {
                    ...DEFAULT_SCREENS_CONFIG.main,
                    title: 'Dashboard',
                    description: 'Persönliches Start-Dashboard mit Uhr, Suche und Wetter',
                },
            },
            settings: mergeSettingsWithDefaults(),
            tileOrders: {
                main: prodWidgets.map((w) => w.id),
            },
            tileSizes: {
                main: prodTileSizes,
            },
            widgetInstances: prodWidgets,
            todos: [],
            searchBangs: SEARCH_BANGS.map((b) => ({ ...b })),
            directJumps: [],
            selectedTestament: DEFAULT_SETTINGS.bible.defaultTestament,
        };
    }

    return {
        version: 1,
        activeProfile: 'demo',
        screenOrder: [...DEFAULT_SCREEN_ORDER],
        screensConfig: createInitialScreensConfig(),
        settings: mergeSettingsWithDefaults(),
        tileOrders: cloneDefaultOrders(),
        tileSizes: cloneDefaultTileSizes(),
        widgetInstances: createInitialWidgetInstances(),
        todos: DEFAULT_TODO_ITEMS.map((t) => ({ ...t })),
        searchBangs: SEARCH_BANGS.map((b) => ({ ...b })),
        directJumps: DEFAULT_DIRECT_JUMPS.map((j) => ({ ...j })),
        selectedTestament: DEFAULT_SETTINGS.bible.defaultTestament,
    };
}

export function buildDefaultDashboardState(
    profile: AppProfile = 'demo',
): PersistedDashboardState {
    return buildPresetDashboardState(profile);
}

export function normalizeHydratedState(
    remote: Partial<PersistedDashboardState> | null | undefined,
    fallbackProfile: AppProfile = 'demo',
): PersistedDashboardState {
    const fallback = buildPresetDashboardState(fallbackProfile);
    if (!remote || typeof remote !== 'object') {
        return fallback;
    }

    const activeProfile: AppProfile =
        remote.activeProfile === 'prod' || remote.activeProfile === 'demo'
            ? remote.activeProfile
            : fallbackProfile;

    const screensConfig =
        remote.screensConfig && Object.keys(remote.screensConfig).length > 0
            ? remote.screensConfig
            : fallback.screensConfig;

    const screenOrder =
        Array.isArray(remote.screenOrder) && remote.screenOrder.length > 0
            ? remote.screenOrder.filter((k) => Boolean(screensConfig[k]))
            : fallback.screenOrder;

    const effectiveScreenOrder = screenOrder.length > 0 ? screenOrder : Object.keys(screensConfig);

    const tileSizes: Record<ScreenKey, Record<string, TileSize>> =
        remote.tileSizes && typeof remote.tileSizes === 'object'
            ? remote.tileSizes
            : fallback.tileSizes;

    const widgetInstances =
        Array.isArray(remote.widgetInstances) && remote.widgetInstances.length > 0
            ? remote.widgetInstances.map((w) => ({
                  ...w,
                  size: tileSizes[w.screen]?.[w.id] || w.size,
              }))
            : fallback.widgetInstances;

    return {
        version: 1,
        updatedAt: remote.updatedAt,
        activeProfile,
        screenOrder: effectiveScreenOrder,
        screensConfig,
        settings: mergeSettingsWithDefaults(remote.settings),
        tileOrders:
            remote.tileOrders && typeof remote.tileOrders === 'object'
                ? remote.tileOrders
                : fallback.tileOrders,
        tileSizes,
        widgetInstances,
        todos: Array.isArray(remote.todos) ? remote.todos : fallback.todos,
        searchBangs: Array.isArray(remote.searchBangs) ? remote.searchBangs : fallback.searchBangs,
        directJumps: Array.isArray(remote.directJumps) ? remote.directJumps : fallback.directJumps,
        selectedTestament: remote.selectedTestament || fallback.selectedTestament,
        selectedBibleBookId: remote.selectedBibleBookId,
    };
}

export async function fetchDashboardState(
    signal?: AbortSignal,
): Promise<{
    serverProfile: AppProfile;
    initialized: boolean;
    state: PersistedDashboardState;
}> {
    const res = await fetch(stateUrl(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal,
    });
    if (!res.ok) {
        throw new Error(`HTTP ${res.status} beim Laden des Dashboard-Status`);
    }
    const payload = (await res.json()) as {
        serverProfile?: string;
        initialized?: boolean;
        state?: Partial<PersistedDashboardState> | null;
    };
    const serverProfile: AppProfile = payload.serverProfile === 'prod' ? 'prod' : 'demo';
    const initialized = Boolean(payload.initialized && payload.state);
    return {
        serverProfile,
        initialized,
        state: initialized
            ? normalizeHydratedState(payload.state, serverProfile)
            : buildPresetDashboardState(serverProfile),
    };
}

export async function saveDashboardState(
    state: PersistedDashboardState,
    options?: { keepalive?: boolean; signal?: AbortSignal },
): Promise<void> {
    const res = await fetch(stateUrl(), {
        method: 'PUT',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(state),
        keepalive: options?.keepalive,
        signal: options?.signal,
    });
    if (!res.ok) {
        let message = `HTTP ${res.status} beim Speichern`;
        try {
            const errBody = (await res.json()) as { error?: string };
            if (errBody?.error) message = errBody.error;
        } catch {
            // Ignore non-JSON error
        }
        throw new Error(message);
    }
}

export async function uploadDashboardWallpaper(file: File): Promise<string> {
    const res = await fetch(stateUrl('/wallpaper'), {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': file.type,
        },
        body: file,
    });

    if (!res.ok) {
        let message = 'Wallpaper konnte nicht hochgeladen werden.';
        try {
            const errBody = (await res.json()) as { error?: string };
            if (errBody?.error) message = errBody.error;
        } catch {
            // Ignore non-JSON error
        }
        throw new Error(message);
    }

    const data = (await res.json()) as { url?: string };
    if (!data?.url) {
        throw new Error('Server hat keine Bild-URL zurückgegeben.');
    }
    return data.url;
}

export interface BackupPreviewSummary {
    rawPayload: unknown;
    screenCount: number;
    widgetCount: number;
    embeddedWallpaperCount: number;
    activeProfile?: AppProfile;
    exportedAt?: string;
}

export function parseBackupFileText(text: string): BackupPreviewSummary {
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch {
        throw new Error('Die ausgewählte Datei enthält kein gültiges JSON.');
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Ungültige Backup-Datei: Objektstruktur erwartet.');
    }

    const record = parsed as Record<string, unknown>;
    let candidateState: Record<string, unknown> | null = null;
    let exportedAt: string | undefined;
    let embeddedWallpaperCount = 0;

    if (record.format === 'smart-local-dashboard-backup') {
        if (record.backupVersion !== 1) {
            throw new Error('Diese Backup-Version wird nicht unterstützt.');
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
        throw new Error('Ungültiges Backup-Format: Es wurden keine Dashboard-Daten gefunden.');
    }

    const activeProfile =
        candidateState.activeProfile === 'prod' || candidateState.activeProfile === 'demo'
            ? candidateState.activeProfile
            : undefined;

    return {
        rawPayload: parsed,
        screenCount: candidateState.screenOrder.length,
        widgetCount: candidateState.widgetInstances.length,
        embeddedWallpaperCount,
        activeProfile,
        exportedAt,
    };
}

export async function exportDashboardBackup(
    currentSnapshot: PersistedDashboardState,
): Promise<{ filename: string }> {
    // Persist latest in-memory snapshot so export always includes current dashboards & edits
    await saveDashboardState(currentSnapshot);

    const res = await fetch(stateUrl('/backup'), {
        method: 'GET',
        headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
        let message = 'Backup konnte nicht erstellt werden.';
        try {
            const errBody = (await res.json()) as { error?: string };
            if (errBody?.error) message = errBody.error;
        } catch {
            // Ignore non-JSON error
        }
        throw new Error(message);
    }

    const blob = await res.blob();
    const disposition = res.headers.get('content-disposition') || '';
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

    return { filename };
}

export async function importDashboardBackup(
    rawPayload: unknown,
    fallbackProfile: AppProfile,
): Promise<{ state: PersistedDashboardState; restoredWallpapers: number }> {
    const res = await fetch(stateUrl('/backup'), {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(rawPayload),
    });

    if (!res.ok) {
        let message = 'Backup konnte nicht importiert werden.';
        try {
            const errBody = (await res.json()) as { error?: string };
            if (errBody?.error) message = errBody.error;
        } catch {
            // Ignore non-JSON error
        }
        throw new Error(message);
    }

    const data = (await res.json()) as {
        state?: Partial<PersistedDashboardState>;
        restoredWallpapers?: number;
    };
    if (!data?.state) {
        throw new Error('Server hat keinen gültigen Backup-Zustand zurückgegeben.');
    }

    return {
        state: normalizeHydratedState(data.state, fallbackProfile),
        restoredWallpapers: Number(data.restoredWallpapers) || 0,
    };
}

