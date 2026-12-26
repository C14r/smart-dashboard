import { describe, expect, it } from 'vitest';
import {
    CURRENT_STATE_VERSION,
    OLDEST_MIGRATABLE_STATE_VERSION,
    STATE_MIGRATIONS,
    migrateState,
    validateMigrationRegistry,
    type StateMigration,
} from '../server/state/stateMigrations.ts';

describe('server/stateMigrations', () => {
    describe('STATE_MIGRATIONS registry integrity', () => {
        it('covers every step without gaps from OLDEST_MIGRATABLE_STATE_VERSION to CURRENT_STATE_VERSION', () => {
            expect(OLDEST_MIGRATABLE_STATE_VERSION).toBeLessThanOrEqual(CURRENT_STATE_VERSION);
            expect(() => validateMigrationRegistry()).not.toThrow();

            const stepMap = new Map(
                STATE_MIGRATIONS.map((migration) => [migration.fromVersion, migration]),
            );
            expect(stepMap.size).toBe(STATE_MIGRATIONS.length);

            for (
                let versionCursor = OLDEST_MIGRATABLE_STATE_VERSION;
                versionCursor < CURRENT_STATE_VERSION;
                versionCursor += 1
            ) {
                const step = stepMap.get(versionCursor);
                expect(step).toBeDefined();
                expect(step?.toVersion).toBe(versionCursor + 1);
            }
        });
    });

    describe('migrateState', () => {
        const sampleMigrations: StateMigration[] = [
            {
                fromVersion: 11,
                toVersion: 12,
                migrate: (rawState) => {
                    const trail = Array.isArray(rawState.trail) ? rawState.trail : [];
                    return {
                        ...rawState,
                        version: 12,
                        trail: [...trail, '11->12'],
                    };
                },
            },
            {
                fromVersion: 12,
                toVersion: 13,
                migrate: (rawState) => {
                    const trail = Array.isArray(rawState.trail) ? rawState.trail : [];
                    return {
                        ...rawState,
                        version: 13,
                        trail: [...trail, '12->13'],
                    };
                },
            },
        ];

        it('applies a multi-step migration chain (11 -> 12 -> 13) in ascending order', () => {
            const inputState = {
                version: 11,
                trail: [] as string[],
                screenOrder: ['main'],
            };

            const result = migrateState(inputState, {
                migrations: sampleMigrations,
                currentVersion: 13,
                oldestMigratableVersion: 11,
            });

            expect(result.outcome).toBe('migrated');
            if (result.outcome === 'migrated') {
                expect(result.fromVersion).toBe(11);
                expect(result.toVersion).toBe(13);
                expect(result.state.version).toBe(13);
                expect(result.state.trail).toEqual(['11->12', '12->13']);
            }
            expect(inputState.version).toBe(11);
            expect(inputState.trail).toEqual([]);
        });

        it('detects missing migration steps in the chain', () => {
            const incompleteMigrations: StateMigration[] = [
                {
                    fromVersion: 11,
                    toVersion: 12,
                    migrate: (rawState) => ({ ...rawState, version: 12 }),
                },
            ];

            expect(() =>
                migrateState(
                    { version: 11 },
                    {
                        migrations: incompleteMigrations,
                        currentVersion: 13,
                        oldestMigratableVersion: 11,
                    },
                ),
            ).toThrow(/12 to 13/);
        });

        it('rejects invalid step target versions and duplicate steps', () => {
            expect(() =>
                migrateState(
                    { version: 11 },
                    {
                        migrations: [
                            {
                                fromVersion: 11,
                                toVersion: 13,
                                migrate: (rawState) => rawState,
                            },
                        ],
                        currentVersion: 13,
                        oldestMigratableVersion: 11,
                    },
                ),
            ).toThrow(/expected 12/);

            expect(() =>
                migrateState(
                    { version: 11 },
                    {
                        migrations: [
                            { fromVersion: 11, toVersion: 12, migrate: (rawState) => rawState },
                            { fromVersion: 11, toVersion: 12, migrate: (rawState) => rawState },
                        ],
                        currentVersion: 12,
                        oldestMigratableVersion: 11,
                    },
                ),
            ).toThrow(/Duplicate/);
        });

        it('returns current when version matches currentVersion', () => {
            const inputState = { version: 13, screenOrder: ['main'] };
            const result = migrateState(inputState, {
                migrations: sampleMigrations,
                currentVersion: 13,
                oldestMigratableVersion: 11,
            });

            expect(result.outcome).toBe('current');
            if (result.outcome === 'current') {
                expect(result.fromVersion).toBe(13);
                expect(result.toVersion).toBe(13);
                expect(result.state).toBe(inputState);
            }
        });

        it('returns too-new without modifying state when version exceeds currentVersion', () => {
            const inputState = { version: 14, futureField: 'keep-me' };
            const result = migrateState(inputState, {
                migrations: sampleMigrations,
                currentVersion: 13,
                oldestMigratableVersion: 11,
            });

            expect(result).toEqual({
                outcome: 'too-new',
                foundVersion: 14,
                currentVersion: 13,
            });
            expect(inputState).toEqual({ version: 14, futureField: 'keep-me' });
        });

        it('returns discarded for missing, invalid, non-object, or too-old versions', () => {
            const options = {
                migrations: sampleMigrations,
                currentVersion: 13,
                oldestMigratableVersion: 11,
            };

            expect(migrateState(null, options).outcome).toBe('discarded');
            expect(migrateState([], options).outcome).toBe('discarded');
            expect(migrateState({}, options).outcome).toBe('discarded');
            expect(migrateState({ version: '11' }, options).outcome).toBe('discarded');
            expect(migrateState({ version: 0 }, options).outcome).toBe('discarded');
            expect(migrateState({ version: -2 }, options).outcome).toBe('discarded');
            expect(migrateState({ version: 11.5 }, options).outcome).toBe('discarded');
            expect(migrateState({ version: 10 }, options)).toMatchObject({
                outcome: 'discarded',
                foundVersion: 10,
            });
            expect(migrateState({ version: 9 }, options)).toMatchObject({
                outcome: 'discarded',
                foundVersion: 9,
            });
        });

        it('migrates v11 homelab & calendar:waste state through v12 to v13 core/docker/household without proxmox', () => {
            const legacyState = {
                version: 11,
                screenOrder: ['main', 'homelab'],
                screensConfig: {
                    main: { key: 'main', title: 'Smart Home' },
                    homelab: { key: 'homelab', title: 'Homelab & Netzwerk' },
                },
                tileOrders: {
                    main: ['w-waste'],
                    homelab: ['w-portainer', 'w-pve', 'w-uptime'],
                },
                tileSizes: {
                    main: { 'w-waste': '2x2' },
                    homelab: { 'w-portainer': '2x2', 'w-pve': '2x2', 'w-uptime': '2x1' },
                },
                widgetInstances: [
                    { id: 'w-portainer', type: 'homelab:portainer', screen: 'homelab' },
                    { id: 'w-stacks', type: 'homelab:portainer-stacks', screen: 'homelab' },
                    { id: 'w-host', type: 'homelab:portainer-host', screen: 'homelab' },
                    { id: 'w-pve', type: 'homelab:proxmox', screen: 'homelab' },
                    { id: 'w-uptime', type: 'homelab:uptime', screen: 'homelab' },
                    { id: 'w-ip', type: 'homelab:ip', screen: 'homelab' },
                    { id: 'w-waste', type: 'calendar:waste', screen: 'main' },
                    { id: 'w-link', type: 'dashboard', screen: 'main', detailValue: 'homelab' },
                ],
                directJumps: [
                    {
                        id: 'j-1',
                        prefix: '!hl',
                        title: 'Homelab',
                        targetType: 'dashboard',
                        target: 'homelab',
                    },
                ],
                settings: {
                    disabledPackages: ['homelab'],
                    network: {
                        portainerUrl: 'https://192.168.1.10:9443',
                        portainerAuthMode: 'apiKey',
                        portainerEndpointId: '2',
                        portainerConfirmActions: false,
                        pingSec: 30,
                        maskPublicIp: false,
                    },
                    calendar: {
                        caldavServer: 'https://cloud.example/dav',
                        wasteReminder: false,
                    },
                },
            };

            const result = migrateState(legacyState);
            expect(result.outcome).toBe('migrated');
            if (result.outcome !== 'migrated') {
                return;
            }

            expect(result.fromVersion).toBe(11);
            expect(result.toVersion).toBe(20);
            expect(result.state.screenOrder).toEqual(['main', 'docker']);
            expect((result.state.screensConfig as Record<string, unknown>).homelab).toBeUndefined();
            expect(
                (result.state.screensConfig as Record<string, { key: string; title: string }>)
                    .docker,
            ).toMatchObject({
                key: 'docker',
                title: 'Docker & Container',
            });
            expect((result.state.tileOrders as Record<string, string[]>).docker).toEqual([
                'w-portainer',
                'w-uptime',
            ]);
            expect((result.state.tileSizes as Record<string, unknown>).homelab).toBeUndefined();

            const migratedWidgets = result.state.widgetInstances as Array<{
                id: string;
                type: string;
                screen: string;
                detailValue?: string;
            }>;
            expect(
                migratedWidgets.map((widget) => [widget.id, widget.type, widget.screen]),
            ).toEqual([
                ['w-portainer', 'docker:containers', 'docker'],
                ['w-stacks', 'docker:stacks', 'docker'],
                ['w-host', 'docker:host', 'docker'],
                ['w-uptime', 'uptime', 'docker'],
                ['w-ip', 'ip', 'docker'],
                ['w-waste', 'household:waste', 'main'],
                ['w-link', 'dashboard', 'main'],
            ]);
            expect(migratedWidgets.find((widget) => widget.id === 'w-link')?.detailValue).toBe(
                'docker',
            );

            const migratedJumps = result.state.directJumps as Array<{ target: string }>;
            expect(migratedJumps[0].target).toBe('docker');

            const migratedSettings = result.state.settings as Record<string, unknown>;
            expect(migratedSettings.network).toBeUndefined();
            expect(migratedSettings.proxmox).toBeUndefined();
            expect(migratedSettings.disabledPackages).toEqual(['docker']);
            expect(migratedSettings.core).toEqual({ pingSec: 30, maskPublicIp: false });
            expect(migratedSettings.docker).toEqual({
                pollSec: 30,
                portainerUrl: 'https://192.168.1.10:9443',
                portainerAuthMode: 'apiKey',
                portainerEndpointId: '2',
                portainerConfirmActions: false,
            });
            expect(migratedSettings.calendar).toEqual({
                caldavServer: 'https://cloud.example/dav',
            });
            expect(migratedSettings.household).toEqual({ wasteReminder: false });
        });

        it('migrates v12 state to v13 by removing proxmox and simplifying default screen names', () => {
            const stateV12 = {
                version: 12,
                screenOrder: ['main', 'proxmox', 'news', 'finance', 'calendar', 'mail', 'shop'],
                screensConfig: {
                    main: { key: 'main', title: 'Smart Home' },
                    proxmox: { key: 'proxmox', title: 'Proxmox VE' },
                    news: {
                        key: 'news',
                        title: 'Nachrichten & Wissen',
                        description: 'Alle Widgets des Pakets Nachrichten & Wissen im Überblick',
                    },
                    finance: { key: 'finance', title: 'Finanzen & Kurse' },
                    calendar: { key: 'calendar', title: 'Kalender & Familie' },
                    mail: { key: 'mail', title: 'E-Mail (IMAP)' },
                    shop: { key: 'shop', title: 'Shopify Shop' },
                },
                tileOrders: {
                    main: ['w-clock', 'w-pve-main', 'm-nav-proxmox'],
                    proxmox: ['w-pve-1'],
                    news: ['w-rss'],
                },
                tileSizes: {
                    main: { 'w-clock': '2x1', 'w-pve-main': '2x2', 'm-nav-proxmox': '1x1' },
                    proxmox: { 'w-pve-1': '2x2' },
                    news: { 'w-rss': '3x4' },
                },
                widgetInstances: [
                    { id: 'w-clock', type: 'clock', screen: 'main' },
                    { id: 'w-pve-main', type: 'proxmox:host', screen: 'main' },
                    {
                        id: 'm-nav-proxmox',
                        type: 'dashboard',
                        screen: 'main',
                        detailValue: 'proxmox',
                    },
                    { id: 'w-pve-1', type: 'proxmox:host', screen: 'proxmox' },
                    { id: 'w-rss', type: 'news:rss', screen: 'news' },
                ],
                directJumps: [
                    {
                        id: 'j-pve',
                        prefix: '!pve',
                        title: 'Proxmox',
                        targetType: 'dashboard',
                        target: 'proxmox',
                    },
                    {
                        id: 'j-news',
                        prefix: '!news',
                        title: 'News',
                        targetType: 'dashboard',
                        target: 'news',
                    },
                ],
                settings: {
                    disabledPackages: ['proxmox', 'mail'],
                    proxmox: { pollSec: 15 },
                    core: { pingSec: 15, maskPublicIp: true },
                },
            };

            const result = migrateState(stateV12);
            expect(result.outcome).toBe('migrated');
            if (result.outcome !== 'migrated') {
                return;
            }

            expect(result.fromVersion).toBe(12);
            expect(result.toVersion).toBe(20);
            expect(result.state.screenOrder).toEqual([
                'main',
                'news',
                'finance',
                'calendar',
                'mail',
                'shop',
            ]);

            const screens = result.state.screensConfig as Record<
                string,
                { title: string; description?: string }
            >;
            expect(screens.proxmox).toBeUndefined();
            expect(screens.news.title).toBe('Nachrichten');
            expect(screens.news.description).toBe(
                'Alle Widgets des Pakets Nachrichten im Überblick',
            );
            expect(screens.finance.title).toBe('Finanzen');
            expect(screens.calendar.title).toBe('Kalender');
            expect(screens.mail.title).toBe('E-Mails');
            expect(screens.shop.title).toBe('Shopify');

            expect((result.state.tileOrders as Record<string, unknown>).proxmox).toBeUndefined();
            expect((result.state.tileOrders as Record<string, string[]>).main).toEqual(['w-clock']);
            expect((result.state.tileSizes as Record<string, unknown>).proxmox).toBeUndefined();
            expect((result.state.tileSizes as Record<string, Record<string, string>>).main).toEqual(
                {
                    'w-clock': '2x1',
                },
            );

            const widgets = result.state.widgetInstances as Array<{ id: string }>;
            expect(widgets.map((widget) => widget.id)).toEqual(['w-clock', 'w-rss']);

            const jumps = result.state.directJumps as Array<{ id: string }>;
            expect(jumps.map((jump) => jump.id)).toEqual(['j-news']);

            const settings = result.state.settings as Record<string, unknown>;
            expect(settings.proxmox).toBeUndefined();
            expect(settings.disabledPackages).toEqual(['mail']);
        });

        it('migrates v13 state to v14 by simplifying default sports screen names while preserving custom titles', () => {
            const stateV13 = {
                version: 13,
                screenOrder: ['main', 'sports'],
                screensConfig: {
                    main: { key: 'main', title: 'Smart Home' },
                    sports: {
                        key: 'sports',
                        title: 'Sport & Vereine',
                        description: 'Alle Widgets des Pakets Sport & Vereine im Überblick',
                    },
                },
            };

            const result = migrateState(stateV13);
            expect(result.outcome).toBe('migrated');
            if (result.outcome !== 'migrated') {
                return;
            }

            expect(result.fromVersion).toBe(13);
            expect(result.toVersion).toBe(20);
            const screens = result.state.screensConfig as Record<
                string,
                { title: string; description?: string }
            >;
            expect(screens.sports.title).toBe('Sport');
            expect(screens.sports.description).toBe('Alle Widgets des Pakets Sport im Überblick');

            const customStateV13 = {
                version: 13,
                screenOrder: ['main', 'sports'],
                screensConfig: {
                    main: { key: 'main', title: 'Smart Home' },
                    sports: {
                        key: 'sports',
                        title: 'Mein BVB Dashboard',
                        description: 'Eigene Beschreibung',
                    },
                },
            };
            const customResult = migrateState(customStateV13);
            expect(customResult.outcome).toBe('migrated');
            if (customResult.outcome === 'migrated') {
                const customScreens = customResult.state.screensConfig as Record<
                    string,
                    { title: string; description?: string }
                >;
                expect(customScreens.sports.title).toBe('Mein BVB Dashboard');
                expect(customScreens.sports.description).toBe('Eigene Beschreibung');
            }
        });

        it('migrates v14 mailShop IMAP settings to v15 settings.mail without dropping mailShop', () => {
            const stateV14 = {
                version: 14,
                settings: {
                    mailShop: {
                        imapHost: 'imap.custom-server.example',
                        imapPort: 143,
                        imapPollSec: 180,
                        shopifyDomain: 'shop.example.myshopify.com',
                        shopifyPollMin: 10,
                    },
                },
            };

            const result = migrateState(stateV14);
            expect(result.outcome).toBe('migrated');
            if (result.outcome !== 'migrated') {
                return;
            }

            expect(result.fromVersion).toBe(14);
            expect(result.toVersion).toBe(20);
            const settings = result.state.settings as Record<string, unknown>;
            expect(settings.mailShop).toEqual(stateV14.settings.mailShop);
            expect(settings.mail).toEqual({
                pollSec: 180,
                accounts: [
                    {
                        id: 'mail-migrated-1',
                        name: 'imap.custom-server.example',
                        color: 'blue',
                        enabled: false,
                        host: 'imap.custom-server.example',
                        port: 143,
                        security: 'starttls',
                        username: '',
                    },
                ],
            });
            expect(settings.shop).toEqual({
                storeDomain: 'shop.example.myshopify.com',
                apiVersion: '2025-01',
                pollMin: 10,
                lowStockThreshold: 5,
            });
        });

        it('migrates v15 mailShop Shopify settings to v16 settings.shop while keeping mailShop', () => {
            const stateV15 = {
                version: 15,
                settings: {
                    mailShop: {
                        shopifyDomain: 'legacy-brand.myshopify.com',
                        shopifyPollMin: 15,
                    },
                },
            };

            const result = migrateState(stateV15);
            expect(result.outcome).toBe('migrated');
            if (result.outcome !== 'migrated') {
                return;
            }

            expect(result.fromVersion).toBe(15);
            expect(result.toVersion).toBe(20);
            const settings = result.state.settings as Record<string, unknown>;
            expect(settings.mailShop).toEqual(stateV15.settings.mailShop);
            expect(settings.shop).toEqual({
                storeDomain: 'legacy-brand.myshopify.com',
                apiVersion: '2025-01',
                pollMin: 15,
                lowStockThreshold: 5,
            });

            const stateWithExistingShop = {
                version: 15,
                settings: {
                    mailShop: {
                        shopifyDomain: 'legacy-brand.myshopify.com',
                        shopifyPollMin: 15,
                    },
                    shop: {
                        storeDomain: 'active-store.myshopify.com',
                        apiVersion: '2025-04',
                        pollMin: 10,
                        lowStockThreshold: 8,
                        tokenPlaceholder: '{{secret:shop.adminToken}}',
                    },
                },
            };

            const preservedResult = migrateState(stateWithExistingShop);
            expect(preservedResult.outcome).toBe('migrated');
            if (preservedResult.outcome === 'migrated') {
                const preservedSettings = preservedResult.state.settings as Record<string, unknown>;
                expect(preservedSettings.shop).toEqual({
                    storeDomain: 'active-store.myshopify.com',
                    apiVersion: '2025-04',
                    pollMin: 10,
                    lowStockThreshold: 8,
                    tokenPlaceholder: '{{secret:shop.adminToken}}',
                });
            }
        });

        it('migrates v16 state losslessly to v17 for shopping list widget support', () => {
            const stateV16 = {
                version: 16,
                widgetInstances: [
                    {
                        id: 'w-existing',
                        type: 'household:waste',
                        screen: 'main',
                        title: 'Müllabholung',
                    },
                ],
                settings: {
                    household: {
                        wasteReminder: true,
                    },
                },
            };

            const result = migrateState(stateV16);
            expect(result.outcome).toBe('migrated');
            if (result.outcome !== 'migrated') {
                return;
            }
            expect(result.fromVersion).toBe(16);
            expect(result.toVersion).toBe(20);
            expect(result.state.widgetInstances).toEqual(stateV16.widgetInstances);
            expect(result.state.settings).toEqual(stateV16.settings);
        });

        it('migrates v17 state losslessly to v18 for meal planner widget support', () => {
            const stateV17 = {
                version: 17,
                widgetInstances: [
                    {
                        id: 'w-shop',
                        type: 'household:shopping',
                        screen: 'main',
                        title: 'Einkaufsliste',
                        shoppingItems: [{ id: 's-1', text: 'Milch', category: 'chilled', done: false }],
                    },
                ],
                settings: {
                    household: {
                        wasteReminder: true,
                    },
                },
            };

            const result = migrateState(stateV17);
            expect(result.outcome).toBe('migrated');
            if (result.outcome !== 'migrated') {
                return;
            }
            expect(result.fromVersion).toBe(17);
            expect(result.toVersion).toBe(20);
            expect(result.state.widgetInstances).toEqual(stateV17.widgetInstances);
            expect(result.state.settings).toEqual(stateV17.settings);
        });

        it('migrates v18 state losslessly to v19 for waste holiday region support', () => {
            const stateV18 = {
                version: 18,
                widgetInstances: [
                    {
                        id: 'w-waste',
                        type: 'household:waste',
                        screen: 'main',
                        title: 'Müllabholung',
                    },
                ],
                settings: {
                    household: {
                        wasteReminder: true,
                    },
                },
            };

            const result = migrateState(stateV18);
            expect(result.outcome).toBe('migrated');
            if (result.outcome !== 'migrated') {
                return;
            }
            expect(result.fromVersion).toBe(18);
            expect(result.toVersion).toBe(20);
            expect(result.state.widgetInstances).toEqual(stateV18.widgetInstances);
            expect(result.state.settings).toEqual(stateV18.settings);
        });

        it('migrates v19 state losslessly to v20 for timetable widget support', () => {
            const stateV19 = {
                version: 19,
                widgetInstances: [
                    {
                        id: 'w-waste',
                        type: 'household:waste',
                        screen: 'main',
                        title: 'Müllabholung',
                        wasteHolidayRegion: 'DE-BY',
                    },
                ],
                settings: {
                    household: {
                        wasteReminder: true,
                    },
                },
            };

            const result = migrateState(stateV19);
            expect(result.outcome).toBe('migrated');
            if (result.outcome !== 'migrated') {
                return;
            }
            expect(result.fromVersion).toBe(19);
            expect(result.toVersion).toBe(20);
            expect(result.state.widgetInstances).toEqual(stateV19.widgetInstances);
            expect(result.state.settings).toEqual(stateV19.settings);
        });
    });
});
