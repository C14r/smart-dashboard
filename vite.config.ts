import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { dashboardPluginsVitePlugin } from './vite-plugin-dashboard-plugins.ts';

export default defineConfig(() => {
    const rootDirectory = import.meta.dirname;
    const packageJson = JSON.parse(
        fs.readFileSync(path.resolve(rootDirectory, 'package.json'), 'utf8'),
    ) as { version?: string };
    const appVersion = packageJson.version || '1.0.0';

    return {
        define: {
            __APP_VERSION__: JSON.stringify(appVersion),
        },
        plugins: [
            {
                name: 'strip-phosphor-legacy-fonts',
                enforce: 'pre',
                transform(code: string, id: string) {
                    if (!id.includes('@phosphor-icons/web') || !id.endsWith('.css')) {
                        return null;
                    }
                    const updated = code.replace(
                        /src:\s*url\((["']\.\/[^"']+\.woff2["'])\)\s*format\(["']woff2["']\)\s*,[\s\S]*?format\(["']svg["']\);/m,
                        'src: url($1) format("woff2");',
                    );
                    return updated === code ? null : { code: updated, map: null };
                },
            },
            react(),
            tailwindcss(),
            dashboardPluginsVitePlugin(),
            VitePWA({
                registerType: 'autoUpdate',
                includeAssets: [
                    'icon.svg',
                    'apple-touch-icon.png',
                    'pwa-192x192.png',
                    'pwa-512x512.png',
                    'pwa-maskable-512x512.png',
                ],
                manifest: {
                    id: '/',
                    name: 'Smart Dashboard',
                    short_name: 'SmartDash',
                    description:
                        'Modulares lokales Startseiten- und Homelab-Dashboard mit Widgets, Suche und Server-Persistenz.',
                    theme_color: '#090D16',
                    background_color: '#090D16',
                    display: 'standalone',
                    start_url: '/',
                    scope: '/',
                    lang: 'de',
                    icons: [
                        {
                            src: '/pwa-192x192.png',
                            sizes: '192x192',
                            type: 'image/png',
                            purpose: 'any',
                        },
                        {
                            src: '/pwa-512x512.png',
                            sizes: '512x512',
                            type: 'image/png',
                            purpose: 'any',
                        },
                        {
                            src: '/pwa-maskable-512x512.png',
                            sizes: '512x512',
                            type: 'image/png',
                            purpose: 'maskable',
                        },
                    ],
                },
                workbox: {
                    globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
                    globIgnores: ['**/Phosphor*.svg'],
                    maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
                    navigateFallbackDenylist: [/^\/api\//],
                    runtimeCaching: [
                        {
                            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                            handler: 'CacheFirst',
                            options: {
                                cacheName: 'google-fonts-cache',
                                expiration: {
                                    maxEntries: 10,
                                    maxAgeSeconds: 60 * 60 * 24 * 365,
                                },
                                cacheableResponse: {
                                    statuses: [0, 200],
                                },
                            },
                        },
                        {
                            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                            handler: 'CacheFirst',
                            options: {
                                cacheName: 'gstatic-fonts-cache',
                                expiration: {
                                    maxEntries: 10,
                                    maxAgeSeconds: 60 * 60 * 24 * 365,
                                },
                                cacheableResponse: {
                                    statuses: [0, 200],
                                },
                            },
                        },
                    ],
                },
                devOptions: {
                    enabled: true,
                    type: 'module',
                },
            }),
            // Copies src/assets into dist/ so root-relative URLs like
            // "/src/assets/images/..." (e.g. generate_image output) still resolve
            // in production builds. Do not remove.
            {
                name: 'copy-unbundled-src-assets',
                apply: 'build',
                closeBundle(error?: Error): void {
                    if (error) {
                        return;
                    }
                    const distDir = path.resolve(rootDirectory, 'dist');
                    const sourceAssets = path.resolve(rootDirectory, 'src/assets');
                    const distributionAssets = path.resolve(distDir, 'src/assets');
                    if (fs.existsSync(distDir) && fs.existsSync(sourceAssets)) {
                        fs.cpSync(sourceAssets, distributionAssets, {
                            recursive: true,
                            force: true,
                        });
                    }
                },
            },
        ],
        resolve: {
            alias: {
                '@': path.resolve(rootDirectory, 'src'),
                '@smart-dashboard/sdk/server': path.resolve(rootDirectory, 'src/sdk/server.ts'),
                '@smart-dashboard/sdk': path.resolve(rootDirectory, 'src/sdk/index.ts'),
            },
        },
        server: {
            host: '0.0.0.0',
            port: 3000,
            allowedHosts: true as const,
            // HMR is disabled in AI Studio via DISABLE_HMR env var.
            // Do not modify—file watching is disabled to prevent flickering during agent edits.
            hmr: process.env.DISABLE_HMR !== 'true',
            // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
            watch: process.env.DISABLE_HMR === 'true' ? null : {},
        },
    };
});
