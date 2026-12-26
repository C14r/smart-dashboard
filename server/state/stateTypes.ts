import type { CURRENT_STATE_VERSION } from './stateMigrations.ts';
import type { AppProfile } from './storagePaths.ts';

export interface PersistedScreenConfig {
    key: string;
    title: string;
    icon: string;
    description: string;
    tileSize: number;
    gridGap: number;
    backgroundImage?: string;
    backgroundDim?: number;
    glassMode?: boolean;
}

export interface PersistedWidgetInstance {
    id: string;
    type: string;
    screen: string;
    title: string;
    icon: string;
    iconColor: string;
    visible: boolean;
    size: string;
    availableSizes: string[];
    accent?: string;
    subtitle?: string;
    detailLabel?: string;
    detailValue?: string;
    articleLimit?: number;
    sportLeague?: 'auto' | 'bl1' | 'bl2' | 'bl3' | 'dfb' | 'intl';
    noteContent?: string;
    showImages?: boolean;
    wikiLang?: 'de' | 'en';
    countdownMin?: number;
    uptimeTargets?: Array<{ name: string; url: string }>;
    hueGroupId?: string;
    wasteEntries?: Array<{
        id: string;
        date: string;
        type: string;
        color?: string;
        placedOut?: boolean;
    }>;
    wasteHolidayRegion?: string;
    shoppingItems?: Array<{
        id: string;
        text: string;
        quantity?: string;
        category: string;
        done: boolean;
        createdAt?: string;
    }>;
    shoppingDefaultCategory?: string;
    shoppingGroupByCategory?: boolean;
    shoppingCollapseDone?: boolean;
    mealEntries?: Array<{
        id: string;
        date: string;
        slot: 'breakfast' | 'lunch' | 'dinner';
        title: string;
        ingredients?: string[];
        note?: string;
        recipeUrl?: string;
    }>;
    mealSlots?: Array<'breakfast' | 'lunch' | 'dinner'>;
    mealDefaultShoppingWidgetId?: string;
    timetableData?: {
        children: Array<{
            id: string;
            name: string;
            className?: string;
            color?: string;
            breaks: Array<{
                id: string;
                label: string;
                startTime: string;
                endTime: string;
            }>;
        }>;
        periods: Array<{
            id: string;
            label: string;
            startTime: string;
            endTime: string;
        }>;
        lessons: Array<{
            id: string;
            childId: string;
            day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri';
            periodId: string;
            subject: string;
            room?: string;
            teacher?: string;
            note?: string;
        }>;
    };
    config?: Record<string, unknown>;
}

export interface PersistedTodoItem {
    id: string;
    text: string;
    done: boolean;
}

export interface PersistedSearchBang {
    prefix: string;
    name: string;
    icon: string;
    urlTemplate: string;
    hint: string;
    aliases?: string[];
    baseUrl?: string;
}

export interface PersistedDirectJump {
    id: string;
    prefix: string;
    title: string;
    targetType: 'url' | 'dashboard';
    target: string;
    aliases?: string[];
}

export interface PersistedDashboardState {
    version: typeof CURRENT_STATE_VERSION;
    revision: number;
    updatedAt: number;
    activeProfile?: AppProfile;
    screenOrder: string[];
    screensConfig: Record<string, PersistedScreenConfig>;
    settings: Record<string, unknown>;
    tileOrders: Record<string, string[]>;
    tileSizes: Record<string, Record<string, string>>;
    widgetInstances: PersistedWidgetInstance[];
    todos: PersistedTodoItem[];
    searchBangs: PersistedSearchBang[];
    directJumps: PersistedDirectJump[];
}

export class StateConflictError extends Error {
    readonly currentState: PersistedDashboardState;

    constructor(currentState: PersistedDashboardState) {
        super('Dashboard state was modified by another session.');
        this.name = 'StateConflictError';
        this.currentState = currentState;
    }
}

export interface WritePersistedStateOptions {
    baseRevision?: number;
}
