import { readPersistedState } from '../stateStore.ts';

function parseBooleanEnvironmentToken(rawValue: string | undefined): boolean {
    if (!rawValue) {
        return false;
    }
    const normalized = rawValue
        .trim()
        .replace(/^["']|["']$/g, '')
        .toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

export function isEnvironmentDemoOverrideEnabled(environmentVariableName?: string): boolean {
    if (process.env.VITE_USE_BACKEND === 'false') {
        return true;
    }
    if (parseBooleanEnvironmentToken(process.env.MOCK_MODE)) {
        return true;
    }
    if (
        environmentVariableName &&
        parseBooleanEnvironmentToken(process.env[environmentVariableName])
    ) {
        return true;
    }
    return false;
}

export function isStateDemoModeEnabled(state: unknown): boolean {
    if (!state || typeof state !== 'object' || Array.isArray(state)) {
        return false;
    }
    const settings = (state as { settings?: unknown }).settings;
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
        return false;
    }
    return Boolean((settings as { mockMode?: unknown }).mockMode);
}

export async function isPersistedDemoModeEnabled(
    environmentVariableName?: string,
): Promise<boolean> {
    if (isEnvironmentDemoOverrideEnabled(environmentVariableName)) {
        return true;
    }
    try {
        const state = await readPersistedState();
        return isStateDemoModeEnabled(state);
    } catch {
        return false;
    }
}
