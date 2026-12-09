import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
    createAuthMiddleware,
    createAuthRouter,
    initializeAuthRuntime,
} from './server/auth.ts';
import {
    createResponseCompressionMiddleware,
    csrfOriginGuardMiddleware,
    productionSecurityHeadersMiddleware,
    resolveTrustProxySetting,
} from './server/httpSecurity.ts';
import { createCalendarRouter } from './server/routes/calendar.ts';
import { createCoreRouter } from './server/routes/core.ts';
import { createDockerRouter } from './server/routes/docker.ts';
import { createFinanceRouter } from './server/routes/finance.ts';
import { createFritzboxRouter } from './server/routes/fritzbox.ts';
import { createHomelabRouter } from './server/routes/homelab.ts';
import { createHouseholdRouter } from './server/routes/household.ts';
import { createHueRouter } from './server/routes/hue.ts';
import { createMailRouter } from './server/routes/mail.ts';
import { createBibleRouter, createNewsRouter } from './server/routes/news.ts';
import { createSecretsRouter } from './server/routes/secrets.ts';
import { createShopRouter } from './server/routes/shopify.ts';
import { createSportsRouter } from './server/routes/sports.ts';
import { createStateRouter } from './server/routes/state.ts';
import { createWeatherRouter } from './server/routes/weather.ts';
import { mountExternalServerPlugins } from './server/pluginLoader.ts';
import { checkStorageWritability } from './server/stateStore.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
    const storageStatus = await checkStorageWritability();
    if (!storageStatus.writable) {
        const uid = typeof process.getuid === 'function' ? process.getuid() : 'unknown';
        const gid = typeof process.getgid === 'function' ? process.getgid() : 'unknown';
        console.error(
            [
                '================================================================================',
                `[STORAGE ERROR] DATA_DIR "${storageStatus.dataDirectory}" is NOT writable (uid=${uid}, gid=${gid}).`,
                `Reason: ${storageStatus.error || 'Unknown filesystem error'}`,
                'Dashboard changes, Hue pairing tokens, secrets, and uploads CANNOT be saved!',
                'On Docker/Linux hosts, ensure the mounted data folder is writable by UID/GID 1000:1000',
                '(e.g. `chown -R 1000:1000 ./data`) or rebuild with the latest Dockerfile.',
                '================================================================================',
            ].join('\n'),
        );
    }

    const authRuntime = await initializeAuthRuntime();
    const app = express();
    const httpServer = http.createServer(app);
    app.set('trust proxy', resolveTrustProxySetting());
    app.use(productionSecurityHeadersMiddleware());
    app.use(createResponseCompressionMiddleware());

    // CSRF Origin guard applies to all state-changing API requests regardless of auth mode
    app.use('/api', csrfOriginGuardMiddleware());

    if (authRuntime.required) {
        app.use('/api', createAuthMiddleware(authRuntime));
    }

    // State & wallpaper upload router handles its own body parsers (2mb JSON / 6mb raw image)
    app.use('/api/state', createStateRouter());

    app.use(express.json({ limit: '256kb' }));

    // Health check & Auth endpoints
    app.get('/api/health', (_req, res) => {
        res.json({ status: 'ok', timestamp: Date.now() });
    });
    app.use('/api/auth', createAuthRouter(authRuntime));
    app.use('/api/secrets', createSecretsRouter());

    app.use('/api/core', createCoreRouter());
    app.use('/api/weather', createWeatherRouter());
    app.use('/api/news', createNewsRouter());
    app.use('/api/bible', createBibleRouter());
    app.use('/api/docker', createDockerRouter());
    app.use('/api/household', createHouseholdRouter());
    app.use('/api/homelab', createHomelabRouter());
    app.use('/api/finance', createFinanceRouter());
    app.use('/api/sports', createSportsRouter());
    app.use('/api/hue', createHueRouter());
    app.use('/api/fritzbox', createFritzboxRouter());
    app.use('/api/calendar', createCalendarRouter());
    app.use('/api/mail', createMailRouter());
    app.use('/api/shop', createShopRouter());

    await mountExternalServerPlugins(app, __dirname);

    app.use('/api', (_req, res) => {
        res.status(404).json({ error: 'API-Endpunkt nicht gefunden' });
    });

    const distDir = path.resolve(__dirname, 'dist');
    const distributionIndex = path.join(distDir, 'index.html');
    const useProductionStatic =
        process.env.NODE_ENV === 'production' ||
        (process.env.NODE_ENV !== 'development' && fs.existsSync(distributionIndex));

    if (!useProductionStatic) {
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
            server: {
                middlewareMode: true,
                ws: { server: httpServer },
            },
            appType: 'spa',
        });
        app.use(vite.middlewares);
    } else {
        if (!fs.existsSync(distributionIndex)) {
            throw new Error(
                `Production build output missing at ${distributionIndex}. Run "npm run build" first.`,
            );
        }

        // Content-hashed Vite bundles can be cached aggressively
        app.use(
            '/assets',
            express.static(path.join(distDir, 'assets'), {
                maxAge: '365d',
                immutable: true,
            }),
        );
        app.use('/assets', (_req, res) => {
            res.status(404).end();
        });

        // Unbundled assets copied by Vite plugin (e.g. wallpaper images)
        const unbundledAssetsDir = path.join(distDir, 'src', 'assets');
        if (fs.existsSync(unbundledAssetsDir)) {
            app.use(
                '/src/assets',
                express.static(unbundledAssetsDir, {
                    maxAge: '7d',
                }),
            );
            app.use('/src/assets', (_req, res) => {
                res.status(404).end();
            });
        }

        // Service Worker and Web App Manifest must always revalidate on deploy
        app.get(['/sw.js', '/manifest.webmanifest'], (_req, res, next) => {
            res.setHeader('Cache-Control', 'no-cache');
            next();
        });

        // Other root static files from dist/ (without auto-serving index.html)
        app.use(express.static(distDir, { index: false, maxAge: '1h' }));

        // SPA fallback with no-cache so deployments pick up fresh HTML immediately
        app.get('*', (_req, res) => {
            res.setHeader('Cache-Control', 'no-cache');
            res.sendFile(distributionIndex);
        });
    }

    httpServer.listen(PORT, '0.0.0.0', () => {
        console.log(`SmartDashboard server listening on http://0.0.0.0:${PORT}`);
    });

    const shutdown = (signal: string) => {
        console.log(`Received ${signal}, shutting down server...`);
        httpServer.close(() => {
            process.exit(0);
        });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[server] Startup aborted: ${message}`);
    process.exit(1);
});
