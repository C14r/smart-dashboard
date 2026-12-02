import {
    DEFAULT_DIRECT_JUMPS,
    DEFAULT_SCREENS_CONFIG,
    DEFAULT_SCREEN_ORDER,
    DEFAULT_SETTINGS,
    DEFAULT_TILE_ORDERS,
    DEFAULT_TODO_ITEMS,
    DEFAULT_WIDGET_INSTANCES,
    SEARCH_BANGS,
    VALID_ACCENT_PRESETS,
    WIDGET_DEFAULTS_MAP,
    WIDGET_PACKAGES,
    buildDefaultSizesForScreen,
    cloneDefaultOrders,
    cloneDefaultTileSizes,
    createInitialScreensConfig,
    createInitialWidgetInstances,
} from '@/services/api';
import { translate } from '@/i18n';
import { handleUnauthorizedResponse } from '@/services/authClient';
import { extractSecretPlaceholders } from '@/services/secretsClient';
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
    WidgetInstanceConfig,
} from '@/types/dashboard';

export type { PersistedDashboardState };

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
            hue: { ...DEFAULT_SETTINGS.hue },
            fritz: { ...DEFAULT_SETTINGS.fritz },
            weather: { ...DEFAULT_SETTINGS.weather },
            news: { ...DEFAULT_SETTINGS.news },
            network: { ...DEFAULT_SETTINGS.network },
            finance: { ...DEFAULT_SETTINGS.finance },
            sports: { ...DEFAULT_SETTINGS.sports },
            calendar: { ...DEFAULT_SETTINGS.calendar },
            mailShop: { ...DEFAULT_SETTINGS.mailShop },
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

    const knownPackageSlugs = new Set(WIDGET_PACKAGES.map((p) => p.slug));
    const disabledPackages = Array.isArray(partial.disabledPackages)
        ? Array.from(
              new Set(
                  partial.disabledPackages.filter(
                      (slug): slug is string =>
                          typeof slug === 'string' &&
                          slug !== 'core' &&
                          knownPackageSlugs.has(slug),
                  ),
              ),
          )
        : [...DEFAULT_SETTINGS.disabledPackages];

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
        hue: { ...DEFAULT_SETTINGS.hue, ...(partial.hue || {}) },
        fritz: { ...DEFAULT_SETTINGS.fritz, ...(partial.fritz || {}) },
        weather: { ...DEFAULT_SETTINGS.weather, ...(partial.weather || {}) },
        news: { ...DEFAULT_SETTINGS.news, ...(partial.news || {}) },
        network: { ...DEFAULT_SETTINGS.network, ...(partial.network || {}) },
        finance: { ...DEFAULT_SETTINGS.finance, ...(partial.finance || {}) },
        sports: { ...DEFAULT_SETTINGS.sports, ...(partial.sports || {}) },
        calendar: { ...DEFAULT_SETTINGS.calendar, ...(partial.calendar || {}) },
        mailShop: { ...DEFAULT_SETTINGS.mailShop, ...(partial.mailShop || {}) },
        packageConfigs: mergePackageConfigs(
            DEFAULT_SETTINGS.packageConfigs,
            partial.packageConfigs,
        ),
    };
}

export function buildPresetDashboardState(profile: AppProfile): PersistedDashboardState {
    if (profile === 'prod') {
        const productionWidgetIds = ['w-clock', 'w-weather', 'm-nav-settings'] as const;
        const productionWidgetSet = new Set<string>(productionWidgetIds);
        const productionWidgets = DEFAULT_WIDGET_INSTANCES.filter((w) => productionWidgetSet.has(w.id)).map(
            (w) => ({
                ...w,
                availableSizes: [...w.availableSizes],
            }),
        );
        const productionTileSizes: Record<string, TileSize> = {};
        for (const w of productionWidgets) {
            productionTileSizes[w.id] = w.size;
        }

        return {
            version: 11,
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
                main: productionWidgets.map((w) => w.id),
            },
            tileSizes: {
                main: productionTileSizes,
            },
            widgetInstances: productionWidgets,
            todos: [],
            searchBangs: SEARCH_BANGS.map((b) => ({ ...b })),
            directJumps: [],
        };
    }

    return {
        version: 11,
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

const LEGACY_REMOVED_SCREENS_V2 = new Set<string>(['bible', 'network', 'bookmarks']);

const LEGACY_CORE_DEFAULT_COLORS: Record<string, string[]> = {
    'w-clock': ['text-blue-500'],
    'm-stopwatch': ['text-blue-500'],
    'm-countdown': ['text-violet-500'],
    'm-todo': ['text-emerald-500'],
    'm-notes': ['text-amber-500'],
    'm-nav-network': ['text-blue-500', 'text-sky-500'],
    'm-nav-bookmarks': ['text-amber-500', 'text-indigo-500'],
    'm-nav-settings': ['text-slate-500'],
    'm-bm-tagesschau': ['text-blue-600 dark:text-blue-400', 'text-blue-500'],
    'm-darkmode': ['text-amber-500', 'text-slate-600 dark:text-slate-300'],
    'm-verse': ['text-amber-500'],
    'pkg-core-clock': ['text-blue-500'],
    'pkg-core-stopwatch': ['text-blue-500'],
    'pkg-core-countdown': ['text-violet-500'],
    'pkg-core-todo': ['text-emerald-500'],
    'pkg-core-notes': ['text-amber-500'],
    'pkg-core-bookmark': ['text-blue-600 dark:text-blue-400', 'text-blue-500'],
    'pkg-core-dashboard': ['text-indigo-500', 'text-blue-500'],
    'pkg-core-daily-verse': ['text-amber-500'],
    'pkg-news-daily-verse': ['text-amber-500'],
    'pkg-core-settings': ['text-slate-500'],
    'pkg-core-theme': ['text-amber-500'],
};

function remapLegacyScreenTarget(target: string | undefined): string | undefined {
    if (target === 'network') {return 'homelab';}
    if (target === 'bookmarks') {return 'core';}
    if (target === 'bible') {return 'main';}
    return target;
}

export function normalizeHydratedStateWithMeta(
    remote: Partial<PersistedDashboardState> | null | undefined,
    fallbackProfile: AppProfile = 'demo',
): { state: PersistedDashboardState; migrated: boolean } {
    const fallback = buildPresetDashboardState(fallbackProfile);
    if (!remote || typeof remote !== 'object') {
        return { state: fallback, migrated: false };
    }

    const activeProfile: AppProfile =
        remote.activeProfile === 'prod' || remote.activeProfile === 'demo'
            ? remote.activeProfile
            : fallbackProfile;

    const remoteVersion =
        remote.version === 11
            ? 11
            : remote.version === 10
              ? 10
              : remote.version === 9
                ? 9
                : remote.version === 8
                  ? 8
                  : remote.version === 7
                    ? 7
                    : remote.version === 6
                      ? 6
                      : remote.version === 5
                        ? 5
                        : remote.version === 4
                          ? 4
                          : remote.version === 3
                            ? 3
                            : remote.version === 2
                              ? 2
                              : 1;
    const shouldMigrateDemoV1ToV2 = remoteVersion < 2 && activeProfile === 'demo';
    const shouldMigrateToV3 = remoteVersion < 3;
    const shouldMigrateToV4 = remoteVersion < 4;
    const shouldMigrateToV5 = remoteVersion < 5;
    const shouldMigrateToV6 = remoteVersion < 6;
    const shouldMigrateToV7 = remoteVersion < 7;
    const shouldMigrateToV8 = remoteVersion < 8;
    const shouldMigrateToV9 = remoteVersion < 9;
    const shouldMigrateToV10 = remoteVersion < 10;
    const shouldMigrateToV11 = remoteVersion < 11;
    const shouldBumpVersion = remoteVersion < 11;

    const removedScreens = shouldMigrateDemoV1ToV2
        ? LEGACY_REMOVED_SCREENS_V2
        : new Set<string>(['bible']);

    const screensConfig: Record<ScreenKey, ScreenConfig> =
        remote.screensConfig && Object.keys(remote.screensConfig).length > 0
            ? Object.fromEntries(
                  Object.entries(remote.screensConfig)
                      .filter(([key]) => !removedScreens.has(key))
                      .map(([key, config]) => [key, { ...config }]),
              )
            : { ...fallback.screensConfig };

    const addedScreenKeys: ScreenKey[] = [];
    if (shouldMigrateDemoV1ToV2) {
        for (const defaultKey of DEFAULT_SCREEN_ORDER) {
            if (!screensConfig[defaultKey] && DEFAULT_SCREENS_CONFIG[defaultKey]) {
                screensConfig[defaultKey] = { ...DEFAULT_SCREENS_CONFIG[defaultKey] };
                addedScreenKeys.push(defaultKey);
            }
        }
    }

    const baseScreenOrder =
        Array.isArray(remote.screenOrder) && remote.screenOrder.length > 0
            ? remote.screenOrder.filter((k) => !removedScreens.has(k) && Boolean(screensConfig[k]))
            : [...fallback.screenOrder];

    const screenOrder = [...baseScreenOrder];
    if (shouldMigrateDemoV1ToV2) {
        for (const defaultKey of DEFAULT_SCREEN_ORDER) {
            if (screensConfig[defaultKey] && !screenOrder.includes(defaultKey)) {
                screenOrder.push(defaultKey);
            }
        }
    }

    const effectiveScreenOrder = screenOrder.length > 0 ? screenOrder : Object.keys(screensConfig);

    const tileOrders: Record<ScreenKey, string[]> =
        remote.tileOrders && typeof remote.tileOrders === 'object'
            ? Object.fromEntries(
                  Object.entries(remote.tileOrders)
                      .filter(([key]) => !removedScreens.has(key))
                      .map(([key, list]) => [key, Array.isArray(list) ? [...list] : []]),
              )
            : { ...fallback.tileOrders };

    const tileSizes: Record<ScreenKey, Record<string, TileSize>> =
        remote.tileSizes && typeof remote.tileSizes === 'object'
            ? Object.fromEntries(
                  Object.entries(remote.tileSizes)
                      .filter(([key]) => !removedScreens.has(key))
                      .map(([key, map]) => [key, map && typeof map === 'object' ? { ...map } : {}]),
              )
            : { ...fallback.tileSizes };

    for (const addedKey of addedScreenKeys) {
        tileOrders[addedKey] = [...(DEFAULT_TILE_ORDERS[addedKey] || [])];
        tileSizes[addedKey] = buildDefaultSizesForScreen(addedKey);
    }

    const existingWidgets: WidgetInstanceConfig[] =
        Array.isArray(remote.widgetInstances) && remote.widgetInstances.length > 0
            ? remote.widgetInstances
                  .filter(
                      (w) =>
                          !removedScreens.has(w.screen) &&
                          w.id !== 'm-nav-bible' &&
                          w.type !== 'bible:filter' &&
                          w.type !== 'bible:verse' &&
                          w.type !== 'bible:book',
                  )
                  .map((w) => {
                      const nextDetailValue =
                          shouldMigrateDemoV1ToV2 && w.type === 'dashboard'
                              ? remapLegacyScreenTarget(w.detailValue)
                              : w.detailValue;
                      const legacyColors = shouldMigrateToV3
                          ? LEGACY_CORE_DEFAULT_COLORS[w.id]
                          : undefined;
                      const defaultColor = WIDGET_DEFAULTS_MAP.get(w.id)?.iconColor;
                      const nextIconColor =
                          legacyColors &&
                          defaultColor &&
                          legacyColors.includes((w.iconColor || '').trim())
                              ? defaultColor
                              : w.iconColor;
                      return {
                          ...w,
                          type: w.type === 'bible:daily' ? 'daily-verse' : w.type,
                          iconColor: nextIconColor,
                          ...(nextDetailValue !== undefined ? { detailValue: nextDetailValue } : {}),
                          size: tileSizes[w.screen]?.[w.id] || w.size,
                      };
                  })
            : [...fallback.widgetInstances];

    const existingWidgetIds = new Set(existingWidgets.map((w) => w.id));
    const addedWidgets: WidgetInstanceConfig[] = [];
    if (addedScreenKeys.length > 0) {
        const addedScreenSet = new Set(addedScreenKeys);
        for (const def of DEFAULT_WIDGET_INSTANCES) {
            if (addedScreenSet.has(def.screen) && !existingWidgetIds.has(def.id)) {
                existingWidgetIds.add(def.id);
                addedWidgets.push({
                    ...def,
                    availableSizes: [...def.availableSizes],
                });
            }
        }
    }

    if (shouldMigrateToV4 && activeProfile === 'demo' && screensConfig.core) {
        const coreDividers: Array<{ id: string; beforeIds: string[] }> = [
            { id: 'pkg-core-div-system', beforeIds: ['pkg-core-settings', 'pkg-core-theme'] },
            { id: 'pkg-core-div-layout', beforeIds: ['pkg-core-empty', 'pkg-core-recessed'] },
        ];
        const nextCoreOrder = [...(tileOrders.core || [])];
        const nextCoreSizes: Record<string, TileSize> = { ...(tileSizes.core || {}) };

        for (const { id, beforeIds } of coreDividers) {
            const def = WIDGET_DEFAULTS_MAP.get(id);
            if (!def) {continue;}
            if (!existingWidgetIds.has(id)) {
                existingWidgetIds.add(id);
                addedWidgets.push({
                    ...def,
                    availableSizes: [...def.availableSizes],
                });
            }
            if (!nextCoreOrder.includes(id)) {
                const insertIndex = beforeIds
                    .map((targetId) => nextCoreOrder.indexOf(targetId))
                    .find((index) => index !== -1);
                if (insertIndex !== undefined && insertIndex >= 0) {
                    nextCoreOrder.splice(insertIndex, 0, id);
                } else {
                    nextCoreOrder.push(id);
                }
            }
            if (!nextCoreSizes[id]) {
                nextCoreSizes[id] = def.size;
            }
        }

        tileOrders.core = nextCoreOrder;
        tileSizes.core = nextCoreSizes;
    }

    if (shouldMigrateToV5) {
        const legacyCoreIndex = existingWidgets.findIndex(
            (w) => w.id === 'pkg-core-daily-verse' && w.screen === 'core',
        );
        const legacyCoreVerse = legacyCoreIndex !== -1 ? existingWidgets[legacyCoreIndex] : undefined;
        if (legacyCoreIndex !== -1) {
            existingWidgets.splice(legacyCoreIndex, 1);
            existingWidgetIds.delete('pkg-core-daily-verse');
        }
        if (Array.isArray(tileOrders.core)) {
            tileOrders.core = tileOrders.core.filter((id) => id !== 'pkg-core-daily-verse');
        }
        if (tileSizes.core && 'pkg-core-daily-verse' in tileSizes.core) {
            const nextCoreSizes = { ...tileSizes.core };
            delete nextCoreSizes['pkg-core-daily-verse'];
            tileSizes.core = nextCoreSizes;
        }

        const newsVerseId = 'pkg-news-daily-verse';
        const newsVerseDef = WIDGET_DEFAULTS_MAP.get(newsVerseId);
        if (activeProfile === 'demo' && screensConfig.news && newsVerseDef) {
            if (!existingWidgetIds.has(newsVerseId)) {
                existingWidgetIds.add(newsVerseId);
                addedWidgets.push({
                    ...newsVerseDef,
                    availableSizes: [...newsVerseDef.availableSizes],
                    ...(legacyCoreVerse
                        ? {
                              title: legacyCoreVerse.title,
                              icon: legacyCoreVerse.icon,
                              iconColor: legacyCoreVerse.iconColor,
                              visible: legacyCoreVerse.visible,
                              size: legacyCoreVerse.size,
                              ...(legacyCoreVerse.detailLabel
                                  ? { detailLabel: legacyCoreVerse.detailLabel }
                                  : {}),
                              ...(legacyCoreVerse.detailValue
                                  ? { detailValue: legacyCoreVerse.detailValue }
                                  : {}),
                              ...(legacyCoreVerse.config
                                  ? { config: { ...legacyCoreVerse.config } }
                                  : {}),
                          }
                        : {}),
                });
            }
            const nextNewsOrder = [...(tileOrders.news || [])];
            if (!nextNewsOrder.includes(newsVerseId)) {
                nextNewsOrder.push(newsVerseId);
            }
            tileOrders.news = nextNewsOrder;
            const nextNewsSizes: Record<string, TileSize> = { ...(tileSizes.news || {}) };
            if (!nextNewsSizes[newsVerseId]) {
                nextNewsSizes[newsVerseId] = legacyCoreVerse?.size || newsVerseDef.size;
            }
            tileSizes.news = nextNewsSizes;
        }
    }

    if (shouldMigrateToV6) {
        for (let index = 0; index < existingWidgets.length; index += 1) {
            const w = existingWidgets[index];
            if (
                w.type === 'news:wiki' &&
                (w.id === 'm-wiki' || w.id === 'pkg-news-news-wiki') &&
                (w.detailValue || '').trim() === 'Astrolabium'
            ) {
                existingWidgets[index] = { ...w, detailValue: '' };
            }
        }
    }

    if (shouldMigrateToV7 && activeProfile === 'demo' && screensConfig.core) {
        const coreNewWidgets = ['pkg-core-custom-api', 'pkg-core-webhook'] as const;
        const nextCoreOrder = [...(tileOrders.core || [])];
        const nextCoreSizes: Record<string, TileSize> = { ...(tileSizes.core || {}) };

        for (const id of coreNewWidgets) {
            const def = WIDGET_DEFAULTS_MAP.get(id);
            if (!def) {continue;}
            if (!existingWidgetIds.has(id)) {
                existingWidgetIds.add(id);
                addedWidgets.push({
                    ...def,
                    availableSizes: [...def.availableSizes],
                    ...(def.config ? { config: JSON.parse(JSON.stringify(def.config)) } : {}),
                });
            }
            if (!nextCoreOrder.includes(id)) {
                const divIndex = nextCoreOrder.indexOf('pkg-core-div-system');
                if (divIndex !== -1) {
                    nextCoreOrder.splice(divIndex, 0, id);
                } else {
                    nextCoreOrder.push(id);
                }
            }
            if (!nextCoreSizes[id]) {
                nextCoreSizes[id] = def.size;
            }
        }

        tileOrders.core = nextCoreOrder;
        tileSizes.core = nextCoreSizes;
    }

    if (shouldMigrateToV8 && activeProfile === 'demo') {
        for (let index = 0; index < existingWidgets.length; index += 1) {
            const w = existingWidgets[index];
            if (
                w.id === 'm-bm-tagesschau' &&
                w.type === 'bookmark' &&
                w.config?.statusCheck === undefined
            ) {
                existingWidgets[index] = {
                    ...w,
                    config: {
                        ...(w.config || {}),
                        statusCheck: true,
                        checkIntervalSec:
                            typeof w.config?.checkIntervalSec === 'number'
                                ? w.config.checkIntervalSec
                                : 60,
                    },
                };
            }
        }
    }

    if (shouldMigrateToV10 && activeProfile === 'demo' && screensConfig.core) {
        const hostInfoId = 'pkg-core-host-info';
        const hostInfoDef = WIDGET_DEFAULTS_MAP.get(hostInfoId);
        if (hostInfoDef) {
            const nextCoreOrder = [...(tileOrders.core || [])];
            const nextCoreSizes: Record<string, TileSize> = { ...(tileSizes.core || {}) };
            if (!existingWidgetIds.has(hostInfoId)) {
                existingWidgetIds.add(hostInfoId);
                addedWidgets.push({
                    ...hostInfoDef,
                    availableSizes: [...hostInfoDef.availableSizes],
                    ...(hostInfoDef.config
                        ? { config: JSON.parse(JSON.stringify(hostInfoDef.config)) }
                        : {}),
                });
            }
            if (!nextCoreOrder.includes(hostInfoId)) {
                const divIndex = nextCoreOrder.indexOf('pkg-core-div-layout');
                if (divIndex !== -1) {
                    nextCoreOrder.splice(divIndex, 0, hostInfoId);
                } else {
                    nextCoreOrder.push(hostInfoId);
                }
            }
            if (!nextCoreSizes[hostInfoId]) {
                nextCoreSizes[hostInfoId] = hostInfoDef.size;
            }
            tileOrders.core = nextCoreOrder;
            tileSizes.core = nextCoreSizes;
        }
    }

    if (shouldMigrateToV11 && activeProfile === 'demo' && screensConfig.news) {
        const newsWikiFeedIds = [
            'pkg-news-news-wiki-potd',
            'pkg-news-news-wiki-onthisday',
            'pkg-news-news-wiki-mostread',
            'pkg-news-news-wiki-news',
        ] as const;
        const nextNewsOrder = [...(tileOrders.news || [])];
        const nextNewsSizes: Record<string, TileSize> = { ...(tileSizes.news || {}) };

        for (const id of newsWikiFeedIds) {
            const def = WIDGET_DEFAULTS_MAP.get(id);
            if (!def) {continue;}
            if (!existingWidgetIds.has(id)) {
                existingWidgetIds.add(id);
                addedWidgets.push({
                    ...def,
                    availableSizes: [...def.availableSizes],
                    ...(def.config ? { config: JSON.parse(JSON.stringify(def.config)) } : {}),
                });
            }
            if (!nextNewsOrder.includes(id)) {
                const verseIndex = nextNewsOrder.indexOf('pkg-news-daily-verse');
                if (verseIndex !== -1) {
                    nextNewsOrder.splice(verseIndex, 0, id);
                } else {
                    nextNewsOrder.push(id);
                }
            }
            if (!nextNewsSizes[id]) {
                nextNewsSizes[id] = def.size;
            }
        }

        tileOrders.news = nextNewsOrder;
        tileSizes.news = nextNewsSizes;
    }

    const widgetInstances = [...existingWidgets, ...addedWidgets];

    const mergedSettings = mergeSettingsWithDefaults(remote.settings);
    if (shouldMigrateToV9) {
        const legacyPlaceholders = new Set([
            'Suche, ?Bang oder !Direktaufruf...',
            'Search, ?Bang or !Shortcut...',
        ]);
        if (legacyPlaceholders.has((mergedSettings.search.placeholder || '').trim())) {
            mergedSettings.search = {
                ...mergedSettings.search,
                placeholder: DEFAULT_SETTINGS.search.placeholder,
            };
        }
    }

    const defaultBangLookup = new Map(SEARCH_BANGS.map((b) => [b.prefix, b]));
    const searchBangs: SearchBang[] = Array.isArray(remote.searchBangs)
        ? remote.searchBangs.map((b) => {
              if (!shouldMigrateToV9) {return b;}
              const def = defaultBangLookup.get(b.prefix);
              if (!def) {return b;}
              return {
                  ...b,
                  ...(b.aliases === undefined && def.aliases ? { aliases: [...def.aliases] } : {}),
                  ...(b.baseUrl === undefined && def.baseUrl ? { baseUrl: def.baseUrl } : {}),
              };
          })
        : fallback.searchBangs;

    const defaultJumpLookup = new Map(DEFAULT_DIRECT_JUMPS.map((index) => [index.prefix, index]));
    const directJumps: DirectJump[] = Array.isArray(remote.directJumps)
        ? remote.directJumps.map((index) => {
              const remapped =
                  shouldMigrateDemoV1ToV2 && index.targetType === 'dashboard'
                      ? { ...index, target: remapLegacyScreenTarget(index.target) || index.target }
                      : index;
              if (!shouldMigrateToV9) {return remapped;}
              const def = defaultJumpLookup.get(remapped.prefix);
              if (!def) {return remapped;}
              return {
                  ...remapped,
                  ...(remapped.aliases === undefined && def.aliases
                      ? { aliases: [...def.aliases] }
                      : {}),
              };
          })
        : fallback.directJumps;

    const revision =
        typeof remote.revision === 'number' &&
        Number.isInteger(remote.revision) &&
        remote.revision >= 1
            ? remote.revision
            : undefined;

    return {
        migrated: shouldBumpVersion || addedScreenKeys.length > 0,
        state: {
            version: 11,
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
    remote: Partial<PersistedDashboardState> | null | undefined,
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
        state?: Partial<PersistedDashboardState> | null;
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
                state?: Partial<PersistedDashboardState>;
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
                    conflictBody.state.activeProfile === 'prod' ? 'prod' : 'demo';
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

    const activeProfile =
        candidateState.activeProfile === 'prod' || candidateState.activeProfile === 'demo'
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
        state?: Partial<PersistedDashboardState>;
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


