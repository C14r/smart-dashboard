import { COMPACT_SIZES, CURRENT_STATE_VERSION } from '@/services/constants';
import { getNextCustomScreenSeq } from '@/services/dashboardSequenceHelpers';
import type {
    AppLanguage,
    AppProfile,
    DashboardSettings,
    DirectJump,
    PersistedDashboardState,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    TileSize,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export interface PersistedSnapshotInputs {
    activeProfile: AppProfile;
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    settings: DashboardSettings;
    tileOrders: Record<ScreenKey, string[]>;
    tileSizes: Record<ScreenKey, Record<string, TileSize>>;
    widgetInstances: WidgetInstanceConfig[];
    todos: TodoItem[];
    searchBangs: SearchBang[];
    directJumps: DirectJump[];
}

export function buildPersistedSnapshot(inputs: PersistedSnapshotInputs): PersistedDashboardState {
    return {
        version: CURRENT_STATE_VERSION,
        activeProfile: inputs.activeProfile,
        screenOrder: inputs.screenOrder,
        screensConfig: inputs.screensConfig,
        settings: inputs.settings,
        tileOrders: inputs.tileOrders,
        tileSizes: inputs.tileSizes,
        widgetInstances: inputs.widgetInstances,
        todos: inputs.todos,
        searchBangs: inputs.searchBangs,
        directJumps: inputs.directJumps,
    };
}

export function resolveClockLocaleForLanguage(
    currentLocale: string | undefined,
    nextLanguage: AppLanguage,
): string {
    if (!currentLocale || currentLocale === 'de-DE' || currentLocale === 'en-US') {
        return nextLanguage === 'en' ? 'en-US' : 'de-DE';
    }
    return currentLocale;
}

export function buildNewCustomScreenBundle(parameters: {
    existingScreenKeys: string[];
    formatTitle: (sequence: number) => string;
    description: string;
    backTitle: string;
    settingsTitle: string;
}): {
    screenKey: ScreenKey;
    screenConfig: ScreenConfig;
    widgets: WidgetInstanceConfig[];
    tileOrder: string[];
    tileSizes: Record<string, TileSize>;
    selectedWidgetId: string;
} {
    const { existingScreenKeys, formatTitle, description, backTitle, settingsTitle } = parameters;
    const sequence = getNextCustomScreenSeq(existingScreenKeys);
    const screenKey = `custom-${sequence}`;
    const backId = `${screenKey}-back`;
    const settingsId = `${screenKey}-settings`;

    return {
        screenKey,
        screenConfig: {
            key: screenKey,
            title: formatTitle(sequence),
            icon: 'ph-squares-four',
            description,
            tileSize: 116,
            gridGap: 14,
            backgroundImage: '',
            backgroundDim: 35,
        },
        widgets: [
            {
                id: backId,
                type: 'back',
                screen: screenKey,
                title: backTitle,
                icon: 'ph-bold ph-caret-left',
                iconColor: 'text-slate-700 dark:text-slate-200',
                visible: true,
                size: '1x1',
                availableSizes: [...COMPACT_SIZES],
            },
            {
                id: settingsId,
                type: 'settings',
                screen: screenKey,
                title: settingsTitle,
                icon: 'ph-duotone ph-gear',
                iconColor: 'text-slate-500',
                visible: true,
                size: '1x1',
                availableSizes: [...COMPACT_SIZES],
            },
        ],
        tileOrder: [backId, settingsId],
        tileSizes: { [backId]: '1x1', [settingsId]: '1x1' },
        selectedWidgetId: backId,
    };
}

export function resolveNextScreenAfterDelete(
    screenOrder: ReadonlyArray<ScreenKey>,
    visibleScreenOrder: ReadonlyArray<ScreenKey>,
    deletedScreenKey: ScreenKey,
): { nextOrder: ScreenKey[]; fallbackScreen: ScreenKey | undefined } {
    const nextOrder = screenOrder.filter((key) => key !== deletedScreenKey);
    const fallbackScreen =
        visibleScreenOrder.find((key) => key !== deletedScreenKey) || nextOrder[0];
    return { nextOrder, fallbackScreen };
}

export function reorderScreenOrder(
    screenOrder: ReadonlyArray<ScreenKey>,
    sourceKey: ScreenKey,
    targetKey: ScreenKey,
    position: 'before' | 'after',
): ScreenKey[] {
    if (sourceKey === targetKey) {
        return [...screenOrder];
    }
    const sourceIndex = screenOrder.indexOf(sourceKey);
    const targetIndex = screenOrder.indexOf(targetKey);
    if (sourceIndex === -1 || targetIndex === -1) {
        return [...screenOrder];
    }

    const withoutSource = screenOrder.filter((key) => key !== sourceKey);
    const adjustedTargetIndex = withoutSource.indexOf(targetKey);
    const insertIndex = position === 'after' ? adjustedTargetIndex + 1 : adjustedTargetIndex;
    const nextOrder = [...withoutSource];
    nextOrder.splice(insertIndex, 0, sourceKey);
    return nextOrder;
}

export function moveScreenByOffset(
    screenOrder: ReadonlyArray<ScreenKey>,
    visibleScreenOrder: ReadonlyArray<ScreenKey>,
    screenKey: ScreenKey,
    offset: -1 | 1,
): ScreenKey[] {
    const visibleIndex = visibleScreenOrder.indexOf(screenKey);
    if (visibleIndex === -1) {
        return [...screenOrder];
    }
    const targetVisibleIndex = visibleIndex + offset;
    if (targetVisibleIndex < 0 || targetVisibleIndex >= visibleScreenOrder.length) {
        return [...screenOrder];
    }
    const neighborKey = visibleScreenOrder[targetVisibleIndex];
    return reorderScreenOrder(screenOrder, screenKey, neighborKey, offset < 0 ? 'before' : 'after');
}
