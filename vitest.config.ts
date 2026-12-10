import path from 'node:path';
import { defineConfig } from 'vitest/config';

const rootDirectory = import.meta.dirname;

// Tests that mock shared Node/server modules (dns, undici, server/security) run isolated
// so their module mocks stay cleanly scoped, while all other suites share workers (isolate: false).
const ISOLATED_TEST_FILES = [
    'tests/security.test.ts',
    'tests/httpUserAgent.test.ts',
    'tests/calendarMultiSource.test.ts',
    'tests/portainerServer.test.ts',
    'tests/demoModeAndFilters.test.ts',
];

export default defineConfig({
    resolve: {
        alias: {
            '@': path.resolve(rootDirectory, 'src'),
            '@smart-dashboard/sdk/server': path.resolve(rootDirectory, 'src/sdk/server.ts'),
            '@smart-dashboard/sdk': path.resolve(rootDirectory, 'src/sdk/index.ts'),
            'virtual:dashboard-plugins': path.resolve(
                rootDirectory,
                'tests/stubs/virtualDashboardPlugins.ts',
            ),
        },
    },
    test: {
        environment: 'node',
        clearMocks: true,
        restoreMocks: true,
        projects: [
            {
                extends: true,
                test: {
                    name: 'unit',
                    include: ['tests/**/*.test.ts'],
                    exclude: ISOLATED_TEST_FILES,
                    isolate: false,
                },
            },
            {
                extends: true,
                test: {
                    name: 'isolated',
                    include: ISOLATED_TEST_FILES,
                    isolate: true,
                },
            },
        ],
    },
});
