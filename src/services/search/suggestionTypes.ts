import type {
    AppLanguage,
    CommandActionContext,
    DashboardSettings,
    DirectJump,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    SearchHistoryEntry,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export interface ClipboardHint {
    kind: 'url' | 'text';
    raw: string;
    display: string;
}

export interface ParsedScopedChip {
    bang: SearchBang;
    matchedToken: string;
    remainingQuery: string;
}

export interface BuildSuggestionsParameters {
    rawQuery: string;
    activeScopedBang: SearchBang | null;
    lang: AppLanguage;
    searchSettings: DashboardSettings['search'];
    searchBangs: SearchBang[];
    directJumps: DirectJump[];
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    visibleWidgetsCount: (screenKey: ScreenKey) => number;
    widgetInstances: WidgetInstanceConfig[];
    todos: TodoItem[];
    disabledPackages: string[];
    historyEntries: SearchHistoryEntry[];
    clipboardHint: ClipboardHint | null;
    commandContext: CommandActionContext;
    searchEngineLabel: string;
}

export type BuildSuggestionsParams = BuildSuggestionsParameters;
