import React from 'react';
import { ColorPicker } from '@/components/ColorPicker';
import { IconPickerDropdown } from '@/components/IconPickerDropdown';
import { WIDGET_COLOR_OPTIONS, WIDGET_ICON_OPTIONS } from '@/services/api';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const DashboardLinkSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    screensConfig,
    screenOrder,
    onUpdateWidget,
}) => {
    const keys =
        screenOrder && screenOrder.length > 0 ? screenOrder : Object.keys(screensConfig || {});

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Ziel-Dashboard</div>
                    <div className="text-xs text-slate-500">Dashboard, das beim Klick geöffnet wird</div>
                </div>
                <select
                    value={widget.detailValue || 'main'}
                    onChange={(e) =>
                        onUpdateWidget({
                            detailLabel: 'Ziel-Dashboard',
                            detailValue: e.target.value,
                        })
                    }
                    aria-label="Ziel-Dashboard auswählen"
                    className="w-full sm:w-auto sm:min-w-[180px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                    {keys.map((sk) => (
                        <option key={sk} value={sk}>
                            {screensConfig?.[sk]?.title || sk}
                        </option>
                    ))}
                </select>
            </div>

            <div className="py-3 space-y-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Icon</div>
                    <div className="text-xs text-slate-500">Symbol dieser Verknüpfungs-Kachel</div>
                </div>
                <IconPickerDropdown
                    value={widget.icon}
                    options={WIDGET_ICON_OPTIONS}
                    iconColorClass={widget.iconColor}
                    ariaLabel="Icon für Dashboard-Verknüpfung auswählen"
                    onChange={(icon) => onUpdateWidget({ icon })}
                />
            </div>

            <div className="py-3 space-y-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Farbe</div>
                    <div className="text-xs text-slate-500">Akzent- und Icon-Farbe der Kachel</div>
                </div>
                <ColorPicker
                    value={widget.iconColor}
                    options={WIDGET_COLOR_OPTIONS}
                    ariaLabel="Farbe für Dashboard-Verknüpfung auswählen"
                    onChange={(iconColor) => onUpdateWidget({ iconColor })}
                />
            </div>
        </div>
    );
};
