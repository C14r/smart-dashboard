import type { ScreenConfig, ScreenKey } from '@/types/dashboard';

export type DashboardStepDirection = -1 | 1;

export interface AdjacentScreenResult {
    targetScreenKey: ScreenKey | null;
    targetConfig: ScreenConfig | null;
    availableCount: number;
    currentIndex: number;
}

const DEFAULT_PREV_TITLES = new Set(['Vorheriges Dashboard', 'Previous Dashboard']);
const DEFAULT_NEXT_TITLES = new Set(['Nächstes Dashboard', 'Next Dashboard']);

export function isDefaultStepTitle(direction: DashboardStepDirection, title: string): boolean {
    const trimmed = title.trim();
    return direction === -1 ? DEFAULT_PREV_TITLES.has(trimmed) : DEFAULT_NEXT_TITLES.has(trimmed);
}

export function buildStepTileTooltip(options: {
    baseTitle: string;
    targetTitle?: string;
    targetDescription?: string;
    showTargetName: boolean;
    showTargetDescription: boolean;
}): string {
    const parts: string[] = [];
    if (options.showTargetName && options.targetTitle) {
        parts.push(options.targetTitle);
    }
    if (options.showTargetDescription && options.targetDescription) {
        parts.push(options.targetDescription);
    }
    return parts.length > 0 ? parts.join(' — ') : options.baseTitle;
}

export function resolveAdjacentScreen(
    screenOrder: ReadonlyArray<ScreenKey>,
    screensConfig: Record<ScreenKey, ScreenConfig> | undefined,
    currentScreen: ScreenKey,
    direction: DashboardStepDirection,
    wrapAround = true,
): AdjacentScreenResult {
    const validScreens = screenOrder.filter((key) => Boolean(screensConfig?.[key]));
    const availableCount = validScreens.length;

    if (availableCount === 0) {
        return {
            targetScreenKey: null,
            targetConfig: null,
            availableCount: 0,
            currentIndex: -1,
        };
    }

    const rawIndex = validScreens.indexOf(currentScreen);
    const currentIndex = rawIndex >= 0 ? rawIndex : 0;

    if (availableCount === 1) {
        return {
            targetScreenKey: null,
            targetConfig: null,
            availableCount: 1,
            currentIndex,
        };
    }

    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= availableCount) {
        if (!wrapAround) {
            return {
                targetScreenKey: null,
                targetConfig: null,
                availableCount,
                currentIndex,
            };
        }
        const wrappedIndex = ((nextIndex % availableCount) + availableCount) % availableCount;
        const wrappedKey = validScreens[wrappedIndex];
        return {
            targetScreenKey: wrappedKey,
            targetConfig: screensConfig?.[wrappedKey] ?? null,
            availableCount,
            currentIndex,
        };
    }

    const targetKey = validScreens[nextIndex];
    return {
        targetScreenKey: targetKey,
        targetConfig: screensConfig?.[targetKey] ?? null,
        availableCount,
        currentIndex,
    };
}
