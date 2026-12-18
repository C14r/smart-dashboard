import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const DashboardStepSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const wrapAround = widget.config?.wrapAround !== false;
    const showTargetName = widget.config?.showTargetName !== false;

    const updateConfigFlag = (key: 'wrapAround' | 'showTargetName', value: boolean) => {
        onUpdateWidget({
            config: {
                ...(widget.config || {}),
                [key]: value,
            },
        });
    };

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.core.dashboardStepWrapLabel')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.dashboardStepWrapDesc')}
                    </div>
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={wrapAround}
                    onClick={() => updateConfigFlag('wrapAround', !wrapAround)}
                    className={`w-10 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                        wrapAround ? 'bg-accent-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                >
                    <span
                        className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform absolute top-1 ${
                            wrapAround ? 'translate-x-5' : 'translate-x-1'
                        }`}
                    />
                </button>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.core.dashboardStepShowTargetLabel')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.dashboardStepShowTargetDesc')}
                    </div>
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={showTargetName}
                    onClick={() => updateConfigFlag('showTargetName', !showTargetName)}
                    className={`w-10 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                        showTargetName ? 'bg-accent-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                >
                    <span
                        className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform absolute top-1 ${
                            showTargetName ? 'translate-x-5' : 'translate-x-1'
                        }`}
                    />
                </button>
            </div>
        </div>
    );
};
