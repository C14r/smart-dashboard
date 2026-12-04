import React from 'react';
import { useI18n } from '@/i18n';
import type { FritzCallFilterMode } from '@/packages/fritzbox/fritzHelpers';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const FritzCallsSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const currentFilter =
        (widget.config?.defaultCallFilter as FritzCallFilterMode | undefined) || 'all';
    const maxCalls = Number(widget.config?.maxCalls) || 25;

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
                                defaultCallFilter: event.target.value,
                            },
                        })
                    }
                    className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                >
                    <option value="all">{t('packages.fritzbox.filterAll')}</option>
                    <option value="missed">{t('packages.fritzbox.callFilterMissed')}</option>
                    <option value="incoming">{t('packages.fritzbox.callFilterIncoming')}</option>
                    <option value="outgoing">{t('packages.fritzbox.callFilterOutgoing')}</option>
                </select>
            </div>
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.fritzbox.callLimitLabel')}
                </label>
                <select
                    value={maxCalls}
                    onChange={(event) =>
                        onUpdateWidget({
                            config: {
                                ...(widget.config || {}),
                                maxCalls: Number.parseInt(event.target.value, 10) || 25,
                            },
                        })
                    }
                    className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs tabular-nums focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                </select>
            </div>
        </div>
    );
};
