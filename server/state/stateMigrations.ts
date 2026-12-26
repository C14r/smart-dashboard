export const CURRENT_STATE_VERSION = 20 as const;
export const OLDEST_MIGRATABLE_STATE_VERSION = 11 as const;

export interface StateMigration {
    fromVersion: number;
    toVersion: number;
    migrate: (rawState: Record<string, unknown>) => Record<string, unknown>;
}

export interface MigrateStateOptions {
    migrations?: readonly StateMigration[];
    currentVersion?: number;
    oldestMigratableVersion?: number;
}

export type MigrationResult =
    | {
          outcome: 'current';
          state: Record<string, unknown>;
          fromVersion: number;
          toVersion: number;
      }
    | {
          outcome: 'migrated';
          state: Record<string, unknown>;
          fromVersion: number;
          toVersion: number;
      }
    | {
          outcome: 'discarded';
          reason: string;
          foundVersion: unknown;
      }
    | {
          outcome: 'too-new';
          foundVersion: number;
          currentVersion: number;
      };

export class StateVersionTooNewError extends Error {
    readonly foundVersion: number;
    readonly currentVersion: number;

    constructor(foundVersion: number, currentVersion: number) {
        super(
            `Dashboard-State hat Version ${foundVersion}, unterstützt wird maximal Version ${currentVersion}. Stammt der State von einer neueren Version (Image-Rollback)?`,
        );
        this.name = 'StateVersionTooNewError';
        this.foundVersion = foundVersion;
        this.currentVersion = currentVersion;
    }
}

const WIDGET_TYPE_MIGRATION_11_TO_12: Record<string, string> = {
    'homelab:portainer': 'docker:containers',
    'homelab:portainer-stacks': 'docker:stacks',
    'homelab:portainer-host': 'docker:host',
    'homelab:proxmox': 'proxmox:host',
    'homelab:uptime': 'uptime',
    'homelab:ip': 'ip',
    'calendar:waste': 'household:waste',
};

const PORTAINER_SETTING_KEYS = [
    'portainerUrl',
    'portainerAuthMode',
    'portainerUsername',
    'portainerApiKeyPlaceholder',
    'portainerPasswordPlaceholder',
    'portainerEndpointId',
    'portainerConfirmActions',
    'portainerAllowSelfSigned',
] as const;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function migrateScreenMapKey<T>(
    record: unknown,
    sourceKey: string,
    targetKey: string,
): Record<string, T> | undefined {
    if (!isPlainRecord(record)) {
        return undefined;
    }
    const nextRecord: Record<string, T> = {};
    for (const [entryKey, entryValue] of Object.entries(record)) {
        if (entryKey === sourceKey) {
            nextRecord[targetKey] = entryValue as T;
        } else {
            nextRecord[entryKey] = entryValue as T;
        }
    }
    return nextRecord;
}

const STATE_MIGRATION_11_TO_12: StateMigration = {
    fromVersion: 11,
    toVersion: 12,
    migrate(rawState) {
        const nextState: Record<string, unknown> = { ...rawState };

        const rawScreenOrder = Array.isArray(rawState.screenOrder) ? rawState.screenOrder : [];
        const rawScreensConfig = isPlainRecord(rawState.screensConfig)
            ? rawState.screensConfig
            : {};
        const hasHomelabScreen =
            rawScreenOrder.includes('homelab') || 'homelab' in rawScreensConfig;
        const hasDockerScreen = rawScreenOrder.includes('docker') || 'docker' in rawScreensConfig;
        const shouldRemapHomelabScreen = hasHomelabScreen && !hasDockerScreen;

        if (shouldRemapHomelabScreen) {
            if (Array.isArray(rawState.screenOrder)) {
                const remappedOrder: unknown[] = [];
                const seenScreens = new Set<string>();
                for (const screenKey of rawState.screenOrder) {
                    const resolvedKey = screenKey === 'homelab' ? 'docker' : screenKey;
                    if (typeof resolvedKey === 'string') {
                        if (seenScreens.has(resolvedKey)) {
                            continue;
                        }
                        seenScreens.add(resolvedKey);
                    }
                    remappedOrder.push(resolvedKey);
                }
                nextState.screenOrder = remappedOrder;
            }

            const nextScreensConfig: Record<string, unknown> = {};
            for (const [screenKey, screenValue] of Object.entries(rawScreensConfig)) {
                if (screenKey === 'homelab' && isPlainRecord(screenValue)) {
                    const nextScreenEntry: Record<string, unknown> = {
                        ...screenValue,
                        key: 'docker',
                    };
                    if (
                        nextScreenEntry.title === 'Homelab & Netzwerk' ||
                        nextScreenEntry.title === 'Homelab & Network' ||
                        nextScreenEntry.title === 'Homelab'
                    ) {
                        nextScreenEntry.title = 'Docker & Container';
                    }
                    nextScreensConfig.docker = nextScreenEntry;
                } else {
                    nextScreensConfig[screenKey] = screenValue;
                }
            }
            nextState.screensConfig = nextScreensConfig;

            const remappedTileOrders = migrateScreenMapKey<unknown>(
                rawState.tileOrders,
                'homelab',
                'docker',
            );
            if (remappedTileOrders) {
                nextState.tileOrders = remappedTileOrders;
            }

            const remappedTileSizes = migrateScreenMapKey<unknown>(
                rawState.tileSizes,
                'homelab',
                'docker',
            );
            if (remappedTileSizes) {
                nextState.tileSizes = remappedTileSizes;
            }
        }

        if (Array.isArray(rawState.widgetInstances)) {
            nextState.widgetInstances = rawState.widgetInstances.map((rawWidget) => {
                if (!isPlainRecord(rawWidget)) {
                    return rawWidget;
                }
                const widgetCopy: Record<string, unknown> = { ...rawWidget };
                const currentType = typeof widgetCopy.type === 'string' ? widgetCopy.type : '';
                if (currentType in WIDGET_TYPE_MIGRATION_11_TO_12) {
                    widgetCopy.type = WIDGET_TYPE_MIGRATION_11_TO_12[currentType];
                }
                if (shouldRemapHomelabScreen) {
                    if (widgetCopy.screen === 'homelab') {
                        widgetCopy.screen = 'docker';
                    }
                    if (widgetCopy.type === 'dashboard' && widgetCopy.detailValue === 'homelab') {
                        widgetCopy.detailValue = 'docker';
                    }
                }
                return widgetCopy;
            });
        }

        if (shouldRemapHomelabScreen && Array.isArray(rawState.directJumps)) {
            nextState.directJumps = rawState.directJumps.map((rawJump) => {
                if (!isPlainRecord(rawJump)) {
                    return rawJump;
                }
                if (rawJump.targetType === 'dashboard' && rawJump.target === 'homelab') {
                    return {
                        ...rawJump,
                        target: 'docker',
                    };
                }
                return rawJump;
            });
        }

        if (isPlainRecord(rawState.settings)) {
            const nextSettings: Record<string, unknown> = { ...rawState.settings };

            if (Array.isArray(nextSettings.disabledPackages)) {
                const remappedDisabled: string[] = [];
                const seenDisabled = new Set<string>();
                for (const item of nextSettings.disabledPackages) {
                    if (typeof item !== 'string') {
                        continue;
                    }
                    const targets = item === 'homelab' ? ['docker', 'proxmox'] : [item];
                    for (const targetSlug of targets) {
                        if (!seenDisabled.has(targetSlug)) {
                            seenDisabled.add(targetSlug);
                            remappedDisabled.push(targetSlug);
                        }
                    }
                }
                nextSettings.disabledPackages = remappedDisabled;
            }

            const legacyNetwork = isPlainRecord(nextSettings.network) ? nextSettings.network : null;
            const legacyPingSec =
                legacyNetwork &&
                typeof legacyNetwork.pingSec === 'number' &&
                Number.isFinite(legacyNetwork.pingSec)
                    ? legacyNetwork.pingSec
                    : 15;
            const legacyMaskPublicIp =
                legacyNetwork && typeof legacyNetwork.maskPublicIp === 'boolean'
                    ? legacyNetwork.maskPublicIp
                    : true;

            const existingCore = isPlainRecord(nextSettings.core) ? nextSettings.core : {};
            nextSettings.core = {
                pingSec: legacyPingSec,
                maskPublicIp: legacyMaskPublicIp,
                ...existingCore,
            };

            const existingDocker = isPlainRecord(nextSettings.docker) ? nextSettings.docker : {};
            const migratedDocker: Record<string, unknown> = {
                pollSec: legacyPingSec,
            };
            if (legacyNetwork) {
                for (const portainerKey of PORTAINER_SETTING_KEYS) {
                    if (
                        portainerKey in legacyNetwork &&
                        legacyNetwork[portainerKey] !== undefined
                    ) {
                        migratedDocker[portainerKey] = legacyNetwork[portainerKey];
                    }
                }
            }
            nextSettings.docker = {
                ...migratedDocker,
                ...existingDocker,
            };

            const existingProxmox = isPlainRecord(nextSettings.proxmox) ? nextSettings.proxmox : {};
            nextSettings.proxmox = {
                pollSec: legacyPingSec,
                ...existingProxmox,
            };

            delete nextSettings.network;

            const existingCalendar = isPlainRecord(nextSettings.calendar)
                ? { ...nextSettings.calendar }
                : null;
            const legacyWasteReminder =
                existingCalendar && typeof existingCalendar.wasteReminder === 'boolean'
                    ? existingCalendar.wasteReminder
                    : true;
            if (existingCalendar) {
                delete existingCalendar.wasteReminder;
                nextSettings.calendar = existingCalendar;
            }

            const existingHousehold = isPlainRecord(nextSettings.household)
                ? nextSettings.household
                : {};
            nextSettings.household = {
                wasteReminder: legacyWasteReminder,
                ...existingHousehold,
            };

            nextState.settings = nextSettings;
        }

        return nextState;
    },
};

const REMOVED_PROXMOX_SCREEN_PREFIX = 'show-proxmox-';

const LEGACY_SCREEN_TITLE_MIGRATIONS: Record<string, Record<string, string>> = {
    news: {
        'Nachrichten & Wissen': 'Nachrichten',
        'News & Knowledge': 'News',
    },
    finance: {
        'Finanzen & Kurse': 'Finanzen',
        'Finance & Markets': 'Finance',
    },
    calendar: {
        'Kalender & Familie': 'Kalender',
        'Calendar & Family': 'Calendar',
    },
    mail: {
        'E-Mail (IMAP)': 'E-Mails',
        'Email (IMAP)': 'Emails',
    },
    shop: {
        'Shopify Shop': 'Shopify',
        'Shopify Store': 'Shopify',
    },
};

const LEGACY_SCREEN_DESCRIPTION_MIGRATIONS: Record<string, Record<string, string>> = {
    news: {
        'Alle Widgets des Pakets Nachrichten & Wissen im Überblick':
            'Alle Widgets des Pakets Nachrichten im Überblick',
        'Overview of all widgets in the News & Knowledge package':
            'Overview of all widgets in the News package',
    },
    finance: {
        'Alle Widgets des Pakets Finanzen & Kurse im Überblick':
            'Alle Widgets des Pakets Finanzen im Überblick',
        'Overview of all widgets in the Finance & Markets package':
            'Overview of all widgets in the Finance package',
    },
    calendar: {
        'Alle Widgets des Pakets Kalender & Familie im Überblick':
            'Alle Widgets des Pakets Kalender im Überblick',
        'Overview of all widgets in the Calendar & Family package':
            'Overview of all widgets in the Calendar package',
    },
    mail: {
        'Alle Widgets des Pakets E-Mail (IMAP) im Überblick':
            'Alle Widgets des Pakets E-Mails im Überblick',
        'Overview of all widgets in the Email (IMAP) package':
            'Overview of all widgets in the Emails package',
    },
    shop: {
        'Alle Widgets des Pakets Shopify Shop im Überblick':
            'Alle Widgets des Pakets Shopify im Überblick',
        'Overview of all widgets in the Shopify Store package':
            'Overview of all widgets in the Shopify package',
    },
};

function isRemovedProxmoxScreenKey(screenKey: string): boolean {
    return screenKey === 'proxmox' || screenKey.startsWith(REMOVED_PROXMOX_SCREEN_PREFIX);
}

const STATE_MIGRATION_12_TO_13: StateMigration = {
    fromVersion: 12,
    toVersion: 13,
    migrate(rawState) {
        const nextState: Record<string, unknown> = { ...rawState };
        const removedWidgetIds = new Set<string>();

        if (Array.isArray(rawState.screenOrder)) {
            const filteredOrder = rawState.screenOrder.filter(
                (screenKey) =>
                    typeof screenKey !== 'string' || !isRemovedProxmoxScreenKey(screenKey),
            );
            nextState.screenOrder = filteredOrder;
        }

        if (isPlainRecord(rawState.screensConfig)) {
            const nextScreensConfig: Record<string, unknown> = {};
            for (const [screenKey, screenValue] of Object.entries(rawState.screensConfig)) {
                if (isRemovedProxmoxScreenKey(screenKey)) {
                    continue;
                }
                if (!isPlainRecord(screenValue)) {
                    nextScreensConfig[screenKey] = screenValue;
                    continue;
                }
                const nextScreenEntry: Record<string, unknown> = { ...screenValue };
                const titleMap = LEGACY_SCREEN_TITLE_MIGRATIONS[screenKey];
                if (
                    titleMap &&
                    typeof nextScreenEntry.title === 'string' &&
                    nextScreenEntry.title in titleMap
                ) {
                    nextScreenEntry.title = titleMap[nextScreenEntry.title];
                }
                const descriptionMap = LEGACY_SCREEN_DESCRIPTION_MIGRATIONS[screenKey];
                if (
                    descriptionMap &&
                    typeof nextScreenEntry.description === 'string' &&
                    nextScreenEntry.description in descriptionMap
                ) {
                    nextScreenEntry.description = descriptionMap[nextScreenEntry.description];
                }
                nextScreensConfig[screenKey] = nextScreenEntry;
            }
            nextState.screensConfig = nextScreensConfig;
        }

        if (Array.isArray(rawState.widgetInstances)) {
            nextState.widgetInstances = rawState.widgetInstances.filter((rawWidget) => {
                if (!isPlainRecord(rawWidget)) {
                    return true;
                }
                const widgetId = typeof rawWidget.id === 'string' ? rawWidget.id : '';
                const widgetType = typeof rawWidget.type === 'string' ? rawWidget.type : '';
                const widgetScreen = typeof rawWidget.screen === 'string' ? rawWidget.screen : '';
                const detailValue =
                    typeof rawWidget.detailValue === 'string' ? rawWidget.detailValue : '';

                const shouldRemove =
                    widgetType === 'proxmox:host' ||
                    widgetType === 'homelab:proxmox' ||
                    isRemovedProxmoxScreenKey(widgetScreen) ||
                    (widgetType === 'dashboard' && isRemovedProxmoxScreenKey(detailValue)) ||
                    widgetId === 'm-nav-proxmox' ||
                    widgetId === 'show-sec-proxmox';

                if (shouldRemove && widgetId) {
                    removedWidgetIds.add(widgetId);
                }
                return !shouldRemove;
            });
        }

        if (isPlainRecord(rawState.tileOrders)) {
            const nextTileOrders: Record<string, unknown> = {};
            for (const [screenKey, list] of Object.entries(rawState.tileOrders)) {
                if (isRemovedProxmoxScreenKey(screenKey)) {
                    continue;
                }
                if (Array.isArray(list)) {
                    nextTileOrders[screenKey] = list.filter(
                        (widgetId) =>
                            typeof widgetId !== 'string' || !removedWidgetIds.has(widgetId),
                    );
                } else {
                    nextTileOrders[screenKey] = list;
                }
            }
            nextState.tileOrders = nextTileOrders;
        }

        if (isPlainRecord(rawState.tileSizes)) {
            const nextTileSizes: Record<string, unknown> = {};
            for (const [screenKey, sizeMap] of Object.entries(rawState.tileSizes)) {
                if (isRemovedProxmoxScreenKey(screenKey)) {
                    continue;
                }
                if (isPlainRecord(sizeMap)) {
                    const nextSizeMap: Record<string, unknown> = {};
                    for (const [widgetId, sizeValue] of Object.entries(sizeMap)) {
                        if (!removedWidgetIds.has(widgetId)) {
                            nextSizeMap[widgetId] = sizeValue;
                        }
                    }
                    nextTileSizes[screenKey] = nextSizeMap;
                } else {
                    nextTileSizes[screenKey] = sizeMap;
                }
            }
            nextState.tileSizes = nextTileSizes;
        }

        if (Array.isArray(rawState.directJumps)) {
            nextState.directJumps = rawState.directJumps.filter((rawJump) => {
                if (!isPlainRecord(rawJump)) {
                    return true;
                }
                return !(
                    rawJump.targetType === 'dashboard' &&
                    typeof rawJump.target === 'string' &&
                    isRemovedProxmoxScreenKey(rawJump.target)
                );
            });
        }

        if (isPlainRecord(rawState.settings)) {
            const nextSettings: Record<string, unknown> = { ...rawState.settings };
            if (Array.isArray(nextSettings.disabledPackages)) {
                nextSettings.disabledPackages = nextSettings.disabledPackages.filter(
                    (slug) => slug !== 'proxmox',
                );
            }
            delete nextSettings.proxmox;
            nextState.settings = nextSettings;
        }

        return nextState;
    },
};

const LEGACY_SPORTS_SCREEN_TITLES: Record<string, string> = {
    'Sport & Vereine': 'Sport',
    'Sports & Clubs': 'Sports',
};

const LEGACY_SPORTS_SCREEN_DESCRIPTIONS: Record<string, string> = {
    'Alle Widgets des Pakets Sport & Vereine im Überblick':
        'Alle Widgets des Pakets Sport im Überblick',
    'Overview of all widgets in the Sports & Clubs package':
        'Overview of all widgets in the Sports package',
};

const STATE_MIGRATION_13_TO_14: StateMigration = {
    fromVersion: 13,
    toVersion: 14,
    migrate(rawState) {
        const nextState: Record<string, unknown> = { ...rawState };

        if (isPlainRecord(rawState.screensConfig) && isPlainRecord(rawState.screensConfig.sports)) {
            const sportsScreen = { ...rawState.screensConfig.sports };
            if (
                typeof sportsScreen.title === 'string' &&
                sportsScreen.title in LEGACY_SPORTS_SCREEN_TITLES
            ) {
                sportsScreen.title = LEGACY_SPORTS_SCREEN_TITLES[sportsScreen.title];
            }
            if (
                typeof sportsScreen.description === 'string' &&
                sportsScreen.description in LEGACY_SPORTS_SCREEN_DESCRIPTIONS
            ) {
                sportsScreen.description =
                    LEGACY_SPORTS_SCREEN_DESCRIPTIONS[sportsScreen.description];
            }
            nextState.screensConfig = {
                ...rawState.screensConfig,
                sports: sportsScreen,
            };
        }

        return nextState;
    },
};

const STATE_MIGRATION_14_TO_15: StateMigration = {
    fromVersion: 14,
    toVersion: 15,
    migrate(rawState) {
        const nextState: Record<string, unknown> = { ...rawState };

        if (isPlainRecord(rawState.settings)) {
            const nextSettings: Record<string, unknown> = { ...rawState.settings };
            const existingMail = isPlainRecord(nextSettings.mail) ? nextSettings.mail : {};
            const legacyMailShop = isPlainRecord(nextSettings.mailShop)
                ? nextSettings.mailShop
                : null;

            const legacyPollSec =
                legacyMailShop &&
                typeof legacyMailShop.imapPollSec === 'number' &&
                Number.isFinite(legacyMailShop.imapPollSec)
                    ? Math.max(30, Math.min(900, Math.round(legacyMailShop.imapPollSec)))
                    : 60;

            const existingAccounts = Array.isArray(existingMail.accounts)
                ? existingMail.accounts
                : [];

            let migratedAccounts = existingAccounts;
            if (migratedAccounts.length === 0 && legacyMailShop) {
                const legacyHost =
                    typeof legacyMailShop.imapHost === 'string'
                        ? legacyMailShop.imapHost.trim()
                        : '';
                const legacyPort =
                    typeof legacyMailShop.imapPort === 'number' &&
                    Number.isFinite(legacyMailShop.imapPort)
                        ? Math.max(1, Math.min(65535, Math.round(legacyMailShop.imapPort)))
                        : 993;

                if (legacyHost && legacyHost !== 'imap.ionos.de') {
                    migratedAccounts = [
                        {
                            id: 'mail-migrated-1',
                            name: legacyHost,
                            color: 'blue',
                            enabled: false,
                            host: legacyHost,
                            port: legacyPort,
                            security: legacyPort === 143 ? 'starttls' : 'tls',
                            username: '',
                        },
                    ];
                }
            }

            nextSettings.mail = {
                pollSec:
                    typeof existingMail.pollSec === 'number' &&
                    Number.isFinite(existingMail.pollSec)
                        ? Math.max(30, Math.min(900, Math.round(existingMail.pollSec)))
                        : legacyPollSec,
                accounts: migratedAccounts,
            };

            nextState.settings = nextSettings;
        }

        return nextState;
    },
};

const STATE_MIGRATION_15_TO_16: StateMigration = {
    fromVersion: 15,
    toVersion: 16,
    migrate(rawState) {
        const nextState: Record<string, unknown> = { ...rawState };

        if (isPlainRecord(rawState.settings)) {
            const nextSettings: Record<string, unknown> = { ...rawState.settings };
            const existingShop = isPlainRecord(nextSettings.shop) ? nextSettings.shop : {};
            const legacyMailShop = isPlainRecord(nextSettings.mailShop)
                ? nextSettings.mailShop
                : null;

            const legacyDomain =
                legacyMailShop && typeof legacyMailShop.shopifyDomain === 'string'
                    ? legacyMailShop.shopifyDomain.trim()
                    : '';
            const existingDomain =
                typeof existingShop.storeDomain === 'string' ? existingShop.storeDomain.trim() : '';

            const legacyPollMin =
                legacyMailShop &&
                typeof legacyMailShop.shopifyPollMin === 'number' &&
                Number.isFinite(legacyMailShop.shopifyPollMin)
                    ? Math.max(1, Math.min(60, Math.round(legacyMailShop.shopifyPollMin)))
                    : 5;
            const existingPollMin =
                typeof existingShop.pollMin === 'number' && Number.isFinite(existingShop.pollMin)
                    ? Math.max(1, Math.min(60, Math.round(existingShop.pollMin)))
                    : legacyPollMin;

            const existingApiVersion =
                typeof existingShop.apiVersion === 'string' && existingShop.apiVersion.trim()
                    ? existingShop.apiVersion.trim()
                    : '2025-01';

            const existingThreshold =
                typeof existingShop.lowStockThreshold === 'number' &&
                Number.isFinite(existingShop.lowStockThreshold)
                    ? Math.max(1, Math.min(500, Math.round(existingShop.lowStockThreshold)))
                    : 5;

            const migratedShop: Record<string, unknown> = {
                storeDomain: existingDomain || legacyDomain || 'mein-shop.myshopify.com',
                apiVersion: existingApiVersion,
                pollMin: existingPollMin,
                lowStockThreshold: existingThreshold,
            };

            if (
                typeof existingShop.tokenPlaceholder === 'string' &&
                existingShop.tokenPlaceholder.trim()
            ) {
                migratedShop.tokenPlaceholder = existingShop.tokenPlaceholder.trim();
            }

            nextSettings.shop = migratedShop;
            nextState.settings = nextSettings;
        }

        return nextState;
    },
};

const STATE_MIGRATION_16_TO_17: StateMigration = {
    fromVersion: 16,
    toVersion: 17,
    migrate(rawState) {
        return { ...rawState };
    },
};

const STATE_MIGRATION_17_TO_18: StateMigration = {
    fromVersion: 17,
    toVersion: 18,
    migrate(rawState) {
        return { ...rawState };
    },
};

const STATE_MIGRATION_18_TO_19: StateMigration = {
    fromVersion: 18,
    toVersion: 19,
    migrate(rawState) {
        return { ...rawState };
    },
};

const STATE_MIGRATION_19_TO_20: StateMigration = {
    fromVersion: 19,
    toVersion: 20,
    migrate(rawState) {
        return { ...rawState };
    },
};

export const STATE_MIGRATIONS: readonly StateMigration[] = [
    STATE_MIGRATION_11_TO_12,
    STATE_MIGRATION_12_TO_13,
    STATE_MIGRATION_13_TO_14,
    STATE_MIGRATION_14_TO_15,
    STATE_MIGRATION_15_TO_16,
    STATE_MIGRATION_16_TO_17,
    STATE_MIGRATION_17_TO_18,
    STATE_MIGRATION_18_TO_19,
    STATE_MIGRATION_19_TO_20,
];

function buildMigrationStepMap(migrations: readonly StateMigration[]): Map<number, StateMigration> {
    const stepMap = new Map<number, StateMigration>();

    for (const migration of migrations) {
        if (!Number.isInteger(migration.fromVersion) || migration.fromVersion < 1) {
            throw new Error(
                `Invalid state migration fromVersion: ${String(migration.fromVersion)}.`,
            );
        }
        if (migration.toVersion !== migration.fromVersion + 1) {
            throw new Error(
                `Invalid state migration target version for v${migration.fromVersion}: expected ${migration.fromVersion + 1}, got ${String(migration.toVersion)}.`,
            );
        }
        if (stepMap.has(migration.fromVersion)) {
            throw new Error(
                `Duplicate state migration registered for version ${migration.fromVersion}.`,
            );
        }
        stepMap.set(migration.fromVersion, migration);
    }

    return stepMap;
}

export function validateMigrationRegistry(options?: MigrateStateOptions): void {
    const currentVersion = options?.currentVersion ?? CURRENT_STATE_VERSION;
    const oldestMigratableVersion =
        options?.oldestMigratableVersion ?? OLDEST_MIGRATABLE_STATE_VERSION;
    const migrations = options?.migrations ?? STATE_MIGRATIONS;

    if (!Number.isInteger(currentVersion) || currentVersion < 1) {
        throw new Error(`Invalid currentVersion: ${String(currentVersion)}.`);
    }
    if (!Number.isInteger(oldestMigratableVersion) || oldestMigratableVersion < 1) {
        throw new Error(`Invalid oldestMigratableVersion: ${String(oldestMigratableVersion)}.`);
    }
    if (oldestMigratableVersion > currentVersion) {
        throw new Error(
            `oldestMigratableVersion (${oldestMigratableVersion}) cannot exceed currentVersion (${currentVersion}).`,
        );
    }

    const stepMap = buildMigrationStepMap(migrations);

    for (
        let versionCursor = oldestMigratableVersion;
        versionCursor < currentVersion;
        versionCursor += 1
    ) {
        if (!stepMap.has(versionCursor)) {
            throw new Error(
                `Missing state migration step from version ${versionCursor} to ${versionCursor + 1}.`,
            );
        }
    }

    for (const fromVersion of stepMap.keys()) {
        if (fromVersion < oldestMigratableVersion || fromVersion >= currentVersion) {
            throw new Error(
                `Unexpected state migration step from version ${fromVersion} outside [${oldestMigratableVersion}, ${currentVersion - 1}].`,
            );
        }
    }
}

export function migrateState(rawState: unknown, options?: MigrateStateOptions): MigrationResult {
    const currentVersion = options?.currentVersion ?? CURRENT_STATE_VERSION;
    const oldestMigratableVersion =
        options?.oldestMigratableVersion ?? OLDEST_MIGRATABLE_STATE_VERSION;
    const migrations = options?.migrations ?? STATE_MIGRATIONS;

    if (oldestMigratableVersion > currentVersion) {
        throw new Error(
            `oldestMigratableVersion (${oldestMigratableVersion}) cannot exceed currentVersion (${currentVersion}).`,
        );
    }

    if (!isPlainRecord(rawState)) {
        return {
            outcome: 'discarded',
            reason: 'Dashboard state payload is not a JSON object.',
            foundVersion: undefined,
        };
    }

    const rawVersion = rawState.version;
    if (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 1) {
        return {
            outcome: 'discarded',
            reason: `Missing or invalid state version (${String(rawVersion)}).`,
            foundVersion: rawVersion,
        };
    }

    if (rawVersion < oldestMigratableVersion) {
        return {
            outcome: 'discarded',
            reason: `State version ${rawVersion} is below oldest migratable version ${oldestMigratableVersion}.`,
            foundVersion: rawVersion,
        };
    }

    if (rawVersion > currentVersion) {
        return {
            outcome: 'too-new',
            foundVersion: rawVersion,
            currentVersion,
        };
    }

    if (rawVersion === currentVersion) {
        return {
            outcome: 'current',
            state: rawState,
            fromVersion: rawVersion,
            toVersion: currentVersion,
        };
    }

    const stepMap = buildMigrationStepMap(migrations);
    let workingState = structuredClone(rawState);

    for (let versionCursor = rawVersion; versionCursor < currentVersion; versionCursor += 1) {
        const step = stepMap.get(versionCursor);
        if (!step) {
            throw new Error(
                `Missing state migration step from version ${versionCursor} to ${versionCursor + 1}.`,
            );
        }

        const nextState = step.migrate(workingState);
        if (!isPlainRecord(nextState)) {
            throw new Error(
                `State migration ${step.fromVersion} -> ${step.toVersion} must return a plain object.`,
            );
        }

        workingState = {
            ...nextState,
            version: step.toVersion,
        };
    }

    return {
        outcome: 'migrated',
        state: workingState,
        fromVersion: rawVersion,
        toVersion: currentVersion,
    };
}
