import React from 'react';
import { ColorPicker } from '@/components/ColorPicker';
import { IconPickerDropdown } from '@/components/IconPickerDropdown';
import { resolveScreenTitle, useI18n } from '@/i18n';
import {
    WIDGET_COLOR_OPTIONS,
    WIDGET_ICON_OPTIONS,
    normalizeIconClass,
} from '@/services/constants';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const DashboardLinkSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    screensConfig,
    screenOrder,
    onUpdateWidget,
}) => {
    const { t, lang } = useI18n();
    const keys =
        screenOrder && screenOrder.length > 0 ? screenOrder : Object.keys(screensConfig || {});
    const targetScreenKey = (widget.detailValue || '').trim() || 'main';
    const targetConfig = screensConfig?.[targetScreenKey];
    const targetIcon = normalizeIconClass(
        targetConfig?.icon || 'ph-duotone ph-squares-four',
    );

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.core.targetDashboard')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.targetDashboardDesc')}
                    </div>
                </div>
                <select
                    value={widget.detailValue || 'main'}
                    onChange={(e) =>
                        onUpdateWidget({
                            detailLabel: t('packages.core.targetDashboard'),
                            detailValue: e.target.value,
                        })
                    }
                    aria-label={t('packages.core.selectTargetDashboardAria')}
                    className="w-full sm:w-auto sm:min-w-[180px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-accent-500 cursor-pointer"
                >
                    {keys.map((sk) => {
                        const config = screensConfig?.[sk];
                        return (
                            <option key={sk} value={sk}>
                                {config ? resolveScreenTitle(config, lang) : sk}
                            </option>
                        );
                    })}
                </select>
            </div>

            <div className="py-3 space-y-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">{t('quickEdit.iconLabel')}</div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.dashboardLinkIconDesc')}
                    </div>
                </div>
                <IconPickerDropdown
                    value={widget.icon}
                    options={WIDGET_ICON_OPTIONS}
                    iconColorClass={widget.iconColor}
                    ariaLabel={t('packages.core.selectLinkIconAria')}
                    allowEmpty
                    emptyLabel={t('packages.core.dashboardLinkAutoIconOption')}
                    emptyIconClass={targetIcon}
                    onChange={(icon) => onUpdateWidget({ icon })}
                />
            </div>

            <div className="py-3 space-y-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">{t('quickEdit.colorLabel')}</div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.dashboardLinkColorDesc')}
                    </div>
                </div>
                <ColorPicker
                    value={widget.iconColor}
                    options={WIDGET_COLOR_OPTIONS}
                    ariaLabel={t('packages.core.selectLinkColorAria')}
                    onChange={(iconColor) => onUpdateWidget({ iconColor })}
                />
            </div>
        </div>
    );
};
