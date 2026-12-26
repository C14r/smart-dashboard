import type React from 'react';
import type { CURRENT_STATE_VERSION } from '@/services/constants';

import type { TailwindColorFamily } from '@/services/tailwindColors';

export type ScreenKey = string;

export type AppProfile = 'demo' | 'prod' | 'showcase';

export type TileSize =
    '1x1' | '1x2' | '2x1' | '2x2' | '2x3' | '2x4' | '3x1' | '3x2' | '3x3' | '3x4' | '4x2' | '5x2';

export interface ScreenConfig {
    key: ScreenKey;
    title: string;
    icon: string;
    description: string;
    tileSize: number;
    gridGap: number;
    backgroundImage?: string;
    backgroundDim?: number;
    glassMode?: boolean;
}

export type PackageOrigin = 'builtin' | 'external';

export interface PackageLocaleItem {
    title?: string;
    description?: string;
    subtitle?: string;
    detailLabel?: string;
    category?: string;
}

export interface PackageLocaleBundle {
    name?: string;
    description?: string;
    items?: Record<string, PackageLocaleItem>;
}

export interface WidgetInstanceConfig {
    id: string;
    type: string;
    screen: ScreenKey;
    title: string;
    icon: string;
    iconColor: string;
    visible: boolean;
    size: TileSize;
    availableSizes: TileSize[];
    accent?: string;
    subtitle?: string;
    detailLabel?: string;
    detailValue?: string;
    articleLimit?: number;
    sportLeague?: SportsLeagueMode;
    noteContent?: string;
    showImages?: boolean;
    wikiLang?: 'de' | 'en';
    countdownMin?: number;
    uptimeTargets?: Array<{ name: string; url: string }>;
    hueGroupId?: string;
    wasteEntries?: WastePickupEntry[];
    wasteHolidayRegion?: string;
    shoppingItems?: ShoppingItem[];
    shoppingDefaultCategory?: ShoppingCategory;
    shoppingGroupByCategory?: boolean;
    shoppingCollapseDone?: boolean;
    mealEntries?: MealPlanEntry[];
    mealSlots?: MealPlanSlot[];
    mealDefaultShoppingWidgetId?: string;
    timetableData?: TimetableData;
    config?: Record<string, unknown>;
}

export interface WidgetPackageMeta {
    slug: string;
    name: string;
    icon: string;
    version?: string;
    origin?: PackageOrigin;
    description?: string;
}

export interface WidgetCatalogItem {
    key: string;
    type: string;
    pkg: string;
    title: string;
    description: string;
    keywords: string;
    icon: string;
    iconColor: string;
    defaultSize: TileSize;
    availableSizes: TileSize[];
    subtitle?: string;
    detailLabel?: string;
    detailValue?: string;
    articleLimit?: number;
    prodReady?: boolean;
    sportLeague?: SportsLeagueMode;
    category?: string;
    noteContent?: string;
    showImages?: boolean;
    wikiLang?: 'de' | 'en';
    countdownMin?: number;
    uptimeTargets?: Array<{ name: string; url: string }>;
    hueGroupId?: string;
    wasteEntries?: WastePickupEntry[];
    wasteHolidayRegion?: string;
    shoppingItems?: ShoppingItem[];
    shoppingDefaultCategory?: ShoppingCategory;
    shoppingGroupByCategory?: boolean;
    shoppingCollapseDone?: boolean;
    mealEntries?: MealPlanEntry[];
    mealSlots?: MealPlanSlot[];
    mealDefaultShoppingWidgetId?: string;
    timetableData?: TimetableData;
    config?: Record<string, unknown>;
}

export interface SearchBang {
    prefix: string;
    name: string;
    icon: string;
    urlTemplate: string;
    hint: string;
    aliases?: string[];
    baseUrl?: string;
}

export interface DirectJump {
    id: string;
    prefix: string;
    title: string;
    targetType: 'url' | 'dashboard';
    target: string;
    aliases?: string[];
}

export interface SavedSearchShortcuts {
    bangs: SearchBang[];
    jumps: DirectJump[];
    enableBangs: boolean;
    enableDirectJumps: boolean;
    includeLocalInDirectJumps: boolean;
}

export type SearchHistoryKind =
    'dashboard' | 'widget' | 'bookmark' | 'jump' | 'scoped' | 'command' | 'url' | 'web';

export interface SearchHistoryEntry {
    id: string;
    kind: SearchHistoryKind;
    title: string;
    subtitle: string;
    queryOrTarget: string;
    screenKey?: ScreenKey;
    widgetId?: string;
    url?: string;
    commandTrigger?: string;
    icon?: string;
    iconColor?: string;
    count: number;
    lastUsed: number;
}

export type SearchSuggestionKind =
    | 'dashboard'
    | 'widget'
    | 'bookmark'
    | 'jump'
    | 'scoped'
    | 'command'
    | 'calculator'
    | 'converter'
    | 'clipboard'
    | 'history'
    | 'package'
    | 'url'
    | 'web';

export type SearchGroupId =
    | 'clipboard'
    | 'history'
    | 'calculator'
    | 'dashboards'
    | 'widgets'
    | 'jumps'
    | 'scoped'
    | 'commands'
    | 'package'
    | 'url'
    | 'web';

export interface SearchSuggestion {
    key: string;
    kind: SearchSuggestionKind;
    group: SearchGroupId;
    title: string;
    meta: string;
    typeLabel: string;
    originLabel?: string;
    badgeToken?: string;
    icon: string;
    iconColor: string;
    colorSwatchHex?: string;
    copyValue?: string;
    copyFeedbackLabel?: string;
    prefix?: string;
    screenKey?: ScreenKey;
    widgetId?: string;
    url?: string;
    tabCompleteText?: string;
    commandTrigger?: string;
    commandQuery?: string;
    keepsDropdownOpen?: boolean;
    replaceExisting?: boolean;
    historyId?: string;
    historyOriginalKind?: SearchHistoryKind;
    historyPayload?: Omit<SearchHistoryEntry, 'count' | 'lastUsed'>;
    onExecuteCommand?: () => void | Promise<void>;
}

export type ToastTone = 'success' | 'error' | 'info';

export interface CommandActionContext {
    lang: AppLanguage;
    activeScreen: ScreenKey;
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    darkMode: boolean;
    arrangeMode: boolean;
    isFullscreen?: boolean;
    hueSettings?: HueSettings;
    dockerSettings?: DockerSettings;
    widgetInstances?: WidgetInstanceConfig[];
    onSelectScreen: (screen: ScreenKey) => void;
    onOpenSettings: (tab?: string, searchSubTab?: 'general' | 'bangs' | 'jumps') => void;
    onOpenHistoryModal: () => void;
    onClearHistory: () => Promise<void>;
    onToggleDarkMode: () => void;
    onToggleArrangeMode: () => void;
    onToggleFullscreen: () => void;
    onRefreshDashboard: () => void;
    onFocusSearch: (prefix?: string) => void;
    onUpdateWidget?: (tileId: string, patch: Partial<WidgetInstanceConfig>) => void;
    onNotify?: (message: string, tone?: ToastTone) => void;
}

export interface PackageCommandDefinition {
    id: string;
    trigger: string;
    aliases?: string[];
    titleKey?: string;
    descriptionKey?: string;
    categoryKey?: string;
    title?: string;
    description?: string;
    category?: string;
    package: string;
    icon: string;
    iconColor?: string;
    keepsDropdownOpen?: boolean;
    execute: (context: CommandActionContext, arguments_: string) => void | Promise<void>;
}

export interface PackageSearchEntry {
    id: string;
    widgetId: string;
    widgetType: string;
    kind: 'bookmark' | 'widget';
    title: string;
    subtitle: string;
    searchText: string;
    screenKey: ScreenKey;
    screenTitle: string;
    originLabel: string;
    icon: string;
    iconColor: string;
    url?: string;
    searchableDetails?: Array<{ label: string; text: string }>;
}

export interface PackageSearchContext {
    lang: AppLanguage;
    widgets: WidgetInstanceConfig[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    todos: TodoItem[];
}

export type PackageSearchProvider = (context: PackageSearchContext) => PackageSearchEntry[];

export interface PackageSuggestionContext {
    query: string;
    lang: AppLanguage;
    searchSettings: DashboardSettings['search'];
    disabledPackages: string[];
    commandContext?: CommandActionContext;
    signal: AbortSignal;
}

export interface PackageSuggestionProvider {
    id: string;
    priority: number;
    execution: 'sync' | 'async';
    supportsCommandPrefix?: boolean;
    commandPrefixOnly?: boolean;
    commandPrefixes?: string[];
    minimumQueryLength?: number;
    debounceMilliseconds?: number;
    timeoutMilliseconds?: number;
    provide: (
        context: PackageSuggestionContext,
    ) => SearchSuggestion[] | Promise<SearchSuggestion[]>;
}

export interface TodoItem {
    id: string;
    text: string;
    done: boolean;
}

export interface SearchSettings {
    engine: 'google' | 'duckduckgo' | 'ecosia' | 'startpage' | 'custom';
    customUrl: string;
    placeholder: string;
    autoOpenUrls: boolean;
    openNewTab: boolean;
    enableBangs: boolean;
    enableDirectJumps: boolean;
    includeLocalInDirectJumps: boolean;
    clipboardSuggestions: boolean;
}

export interface ClockSettings {
    showSeconds: boolean;
    format24h: boolean;
    defaultCountdownMin: number;
    locale: string;
}

export interface HueSettings {
    bridgeIp: string;
    apiUser: string;
    pollSec: number;
    transitionMs: number;
}

export interface FritzSettings {
    host: string;
    username: string;
    pollSec: number;
    guestSsid: string;
    passwordPlaceholder?: string;
    useHttps?: boolean;
    tr64Port?: number;
}

export interface WeatherSettings {
    provider: string;
    locationMode: 'auto' | 'manual';
    city: string;
    unit: 'C' | 'F';
    pollMin: number;
}

export interface NewsSettings {
    pollMin: number;
    maxCacheItems: number;
    showImages: boolean;
    wikiLang: 'de' | 'en';
}

export interface CoreSettings {
    pingSec: number;
    maskPublicIp: boolean;
}

export interface DockerSettings {
    portainerUrl: string;
    portainerAuthMode?: 'apiKey' | 'credentials';
    portainerUsername?: string;
    portainerApiKeyPlaceholder?: string;
    portainerPasswordPlaceholder?: string;
    portainerEndpointId?: string;
    portainerConfirmActions?: boolean;
    portainerAllowSelfSigned?: boolean;
    pollSec: number;
}

export interface HouseholdSettings {
    wasteReminder: boolean;
}

export interface FinanceSettings {
    provider: string;
    baseCurrency: string;
    pollMin: number;
    defaultStockSymbol: string;
    defaultFxPair: string;
}

export type CalendarSourceKind = 'caldav-shared' | 'caldav-custom' | 'ics';

export interface CalendarSourceConfig {
    id: string;
    name: string;
    color: string;
    kind: CalendarSourceKind;
    enabled: boolean;
    calendarPath?: string;
    caldavServer?: string;
    username?: string;
    passwordPlaceholder?: string;
    icsUrlPlaceholder?: string;
    icsUrl?: string;
    icsHostHint?: string;
}

export interface CalendarSourceWarning {
    sourceId: string;
    sourceName: string;
    message: string;
}

export interface CalendarSettings {
    caldavServer: string;
    username?: string;
    passwordPlaceholder?: string;
    defaultCalendarPath?: string;
    sources?: CalendarSourceConfig[];
    pollMin: number;
    daysAhead: number;
}

export type MailAccountSecurity = 'tls' | 'starttls' | 'auto';
export type MailFilterMode = 'all' | 'unread';

export interface MailAccountConfig {
    id: string;
    name: string;
    color: string;
    enabled: boolean;
    host: string;
    port: number;
    security: MailAccountSecurity;
    username: string;
    allowSelfSigned?: boolean;
    passwordPlaceholder?: string;
    discoveredFolders?: string[];
}

export interface MailSettings {
    pollSec: number;
    accounts: MailAccountConfig[];
}

export interface MailShopSettings {
    imapHost: string;
    imapPort: number;
    imapPollSec: number;
    shopifyDomain: string;
    shopifyPollMin: number;
}

export interface ShopSettings {
    storeDomain: string;
    apiVersion: string;
    pollMin: number;
    lowStockThreshold: number;
    tokenPlaceholder?: string;
}

export type ShopifyPeriod = 'today' | 'week';
export type ShopifyOrderFilterMode = 'open' | 'unfulfilled' | 'all';
export type ShopifyCredentialSource = 'settings' | 'env' | 'none';

export interface ShopifyScopeCapabilities {
    orders: boolean;
    products: boolean;
    customers: boolean;
}

export interface ShopifyConfigStatusPayload {
    configured: boolean;
    demo: boolean;
    storeDomain: string;
    apiVersion: string;
    hasToken: boolean;
    credentialSource: ShopifyCredentialSource;
    pollMin: number;
    lowStockThreshold: number;
    scopes: {
        orders: boolean | null;
        products: boolean | null;
        customers: boolean | null;
    };
}

export interface ShopifyConnectionTestResult {
    connected: boolean;
    storeName: string;
    storeDomain: string;
    customDomain: string;
    currency: string;
    timezone: string;
    apiVersion: string;
    scopes: ShopifyScopeCapabilities;
}

export interface ShopifyOrderLineItemSummary {
    id: string;
    title: string;
    variantTitle: string;
    sku: string;
    quantity: number;
    priceAmount: number;
    formattedPrice: string;
    totalAmount: number;
    formattedTotal: string;
}

export interface ShopifyOrderSummary {
    id: number;
    orderNumber: string;
    createdAtIso: string;
    customerDisplay: string;
    customerEmail: string;
    shippingCity: string;
    shippingCountry: string;
    financialStatus: string;
    fulfillmentStatus: string;
    totalAmount: number;
    formattedTotal: string;
    currency: string;
    itemsCount: number;
    note: string;
    tags: string[];
    adminUrl: string;
    lineItems: ShopifyOrderLineItemSummary[];
}

export interface ShopifyOrdersPayload {
    configured: boolean;
    isDemo: boolean;
    storeName: string;
    storeDomain: string;
    filter: ShopifyOrderFilterMode;
    openOrdersCount: number;
    unfulfilledCount: number;
    currency: string;
    orders: ShopifyOrderSummary[];
    scopeMissing?: string;
    fetchedAt: number;
}

export interface ShopifyInventoryItem {
    productId: number;
    variantId: number;
    productTitle: string;
    variantTitle: string;
    sku: string;
    inventoryQuantity: number;
    priceAmount: number;
    formattedPrice: string;
    status: 'out_of_stock' | 'low_stock';
    adminUrl: string;
}

export interface ShopifyInventoryPayload {
    configured: boolean;
    isDemo: boolean;
    storeName: string;
    storeDomain: string;
    threshold: number;
    outOfStockCount: number;
    lowStockCount: number;
    trackedVariantsCount: number;
    items: ShopifyInventoryItem[];
    scopeMissing?: string;
    fetchedAt: number;
}

export interface ShopifyBestsellerItem {
    key: string;
    productId: number | null;
    title: string;
    variantTitle: string;
    unitsSold: number;
    ordersCount: number;
    revenueAmount: number;
    formattedRevenue: string;
    sharePercent: number;
}

export interface ShopifyBestsellersPayload {
    configured: boolean;
    isDemo: boolean;
    storeName: string;
    storeDomain: string;
    period: ShopifyPeriod;
    currency: string;
    totalUnitsSold: number;
    totalRevenueAmount: number;
    formattedTotalRevenue: string;
    items: ShopifyBestsellerItem[];
    scopeMissing?: string;
    fetchedAt: number;
}

export interface ShopifyCustomersPayload {
    configured: boolean;
    isDemo: boolean;
    storeName: string;
    storeDomain: string;
    totalCustomers: number | null;
    newCustomers7d: number | null;
    orders7dCount: number;
    repeatOrders7dCount: number;
    repeatCustomerSharePercent: number;
    fulfilledOrders7dCount: number;
    fulfillmentRatePercent: number;
    averageOrderValueAmount: number;
    averageOrderValue: string;
    currency: string;
    scopeMissing?: string;
    fetchedAt: number;
}

export type SportsLeagueMode = 'auto' | 'bl1' | 'bl2' | 'bl3' | 'dfb' | 'intl';

export interface SportsSettings {
    provider: string;
    defaultClub: string;
    defaultLeague: SportsLeagueMode;
    pollMin: number;
    showForm: boolean;
}

export type AppLanguage = 'de' | 'en';

export type AccentPreset = TailwindColorFamily;

export interface DashboardSettings {
    language: AppLanguage;
    themeMode: 'system' | 'light' | 'dark';
    accentColor: AccentPreset;
    glassMode: boolean;
    openLinksNewTab: boolean;
    mockMode: boolean;
    disabledPackages: string[];
    search: SearchSettings;
    clock: ClockSettings;
    core: CoreSettings;
    hue: HueSettings;
    fritz: FritzSettings;
    weather: WeatherSettings;
    news: NewsSettings;
    docker: DockerSettings;
    finance: FinanceSettings;
    sports: SportsSettings;
    calendar: CalendarSettings;
    household: HouseholdSettings;
    mail: MailSettings;
    mailShop: MailShopSettings;
    shop: ShopSettings;
    packageConfigs?: Record<string, Record<string, unknown>>;
}

export interface IconOption {
    value: string;
    label: string;
}

export interface ColorOption {
    value: string;
    label: string;
    swatchClass: string;
    solidCardClass: string;
    solidTextClass?: string;
}

export interface TimezoneOption {
    value: string;
    label: string;
}

export interface DragSession {
    screen: ScreenKey;
    tileId: string;
    tileEl: HTMLElement;
    ghostEl: HTMLElement | null;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    started: boolean;
    blockedSwapId: string | null;
}

export interface ResizeSession {
    screen: ScreenKey;
    tileId: string;
    startX: number;
    startY: number;
    startCols: number;
    startRows: number;
    colStep: number;
    rowStep: number;
}

export interface WidgetProps {
    widget: WidgetInstanceConfig;
    screen: ScreenKey;
    tileSize: TileSize;
    spanClass: string;
    dragClass: string;
    order: number;
    arrangeMode: boolean;
    settings: DashboardSettings;
    darkMode: boolean;
    isFullscreen?: boolean;
    slideshowActive?: boolean;
    slideshowIntervalSec?: number;
    screensConfig: Record<ScreenKey, ScreenConfig>;
    screenOrder: ScreenKey[];
    visibleWidgetsCount: (screen: ScreenKey) => number;
    widgetInstances?: WidgetInstanceConfig[];
    todos: TodoItem[];
    currentTime?: string;
    currentTimeShort?: string;
    currentDate?: string;
    onPointerDown: (
        event: React.PointerEvent<HTMLElement>,
        screen: ScreenKey,
        tileId: string,
    ) => void;
    onResizePointerDown: (
        event: React.PointerEvent<HTMLElement>,
        screen: ScreenKey,
        tileId: string,
    ) => void;
    onEdit: (screen: ScreenKey, tileId: string) => void;
    onDelete: (screen: ScreenKey, tileId: string) => void;
    onToggleClockSeconds: () => void;
    onNavigateScreen: (screen: ScreenKey) => void;
    onOpenSettings: (tab?: string, searchSubTab?: 'general' | 'bangs' | 'jumps') => void;
    onToggleArrangeMode?: () => void;
    onToggleFullscreen?: () => void;
    onToggleDarkMode: () => void;
    onCycleThemeMode?: () => void;
    onToggleLanguage?: () => void;
    onToggleGlassMode?: (screenKey?: ScreenKey) => void;
    onOpenAddWidgetModal?: (screen: ScreenKey) => void;
    onRefreshDashboard?: () => void;
    onToggleSlideshow?: (intervalSec?: number) => void;
    onFocusSearch?: (prefix?: string) => void;
    onOpenUrl: (url: string, newTab: boolean) => void;
    onUpdateTodos: (updater: (previous: TodoItem[]) => TodoItem[]) => void;
    onUpdateWidget?: (tileId: string, patch: Partial<WidgetInstanceConfig>) => void;
}

export interface BibleVerse {
    text: string;
    ref: string;
}

export interface MailItem {
    id: number;
    uid?: number;
    uidValidity?: string;
    accountId?: string;
    accountName?: string;
    accountColor?: string;
    folder?: string;
    sender: string;
    senderEmail?: string;
    subject: string;
    time: string;
    dateIso?: string;
    unread: boolean;
    hasAttachments?: boolean;
    snippet?: string;
}

export interface MailAttachmentSummary {
    filename: string;
    contentType: string;
    size: number;
}

export type SafeMailTag =
    | 'p'
    | 'br'
    | 'strong'
    | 'em'
    | 'u'
    | 's'
    | 'code'
    | 'pre'
    | 'blockquote'
    | 'ul'
    | 'ol'
    | 'li'
    | 'h1'
    | 'h2'
    | 'h3'
    | 'a'
    | 'img'
    | 'hr'
    | 'div'
    | 'table'
    | 'thead'
    | 'tbody'
    | 'tr'
    | 'th'
    | 'td';

export interface SafeMailNode {
    type: 'text' | 'element';
    text?: string;
    tag?: SafeMailTag;
    href?: string;
    src?: string;
    isRemoteImage?: boolean;
    alt?: string;
    children?: SafeMailNode[];
}

export interface MailMessageDetail extends MailItem {
    to: string[];
    cc: string[];
    textBody: string;
    contentNodes: SafeMailNode[];
    hasRemoteImages: boolean;
    attachments: MailAttachmentSummary[];
}

export interface MailInboxPayload {
    demo: boolean;
    configured: boolean;
    accountId?: string;
    accountName?: string;
    accountColor?: string;
    folder: string;
    uidValidity?: string;
    unreadCount: number;
    totalCount: number;
    messages: MailItem[];
}

export type WasteBinColor = TailwindColorFamily;

export interface WastePickupEntry {
    id: string;
    date: string;
    type: string;
    color?: WasteBinColor;
    placedOut?: boolean;
}

export interface WasteItem {
    id?: string;
    date?: string;
    type: string;
    daysLeft: number;
    dateLabel: string;
    accentColor: string;
    placedOut: boolean;
}

export type ShoppingCategory =
    | 'produce'
    | 'chilled'
    | 'bakery'
    | 'pantry'
    | 'beverages'
    | 'drugstore'
    | 'household'
    | 'other';

export interface ShoppingItem {
    id: string;
    text: string;
    quantity?: string;
    category: ShoppingCategory;
    done: boolean;
    createdAt?: string;
}

export type MealPlanSlot = 'breakfast' | 'lunch' | 'dinner';

export interface MealPlanEntry {
    id: string;
    date: string;
    slot: MealPlanSlot;
    title: string;
    ingredients?: string[];
    note?: string;
    recipeUrl?: string;
}

export type TimetableWeekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export interface TimetableBreak {
    id: string;
    label: string;
    startTime: string;
    endTime: string;
}

export interface TimetableChild {
    id: string;
    name: string;
    className?: string;
    color?: string;
    breaks: TimetableBreak[];
}

export interface TimetablePeriod {
    id: string;
    label: string;
    startTime: string;
    endTime: string;
}

export interface TimetableLesson {
    id: string;
    childId: string;
    day: TimetableWeekday;
    periodId: string;
    subject: string;
    room?: string;
    teacher?: string;
    note?: string;
}

export interface TimetableData {
    children: TimetableChild[];
    periods: TimetablePeriod[];
    lessons: TimetableLesson[];
}

export interface CalendarEntry {
    id?: string;
    sourceId?: string;
    time: string;
    endTime?: string;
    title: string;
    allDay?: boolean;
    dateIso?: string;
    startIso?: string;
    endIso?: string;
    location?: string;
    calendarName?: string;
    calendarColor?: string;
}

export interface StockQuote {
    symbol: string;
    name: string;
    price: string;
    unit: string;
    change: string;
    up: boolean;
}

export interface FxPair {
    pair: string;
    target: string;
    rate: number;
    symbol: string;
}

export interface ContainerItem {
    id: string;
    shortId?: string;
    name: string;
    image: string;
    state?: string;
    running: boolean;
    status?: string;
    uptime?: string;
    health?: 'healthy' | 'unhealthy' | 'starting' | 'none';
    stack?: string;
    ports?: string[];
    created?: number;
    cpu: string;
}

export interface PortainerEndpointItem {
    id: string;
    name: string;
    type: number;
    status: 'online' | 'offline';
    url: string;
    dockerVersion: string;
    os: string;
    architecture: string;
    totalCpu: number;
    totalMemoryBytes: number;
    runningContainers: number;
    stoppedContainers: number;
    pausedContainers: number;
    healthyContainers: number;
    unhealthyContainers: number;
    imageCount: number;
    volumeCount: number;
    stackCount: number;
    snapshotTime: number;
}

export interface PortainerStackItem {
    id: string;
    name: string;
    type: 'compose' | 'swarm' | 'kubernetes';
    status: 'active' | 'inactive';
    endpointId: string;
    serviceCount: number;
    runningCount: number;
    stoppedCount: number;
}

export interface PortainerHostMetrics {
    endpointId: string;
    endpointName: string;
    status: 'online' | 'offline';
    hostname: string;
    dockerVersion: string;
    os: string;
    architecture: string;
    totalCpu: number;
    totalMemoryBytes: number;
    runningContainers: number;
    stoppedContainers: number;
    pausedContainers: number;
    healthyContainers: number;
    unhealthyContainers: number;
    imageCount: number;
    volumeCount: number;
    stackCount: number;
    updatedAt: number;
}

export interface ServiceCheck {
    name: string;
    url: string;
    online: boolean;
    latencyMs: number;
}

export interface SportsMatchSummary {
    id: string;
    league: string;
    round: string;
    dateIso: string;
    homeTeam: string;
    awayTeam: string;
    homeShort: string;
    awayShort: string;
    homeIcon: string;
    awayIcon: string;
    homeScore: number | null;
    awayScore: number | null;
    isClubHome: boolean;
    outcome: 'W' | 'D' | 'L' | null;
    isFinished: boolean;
    isLive: boolean;
}

export interface SportsStandingSummary {
    rank: number;
    points: number;
    matches: number;
    goalDiff: number;
    league: string;
}

export interface SportsClubPayload {
    provider: string;
    queryTeam: string;
    leagueMode: SportsLeagueMode;
    teamName: string;
    teamShort: string;
    teamBadge: string;
    leagueName: string;
    standing: SportsStandingSummary | null;
    liveMatch: SportsMatchSummary | null;
    recentMatches: SportsMatchSummary[];
    nextMatches: SportsMatchSummary[];
    updatedAt: number;
}

export interface WidgetSettingsProps {
    widget: WidgetInstanceConfig;
    settings: DashboardSettings;
    screensConfig?: Record<ScreenKey, ScreenConfig>;
    screenOrder?: ScreenKey[];
    widgetInstances?: WidgetInstanceConfig[];
    todos?: TodoItem[];
    onUpdateWidget: (patch: Partial<WidgetInstanceConfig>) => void;
    onUpdateSettings: (updater: (previous: DashboardSettings) => DashboardSettings) => void;
    onUpdateTodos?: (updater: (previous: TodoItem[]) => TodoItem[]) => void;
    onToggleGlassMode?: (screenKey?: ScreenKey) => void;
}

export interface PackageSettingsProps {
    settings: DashboardSettings;
    widgetTypes: string[];
    onUpdateSettings: (updater: (previous: DashboardSettings) => DashboardSettings) => void;
    onOpenSearchSettings: () => void;
    onClockFormatChanged?: () => void;
    todos?: TodoItem[];
    onUpdateTodos?: (updater: (previous: TodoItem[]) => TodoItem[]) => void;
}

export interface DashboardPackageManifest {
    slug: string;
    name: string;
    icon: string;
    description: string;
    version?: string;
    origin?: PackageOrigin;
    defaultSettings: Partial<DashboardSettings>;
    defaultPackageConfig?: Record<string, unknown>;
    widgets: WidgetCatalogItem[];
    locales?: Partial<Record<AppLanguage, PackageLocaleBundle>>;
    customDetailUiTypes?: string[];
    commands?: PackageCommandDefinition[];
    searchProvider?: PackageSearchProvider;
    suggestionProviders?: PackageSuggestionProvider[];
    PackageSettings?: React.ComponentType<PackageSettingsProps>;
    widgetComponents: Record<string, React.ComponentType<WidgetProps>>;
    widgetSettingsComponents?: Record<string, React.ComponentType<WidgetSettingsProps>>;
}

export interface PersistedDashboardState {
    version: typeof CURRENT_STATE_VERSION;
    revision?: number;
    updatedAt?: number;
    activeProfile?: AppProfile;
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

export type UnvalidatedDashboardState = Partial<Omit<PersistedDashboardState, 'version'>> & {
    version?: number;
};
