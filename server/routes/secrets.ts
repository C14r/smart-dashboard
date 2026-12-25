import { Router } from 'express';
import { serverCache } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    collectRequiredSecretKeys,
    deleteSecret,
    listSecretStatuses,
    setSecret,
    setSecretAllowedHosts,
    validateSecretKey,
} from '../secretStore.ts';
import { isStorageSystemError, readPersistedState } from '../stateStore.ts';
import { resetPortainerJwtCache } from '../services/portainerService.ts';

function invalidateDependentCaches(secretKey: string): void {
    if (secretKey === 'hue.apiUser') {
        serverCache.deleteByPrefix('hue:');
    } else if (secretKey === 'fritz.password') {
        serverCache.deleteByPrefix('fritzbox:');
    } else if (secretKey === 'calendar.password' || secretKey.startsWith('calendar.source.')) {
        serverCache.deleteByPrefix('calendar:');
    } else if (secretKey === 'portainer.apiKey' || secretKey === 'portainer.password') {
        serverCache.deleteByPrefix('docker:portainer:');
        serverCache.deleteByPrefix('homelab:portainer:');
        resetPortainerJwtCache();
    } else if (secretKey === 'mail.password' || secretKey.startsWith('mail.account.')) {
        serverCache.deleteByPrefix('mail:');
    } else if (secretKey === 'shop.adminToken') {
        serverCache.deleteByPrefix('shopify:');
    } else {
        serverCache.deleteByPrefix('core:custom-api:');
    }
}

export function createSecretsRouter(): Router {
    const router = Router();

    router.get('/', async (_req, res) => {
        try {
            const state = await readPersistedState().catch(() => null);
            const requiredKeys = state ? collectRequiredSecretKeys(state) : [];
            const secrets = await listSecretStatuses(requiredKeys);
            res.json({ secrets });
        } catch (error) {
            const message =
                error instanceof Error ? error.message : 'Secrets konnten nicht geladen werden';
            res.status(500).json({ error: message });
        }
    });

    router.put('/:key', async (req, res) => {
        try {
            const cleanKey = validateSecretKey(req.params.key);
            const body =
                req.body && typeof req.body === 'object' && !Array.isArray(req.body)
                    ? (req.body as { value?: unknown; allowedHosts?: unknown })
                    : {};
            const hasValue = typeof body.value === 'string' && body.value.length > 0;
            const hasAllowedHosts = 'allowedHosts' in body;

            const saved = hasValue
                ? await setSecret(
                      cleanKey,
                      body.value,
                      hasAllowedHosts ? { allowedHosts: body.allowedHosts } : undefined,
                  )
                : hasAllowedHosts
                  ? await setSecretAllowedHosts(cleanKey, body.allowedHosts)
                  : await setSecret(cleanKey, body.value);

            invalidateDependentCaches(cleanKey);
            res.json({
                ok: true,
                key: cleanKey,
                isSet: true,
                ...(saved.allowedHosts.length > 0 ? { allowedHosts: saved.allowedHosts } : {}),
            });
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            const statusCode = isStorageSystemError(error) ? 500 : 400;
            const message =
                error instanceof Error ? error.message : 'Secret konnte nicht gespeichert werden';
            res.status(statusCode).json({ error: message });
        }
    });

    router.delete('/:key', async (req, res) => {
        try {
            const cleanKey = validateSecretKey(req.params.key);
            const removed = await deleteSecret(cleanKey);
            invalidateDependentCaches(cleanKey);
            res.json({ ok: true, key: cleanKey, isSet: false, removed });
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            const statusCode = isStorageSystemError(error) ? 500 : 400;
            const message =
                error instanceof Error ? error.message : 'Secret konnte nicht gelöscht werden';
            res.status(statusCode).json({ error: message });
        }
    });

    return router;
}
