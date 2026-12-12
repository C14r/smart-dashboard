import type { AppProfile, ScreenKey, WidgetInstanceConfig } from '@/types/dashboard';

export const PRODUCTION_MAIN_TITLE = 'Smart Home';

export const PRODUCTION_MAIN_DESCRIPTION =
    'Schlankes Start-Dashboard mit Uhrzeit, Aufgaben, Notizen, Lesezeichen, Host-System, Einstellungen und Dokumentation';

export const PRODUCTION_WIDGET_IDS = [
    'pkg-core-sec-productivity',
    'pkg-core-clock',
    'pkg-core-todo',
    'pkg-core-notes',
    'pkg-core-sec-system',
    'pkg-core-bookmark',
    'pkg-core-host-info',
    'pkg-core-div-system',
    'pkg-core-settings',
    'pkg-core-docs',
] as const;

export function buildProductionWidgets(
    defaultWidgets: ReadonlyArray<WidgetInstanceConfig>,
): WidgetInstanceConfig[] {
    const defaultById = new Map<string, WidgetInstanceConfig>(
        defaultWidgets.map((widget) => [widget.id, widget]),
    );
    const result: WidgetInstanceConfig[] = [];

    for (const widgetId of PRODUCTION_WIDGET_IDS) {
        const template = defaultById.get(widgetId);
        if (!template) {
            continue;
        }

        const clonedWidget: WidgetInstanceConfig = {
            ...template,
            screen: 'main',
            availableSizes: [...template.availableSizes],
            ...(template.config
                ? {
                      config: JSON.parse(JSON.stringify(template.config)) as Record<
                          string,
                          unknown
                      >,
                  }
                : {}),
        };

        if (clonedWidget.type === 'section') {
            clonedWidget.subtitle = '';
        }
        if (clonedWidget.type === 'notes') {
            clonedWidget.noteContent = '';
        }

        result.push(clonedWidget);
    }

    return result;
}

export function getDefaultTileOrdersForProfile(
    profile: AppProfile,
    demoTileOrders: Record<ScreenKey, string[]>,
): Record<ScreenKey, string[]> {
    if (profile === 'prod') {
        return {
            ...demoTileOrders,
            main: [...PRODUCTION_WIDGET_IDS],
        };
    }

    return demoTileOrders;
}
