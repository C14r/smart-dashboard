import { COMPACT_SIZES } from '@/services/constants';
import type { ScreenKey, TileSize, WidgetInstanceConfig } from '@/types/dashboard';

export type GridSegment =
    | { kind: 'grid'; key: string; items: WidgetInstanceConfig[] }
    | { kind: 'section'; key: string; widget: WidgetInstanceConfig };

const EMPTY_DEFAULTS_MAP: ReadonlyMap<string, WidgetInstanceConfig> = new Map();
const EMPTY_DEFAULT_TILE_ORDERS: Record<ScreenKey, string[]> = {};

export function getAllowedSizesForTileFromState(
    tileId: string,
    widgetInstances: ReadonlyArray<WidgetInstanceConfig>,
    defaultsMap: ReadonlyMap<string, WidgetInstanceConfig> = EMPTY_DEFAULTS_MAP,
): TileSize[] {
    const defaultWidget = defaultsMap.get(tileId);
    if (defaultWidget) {
        return defaultWidget.availableSizes;
    }
    const widget = widgetInstances.find((item) => item.id === tileId);
    return widget?.availableSizes || COMPACT_SIZES;
}

export function getDefaultSizeForTileFromState(
    tileId: string,
    widgetInstances: ReadonlyArray<WidgetInstanceConfig>,
    defaultsMap: ReadonlyMap<string, WidgetInstanceConfig> = EMPTY_DEFAULTS_MAP,
): TileSize {
    const defaultWidget = defaultsMap.get(tileId);
    if (defaultWidget) {
        return defaultWidget.size;
    }
    const widget = widgetInstances.find((item) => item.id === tileId);
    if (widget?.type === 'bookmark') {
        return '2x1';
    }
    return '1x1';
}

export function getTileSizeFromMap(
    tileSizes: Record<ScreenKey, Record<string, TileSize>>,
    screenKey: ScreenKey,
    tileId: string,
    defaultSize: TileSize,
): TileSize {
    const saved = tileSizes[screenKey]?.[tileId];
    if (saved) {
        return saved;
    }
    return defaultSize;
}

export function getTileOrderIndexFromMap(
    tileOrders: Record<ScreenKey, string[]>,
    screenKey: ScreenKey,
    tileId: string,
): number {
    const list = tileOrders[screenKey] || [];
    const index = list.indexOf(tileId);
    return index === -1 ? list.length : index;
}

export function hasCustomTileOrderForScreen(
    screenKey: ScreenKey,
    tileOrders: Record<ScreenKey, string[]>,
    tileSizes: Record<ScreenKey, Record<string, TileSize>>,
    widgetInstances: ReadonlyArray<WidgetInstanceConfig>,
    defaultTileOrders: Record<ScreenKey, string[]> = EMPTY_DEFAULT_TILE_ORDERS,
    defaultsMap: ReadonlyMap<string, WidgetInstanceConfig> = EMPTY_DEFAULTS_MAP,
): boolean {
    const currentOrder = tileOrders[screenKey] || [];
    const defaultOrder =
        defaultTileOrders[screenKey] ||
        widgetInstances.filter((item) => item.screen === screenKey).map((item) => item.id);
    const orderChanged =
        currentOrder.length !== defaultOrder.length ||
        currentOrder.some((id, index) => id !== defaultOrder[index]);
    if (orderChanged) {
        return true;
    }
    const currentSizes = tileSizes[screenKey] || {};
    return defaultOrder.some(
        (id) =>
            currentSizes[id] !==
            getDefaultSizeForTileFromState(id, widgetInstances, defaultsMap),
    );
}

export function buildGridSegments(
    widgets: ReadonlyArray<WidgetInstanceConfig>,
    tileOrders: Record<ScreenKey, string[]>,
    screenKey: ScreenKey,
    arrangeMode: boolean,
): { segments: GridSegment[]; lastGridIndex: number } {
    const orderedWidgets = [...widgets].sort(
        (left, right) =>
            getTileOrderIndexFromMap(tileOrders, screenKey, left.id) -
            getTileOrderIndexFromMap(tileOrders, screenKey, right.id),
    );

    const segments: GridSegment[] = [];
    let currentItems: WidgetInstanceConfig[] = [];
    let gridCounter = 0;

    for (const widget of orderedWidgets) {
        if (widget.type === 'section' || widget.type === 'divider') {
            if (!widget.visible) {
                continue;
            }
            if (currentItems.length > 0) {
                segments.push({
                    kind: 'grid',
                    key: `grid-${gridCounter++}`,
                    items: currentItems,
                });
                currentItems = [];
            }
            segments.push({
                kind: 'section',
                key: `section-${widget.id}`,
                widget,
            });
        } else {
            currentItems.push(widget);
        }
    }

    if (currentItems.length > 0 || (arrangeMode && segments.length === 0)) {
        segments.push({
            kind: 'grid',
            key: `grid-${gridCounter++}`,
            items: currentItems,
        });
    }

    if (arrangeMode && segments[segments.length - 1]?.kind === 'section') {
        segments.push({
            kind: 'grid',
            key: `grid-${gridCounter}`,
            items: [],
        });
    }

    const lastGridIndex = segments.reduce(
        (accumulator, segment, index) => (segment.kind === 'grid' ? index : accumulator),
        -1,
    );

    return { segments, lastGridIndex };
}
