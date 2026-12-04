import React from 'react';
import { useI18n } from '@/i18n';
import type { FritzDeviceFilterMode } from '@/packages/fritzbox/fritzHelpers';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const FritzDevicesSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const currentFilter =
        (widget.config?.defaultDeviceFilter as FritzDeviceFilterMode | undefined) || 'online';

    return (
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.fritzbox.defaultFilterLabel')}
                </label>
                <select
                    value={currentFilter}
                    onChange={(event) =>
                        onUpdateWidget({
                            config: {
                                ...(widget.config || {}),
                                defaultDeviceFilter: event.target.value,
                            },
                        })
                    }
                    className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                >
                    <option value="online">{t('packages.fritzbox.filterOnline')}</option>
                    <option value="all">{t('packages.fritzbox.filterAll')}</option>
                    <option value="wlan">{t('packages.fritzbox.filterWlan')}</option>
                    <option value="lan">{t('packages.fritzbox.filterLan')}</option>
                    <option value="guest">{t('packages.fritzbox.filterGuest')}</option>
                </select>
            </div>
        </div>
    );
};
