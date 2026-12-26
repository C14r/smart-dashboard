import {
    VALID_ACCENT_PRESETS,
    clampNumber,
    cleanString,
    isPlainRecord,
    sanitizeAliases,
    sanitizeHttpTemplate,
    sanitizeImageOrUrl,
    sanitizeJsonValue,
    sanitizeJumpTarget,
    sanitizeOptionalBaseUrl,
    sanitizeSettingsObject,
} from './sanitizers.ts';
import { CURRENT_STATE_VERSION } from './stateMigrations.ts';
import type {
    PersistedDashboardState,
    PersistedDirectJump,
    PersistedScreenConfig,
    PersistedSearchBang,
    PersistedTodoItem,
    PersistedWidgetInstance,
} from './stateTypes.ts';
import type { AppProfile } from './storagePaths.ts';

const VALID_TILE_SIZES = new Set([
    '1x1',
    '1x2',
    '2x1',
    '2x2',
    '2x3',
    '2x4',
    '3x1',
    '3x2',
    '3x3',
    '3x4',
    '4x2',
    '5x2',
]);

const VALID_WASTE_COLORS = VALID_ACCENT_PRESETS;

function validateScreensSection(raw: Record<string, unknown>): {
    screenOrder: string[];
    screensConfig: Record<string, PersistedScreenConfig>;
    validScreens: Set<string>;
} {
    if (!Array.isArray(raw.screenOrder) || raw.screenOrder.length === 0) {
        throw new Error('screenOrder darf nicht leer sein');
    }

    const screenOrder = Array.from(
        new Set(
            raw.screenOrder
                .filter((screenKey): screenKey is string => typeof screenKey === 'string')
                .map((screenKey) => screenKey.trim())
                .filter((screenKey) => /^[a-zA-Z0-9_-]{1,64}$/.test(screenKey)),
        ),
    ).slice(0, 120);

    if (screenOrder.length === 0) {
        throw new Error('Mindestens ein gültiges Dashboard erforderlich');
    }

    if (!isPlainRecord(raw.screensConfig)) {
        throw new Error('Ungültige screensConfig');
    }

    const screensConfig: Record<string, PersistedScreenConfig> = {};
    for (const key of screenOrder) {
        const entry = raw.screensConfig[key];
        if (!isPlainRecord(entry)) {
            continue;
        }
        screensConfig[key] = {
            key,
            title: cleanString(entry.title, 80, key),
            icon: cleanString(entry.icon, 64, 'ph-squares-four'),
            description: cleanString(entry.description, 240, ''),
            tileSize: clampNumber(entry.tileSize, 88, 164, 112),
            gridGap: clampNumber(entry.gridGap, 8, 28, 14),
            backgroundImage: sanitizeImageOrUrl(entry.backgroundImage),
            backgroundDim: clampNumber(entry.backgroundDim, 0, 80, 35),
            ...(typeof entry.glassMode === 'boolean' ? { glassMode: entry.glassMode } : {}),
        };
    }

    const validScreens = new Set(Object.keys(screensConfig));
    const filteredScreenOrder = screenOrder.filter((screenKey) => validScreens.has(screenKey));
    if (filteredScreenOrder.length === 0) {
        throw new Error('Keine gültige Dashboard-Konfiguration gefunden');
    }

    return {
        screenOrder: filteredScreenOrder,
        screensConfig,
        validScreens,
    };
}

function validateTileLayoutSection(
    raw: Record<string, unknown>,
    filteredScreenOrder: string[],
): {
    tileOrders: Record<string, string[]>;
    tileSizes: Record<string, Record<string, string>>;
} {
    const tileOrders: Record<string, string[]> = {};
    if (isPlainRecord(raw.tileOrders)) {
        for (const screenKey of filteredScreenOrder) {
            const list = raw.tileOrders[screenKey];
            tileOrders[screenKey] = Array.isArray(list)
                ? list
                      .filter((id): id is string => typeof id === 'string')
                      .map((id) => id.trim())
                      .filter((id) => id.length > 0 && id.length <= 96)
                      .slice(0, 300)
                : [];
        }
    }

    const tileSizes: Record<string, Record<string, string>> = {};
    if (isPlainRecord(raw.tileSizes)) {
        for (const screenKey of filteredScreenOrder) {
            const screenSizesRaw = raw.tileSizes[screenKey];
            const cleanSizes: Record<string, string> = {};
            if (isPlainRecord(screenSizesRaw)) {
                for (const [id, sizeValue] of Object.entries(screenSizesRaw)) {
                    if (
                        id.length > 0 &&
                        id.length <= 96 &&
                        typeof sizeValue === 'string' &&
                        VALID_TILE_SIZES.has(sizeValue)
                    ) {
                        cleanSizes[id] = sizeValue;
                    }
                }
            }
            tileSizes[screenKey] = cleanSizes;
        }
    }

    return { tileOrders, tileSizes };
}

function sanitizeWidgetWasteEntries(
    rawEntries: unknown[],
): NonNullable<PersistedWidgetInstance['wasteEntries']> {
    return rawEntries
        .filter(
            (entry): entry is Record<string, unknown> =>
                isPlainRecord(entry) &&
                typeof entry.date === 'string' &&
                typeof entry.type === 'string',
        )
        .map((entry, index) => {
            const date = cleanString(entry.date, 10).trim();
            const type = cleanString(entry.type, 80).trim();
            const id = cleanString(entry.id, 64).trim() || `waste-${date}-${index}`;
            const color =
                typeof entry.color === 'string' && VALID_WASTE_COLORS.has(entry.color)
                    ? entry.color
                    : undefined;
            return {
                id,
                date,
                type,
                ...(color ? { color } : {}),
                ...(typeof entry.placedOut === 'boolean' ? { placedOut: entry.placedOut } : {}),
            };
        })
        .filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.date) && entry.type.length > 0)
        .slice(0, 300);
}

const VALID_SHOPPING_CATEGORIES = new Set([
    'produce',
    'chilled',
    'bakery',
    'pantry',
    'beverages',
    'drugstore',
    'household',
    'other',
]);

function sanitizeWidgetShoppingItems(
    rawItems: unknown[],
): NonNullable<PersistedWidgetInstance['shoppingItems']> {
    return rawItems
        .filter(
            (entry): entry is Record<string, unknown> =>
                isPlainRecord(entry) && typeof entry.text === 'string',
        )
        .map((entry, index) => {
            const text = cleanString(entry.text, 140).trim();
            const id = cleanString(entry.id, 96).trim() || `shop-${index}`;
            const quantityRaw =
                typeof entry.quantity === 'string' ? cleanString(entry.quantity, 40).trim() : '';
            const category =
                typeof entry.category === 'string' && VALID_SHOPPING_CATEGORIES.has(entry.category)
                    ? entry.category
                    : 'other';
            const createdAt =
                typeof entry.createdAt === 'string' ? cleanString(entry.createdAt, 40).trim() : '';
            return {
                id,
                text,
                ...(quantityRaw ? { quantity: quantityRaw } : {}),
                category,
                done: Boolean(entry.done),
                ...(createdAt ? { createdAt } : {}),
            };
        })
        .filter((entry) => entry.text.length > 0)
        .slice(0, 250);
}

const VALID_MEAL_SLOTS = new Set(['breakfast', 'lunch', 'dinner']);
const VALID_WASTE_HOLIDAY_REGIONS = new Set([
    'none',
    'DE',
    'DE-BW',
    'DE-BY',
    'DE-BE',
    'DE-BB',
    'DE-HB',
    'DE-HH',
    'DE-HE',
    'DE-MV',
    'DE-NI',
    'DE-NW',
    'DE-RP',
    'DE-SL',
    'DE-SN',
    'DE-ST',
    'DE-SH',
    'DE-TH',
]);

function sanitizeMealRecipeUrl(rawUrl: unknown): string | undefined {
    if (typeof rawUrl !== 'string') {
        return undefined;
    }
    const trimmed = rawUrl.trim().slice(0, 512);
    if (!trimmed) {
        return undefined;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.toString().slice(0, 512);
        }
    } catch {
        return undefined;
    }
    return undefined;
}

function sanitizeWidgetMealEntries(
    rawEntries: unknown[],
): NonNullable<PersistedWidgetInstance['mealEntries']> {
    return rawEntries
        .filter(
            (entry): entry is Record<string, unknown> =>
                isPlainRecord(entry) &&
                typeof entry.date === 'string' &&
                typeof entry.title === 'string',
        )
        .map((entry, index) => {
            const date = cleanString(entry.date, 10).trim();
            const title = cleanString(entry.title, 120).trim();
            const slot: 'breakfast' | 'lunch' | 'dinner' =
                typeof entry.slot === 'string' && VALID_MEAL_SLOTS.has(entry.slot)
                    ? (entry.slot as 'breakfast' | 'lunch' | 'dinner')
                    : 'dinner';
            const id = cleanString(entry.id, 96).trim() || `meal-${date}-${slot}-${index}`;
            const ingredients = Array.isArray(entry.ingredients)
                ? entry.ingredients
                      .filter((item): item is string => typeof item === 'string')
                      .map((item) => cleanString(item, 120).trim())
                      .filter((item) => item.length > 0)
                      .slice(0, 40)
                : undefined;
            const note =
                typeof entry.note === 'string' ? cleanString(entry.note, 400).trim() : '';
            const recipeUrl = sanitizeMealRecipeUrl(entry.recipeUrl);
            return {
                id,
                date,
                slot,
                title,
                ...(ingredients && ingredients.length > 0 ? { ingredients } : {}),
                ...(note ? { note } : {}),
                ...(recipeUrl ? { recipeUrl } : {}),
            };
        })
        .filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.date) && entry.title.length > 0)
        .slice(0, 400);
}

const VALID_TIMETABLE_DAYS = new Set(['mon', 'tue', 'wed', 'thu', 'fri']);
const TIMETABLE_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidTimetableRange(startTime: string, endTime: string): boolean {
    if (!TIMETABLE_TIME_PATTERN.test(startTime) || !TIMETABLE_TIME_PATTERN.test(endTime)) {
        return false;
    }
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    return sh * 60 + sm < eh * 60 + em;
}

function sanitizeWidgetTimetableData(
    raw: Record<string, unknown>,
): NonNullable<PersistedWidgetInstance['timetableData']> {
    const rawChildren = Array.isArray(raw.children) ? raw.children : [];
    const children = rawChildren
        .filter((entry): entry is Record<string, unknown> => isPlainRecord(entry))
        .map((entry, index) => {
            const id = cleanString(entry.id, 64).trim() || `child-${index + 1}`;
            const name = cleanString(entry.name, 60).trim();
            const className =
                typeof entry.className === 'string'
                    ? cleanString(entry.className, 30).trim()
                    : '';
            const color =
                typeof entry.color === 'string' && VALID_ACCENT_PRESETS.has(entry.color)
                    ? entry.color
                    : undefined;
            const rawBreaks = Array.isArray(entry.breaks) ? entry.breaks : [];
            const breaks = rawBreaks
                .filter((brk): brk is Record<string, unknown> => isPlainRecord(brk))
                .map((brk, breakIndex) => {
                    const label = cleanString(brk.label, 40).trim();
                    const startTime = cleanString(brk.startTime, 5).trim();
                    const endTime = cleanString(brk.endTime, 5).trim();
                    return {
                        id: cleanString(brk.id, 64).trim() || `brk-${index + 1}-${breakIndex + 1}`,
                        label,
                        startTime,
                        endTime,
                    };
                })
                .filter(
                    (brk) => brk.label.length > 0 && isValidTimetableRange(brk.startTime, brk.endTime),
                )
                .slice(0, 8);
            return {
                id,
                name,
                ...(className ? { className } : {}),
                ...(color ? { color } : {}),
                breaks,
            };
        })
        .filter((child) => child.name.length > 0)
        .slice(0, 10);

    const childIds = new Set(children.map((child) => child.id));

    const rawPeriods = Array.isArray(raw.periods) ? raw.periods : [];
    const periods = rawPeriods
        .filter((entry): entry is Record<string, unknown> => isPlainRecord(entry))
        .map((entry, index) => ({
            id: cleanString(entry.id, 64).trim() || `p-${index + 1}`,
            label: cleanString(entry.label, 40).trim(),
            startTime: cleanString(entry.startTime, 5).trim(),
            endTime: cleanString(entry.endTime, 5).trim(),
        }))
        .filter(
            (period) =>
                period.label.length > 0 && isValidTimetableRange(period.startTime, period.endTime),
        )
        .slice(0, 14);

    const periodIds = new Set(periods.map((period) => period.id));

    const rawLessons = Array.isArray(raw.lessons) ? raw.lessons : [];
    const lessons = rawLessons
        .filter((entry): entry is Record<string, unknown> => isPlainRecord(entry))
        .map((entry, index) => {
            const childId = cleanString(entry.childId, 64).trim();
            const periodId = cleanString(entry.periodId, 64).trim();
            const dayRaw = typeof entry.day === 'string' ? entry.day.trim() : '';
            const day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' = VALID_TIMETABLE_DAYS.has(dayRaw)
                ? (dayRaw as 'mon' | 'tue' | 'wed' | 'thu' | 'fri')
                : 'mon';
            const subject = cleanString(entry.subject, 60).trim();
            const room = typeof entry.room === 'string' ? cleanString(entry.room, 30).trim() : '';
            const teacher =
                typeof entry.teacher === 'string' ? cleanString(entry.teacher, 60).trim() : '';
            const note = typeof entry.note === 'string' ? cleanString(entry.note, 240).trim() : '';
            return {
                id: cleanString(entry.id, 64).trim() || `lsn-${index + 1}`,
                childId,
                day,
                periodId,
                subject,
                ...(room ? { room } : {}),
                ...(teacher ? { teacher } : {}),
                ...(note ? { note } : {}),
            };
        })
        .filter(
            (lesson) =>
                childIds.has(lesson.childId) &&
                periodIds.has(lesson.periodId) &&
                lesson.subject.length > 0,
        )
        .slice(0, 500);

    return { children, periods, lessons };
}

function validateSingleWidget(
    item: unknown,
    validScreens: Set<string>,
): PersistedWidgetInstance | null {
    if (!isPlainRecord(item)) {
        return null;
    }
    const id = cleanString(item.id, 96).trim();
    const type = cleanString(item.type, 64).trim();
    const screen = cleanString(item.screen, 64).trim();
    if (!id || !type || !validScreens.has(screen)) {
        return null;
    }

    const size =
        typeof item.size === 'string' && VALID_TILE_SIZES.has(item.size) ? item.size : '1x1';
    const availableSizes = Array.isArray(item.availableSizes)
        ? item.availableSizes.filter(
              (candidate): candidate is string =>
                  typeof candidate === 'string' && VALID_TILE_SIZES.has(candidate),
          )
        : [size];

    const widget: PersistedWidgetInstance = {
        id,
        type,
        screen,
        title: cleanString(item.title, 120, ''),
        icon: cleanString(item.icon, 96, 'ph ph-square'),
        iconColor: cleanString(item.iconColor, 120, 'text-slate-500'),
        visible: typeof item.visible === 'boolean' ? item.visible : true,
        size,
        availableSizes: availableSizes.length > 0 ? availableSizes : [size],
    };

    if (typeof item.accent === 'string') {
        widget.accent = item.accent.slice(0, 120);
    }
    if (typeof item.subtitle === 'string') {
        widget.subtitle = item.subtitle.slice(0, 240);
    }
    if (typeof item.detailLabel === 'string') {
        widget.detailLabel = item.detailLabel.slice(0, 120);
    }
    if (typeof item.detailValue === 'string') {
        widget.detailValue = item.detailValue.slice(0, 1024);
    }
    if (typeof item.articleLimit === 'number' && Number.isFinite(item.articleLimit)) {
        widget.articleLimit = clampNumber(item.articleLimit, 1, 50, 5);
    }
    if (
        item.sportLeague === 'auto' ||
        item.sportLeague === 'bl1' ||
        item.sportLeague === 'bl2' ||
        item.sportLeague === 'bl3' ||
        item.sportLeague === 'dfb' ||
        item.sportLeague === 'intl'
    ) {
        widget.sportLeague = item.sportLeague;
    }
    if (typeof item.noteContent === 'string') {
        widget.noteContent = item.noteContent.slice(0, 4000);
    }
    if (typeof item.showImages === 'boolean') {
        widget.showImages = item.showImages;
    }
    if (item.wikiLang === 'de' || item.wikiLang === 'en') {
        widget.wikiLang = item.wikiLang;
    }
    if (typeof item.countdownMin === 'number' && Number.isFinite(item.countdownMin)) {
        widget.countdownMin = clampNumber(item.countdownMin, 1, 180, 5);
    }
    if (Array.isArray(item.uptimeTargets)) {
        widget.uptimeTargets = item.uptimeTargets
            .filter(
                (target): target is Record<string, unknown> =>
                    isPlainRecord(target) &&
                    typeof target.name === 'string' &&
                    typeof target.url === 'string',
            )
            .slice(0, 8)
            .map((target) => ({
                name: cleanString(target.name, 60).trim(),
                url: cleanString(target.url, 256).trim(),
            }))
            .filter((target) => target.name.length > 0 && target.url.length > 0);
    }
    if (typeof item.hueGroupId === 'string') {
        const cleanGroup = item.hueGroupId.trim().slice(0, 64);
        if (cleanGroup) {
            widget.hueGroupId = cleanGroup;
        }
    }
    if (Array.isArray(item.wasteEntries)) {
        widget.wasteEntries = sanitizeWidgetWasteEntries(item.wasteEntries);
    }
    if (
        typeof item.wasteHolidayRegion === 'string' &&
        VALID_WASTE_HOLIDAY_REGIONS.has(item.wasteHolidayRegion)
    ) {
        widget.wasteHolidayRegion = item.wasteHolidayRegion;
    }
    if (Array.isArray(item.shoppingItems)) {
        widget.shoppingItems = sanitizeWidgetShoppingItems(item.shoppingItems);
    }
    if (
        typeof item.shoppingDefaultCategory === 'string' &&
        VALID_SHOPPING_CATEGORIES.has(item.shoppingDefaultCategory)
    ) {
        widget.shoppingDefaultCategory = item.shoppingDefaultCategory;
    }
    if (typeof item.shoppingGroupByCategory === 'boolean') {
        widget.shoppingGroupByCategory = item.shoppingGroupByCategory;
    }
    if (typeof item.shoppingCollapseDone === 'boolean') {
        widget.shoppingCollapseDone = item.shoppingCollapseDone;
    }
    if (Array.isArray(item.mealEntries)) {
        widget.mealEntries = sanitizeWidgetMealEntries(item.mealEntries);
    }
    if (Array.isArray(item.mealSlots)) {
        const cleanSlots = item.mealSlots.filter(
            (slot): slot is 'breakfast' | 'lunch' | 'dinner' =>
                typeof slot === 'string' && VALID_MEAL_SLOTS.has(slot),
        );
        if (cleanSlots.length > 0) {
            widget.mealSlots = Array.from(new Set(cleanSlots));
        }
    }
    if (typeof item.mealDefaultShoppingWidgetId === 'string') {
        const cleanShoppingId = item.mealDefaultShoppingWidgetId.trim().slice(0, 96);
        if (cleanShoppingId) {
            widget.mealDefaultShoppingWidgetId = cleanShoppingId;
        }
    }
    if (isPlainRecord(item.timetableData)) {
        widget.timetableData = sanitizeWidgetTimetableData(item.timetableData);
    }
    if (isPlainRecord(item.config)) {
        const sanitizedConfig = sanitizeJsonValue(item.config, 1);
        if (isPlainRecord(sanitizedConfig)) {
            widget.config = sanitizedConfig;
        }
    }

    return widget;
}

function validateWidgetsSection(
    raw: Record<string, unknown>,
    validScreens: Set<string>,
): PersistedWidgetInstance[] {
    if (!Array.isArray(raw.widgetInstances)) {
        throw new Error('Ungültige widgetInstances');
    }

    const widgetInstances: PersistedWidgetInstance[] = [];
    for (const item of raw.widgetInstances.slice(0, 1200)) {
        const widget = validateSingleWidget(item, validScreens);
        if (widget) {
            widgetInstances.push(widget);
        }
    }
    return widgetInstances;
}

function validateTodosSection(rawTodos: unknown): PersistedTodoItem[] {
    if (!Array.isArray(rawTodos)) {
        return [];
    }
    return rawTodos
        .filter(
            (todo): todo is Record<string, unknown> =>
                isPlainRecord(todo) && typeof todo.id === 'string' && typeof todo.text === 'string',
        )
        .slice(0, 200)
        .map((todo) => ({
            id: cleanString(todo.id, 64),
            text: cleanString(todo.text, 240),
            done: Boolean(todo.done),
        }))
        .filter((todo) => todo.id.length > 0 && todo.text.trim().length > 0);
}

function validateSearchBangsSection(rawSearchBangs: unknown): PersistedSearchBang[] {
    if (!Array.isArray(rawSearchBangs)) {
        return [];
    }
    return rawSearchBangs
        .filter((bang): bang is Record<string, unknown> => isPlainRecord(bang))
        .slice(0, 100)
        .map((bang) => {
            const prefix = cleanString(bang.prefix, 32).trim().toLowerCase();
            const urlTemplate = sanitizeHttpTemplate(bang.urlTemplate);
            const aliases = sanitizeAliases(bang.aliases);
            const baseUrl = sanitizeOptionalBaseUrl(bang.baseUrl);
            return {
                prefix: prefix.startsWith('?') ? prefix : `?${prefix.replace(/^[?!]+/, '')}`,
                name: cleanString(bang.name, 80, prefix),
                icon: cleanString(bang.icon, 64, 'ph ph-magnifying-glass'),
                urlTemplate,
                hint: cleanString(bang.hint, 120, 'Zielsuche'),
                ...(aliases.length > 0 ? { aliases } : {}),
                ...(baseUrl ? { baseUrl } : {}),
            };
        })
        .filter((bang) => bang.prefix.length > 1 && bang.urlTemplate.length > 0);
}

function validateDirectJumpsSection(rawDirectJumps: unknown): PersistedDirectJump[] {
    if (!Array.isArray(rawDirectJumps)) {
        return [];
    }
    return rawDirectJumps
        .filter((jump): jump is Record<string, unknown> => isPlainRecord(jump))
        .slice(0, 100)
        .map((jump, index) => {
            const targetType: 'url' | 'dashboard' =
                jump.targetType === 'dashboard' ? 'dashboard' : 'url';
            const prefix = cleanString(jump.prefix, 32).trim().toLowerCase();
            const target = sanitizeJumpTarget(targetType, jump.target);
            const aliases = sanitizeAliases(jump.aliases);
            return {
                id: cleanString(jump.id, 64, `dj-${index}`),
                prefix: prefix.startsWith('!') ? prefix : `!${prefix.replace(/^[?!]+/, '')}`,
                title: cleanString(jump.title, 80, prefix),
                targetType,
                target,
                ...(aliases.length > 0 ? { aliases } : {}),
            };
        })
        .filter((jump) => jump.prefix.length > 1 && jump.target.length > 0);
}

export function validateAndNormalizeState(
    raw: unknown,
    expectedVersion: number = CURRENT_STATE_VERSION,
): PersistedDashboardState {
    if (!isPlainRecord(raw)) {
        throw new Error('Ungültiger Dashboard-Status');
    }

    const { screenOrder, screensConfig, validScreens } = validateScreensSection(raw);
    const settings = sanitizeSettingsObject(raw.settings);
    const { tileOrders, tileSizes } = validateTileLayoutSection(raw, screenOrder);
    const widgetInstances = validateWidgetsSection(raw, validScreens);
    const todos = validateTodosSection(raw.todos);
    const searchBangs = validateSearchBangsSection(raw.searchBangs);
    const directJumps = validateDirectJumpsSection(raw.directJumps);

    const activeProfile: AppProfile | undefined =
        raw.activeProfile === 'demo' ||
        raw.activeProfile === 'prod' ||
        raw.activeProfile === 'showcase'
            ? raw.activeProfile
            : undefined;

    if (raw.version !== expectedVersion) {
        throw new Error(
            `Nicht unterstützte State-Version: erwartet ${expectedVersion}, erhalten ${String(raw.version)}`,
        );
    }
    const version = expectedVersion as typeof CURRENT_STATE_VERSION;

    const revision =
        typeof raw.revision === 'number' && Number.isInteger(raw.revision) && raw.revision >= 1
            ? raw.revision
            : 1;

    return {
        version,
        revision,
        updatedAt: Date.now(),
        ...(activeProfile ? { activeProfile } : {}),
        screenOrder,
        screensConfig,
        settings,
        tileOrders,
        tileSizes,
        widgetInstances,
        todos,
        searchBangs,
        directJumps,
    };
}
