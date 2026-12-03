import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'src'),
            '@smart-dashboard/sdk/server': path.resolve(__dirname, 'src/sdk/server.ts'),
            '@smart-dashboard/sdk': path.resolve(__dirname, 'src/sdk/index.ts'),
            'virtual:dashboard-plugins': path.resolve(
                __dirname,
                'tests/stubs/virtualDashboardPlugins.ts',
            ),
        },
    },
    test: {
        environment: 'node',
        include: ['tests/**/*.test.ts'],
        clearMocks: true,
        restoreMocks: true,
    },
});
