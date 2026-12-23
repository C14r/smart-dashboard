import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

type StepToggleKey = 'wrapAround' | 'showTargetName' | 'useTargetIcon' | 'showTargetDescription';

export const DashboardStepSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const wrapAround = widget.config?.wrapAround !== false;
    const showTargetName = widget.config?.showTargetName !== false;
    const useTargetIcon = widget.config?.useTargetIcon === true;
    const showTargetDescription = widget.config?.showTargetDescription === true;

    const updateConfigFlag = (key: StepToggleKey, value: boolean) => {
        onUpdateWidget({
            config: {
                ...(widget.config || {}),
                [key]: value,
            },
        });
    };

    const rows: Array<{
        key: StepToggleKey;
        label: string;
        description: string;
        checked: boolean;
    }> = [
        {
            key: 'wrapAround',
            label: t('packages.core.dashboardStepWrapLabel'),
            description: t('packages.core.dashboardStepWrapDesc'),
            checked: wrapAround,
        },
        {
            key: 'showTargetName',
            label: t('packages.core.dashboardStepShowTargetLabel'),
            description: t('packages.core.dashboardStepShowTargetDesc'),
            checked: showTargetName,
        },
        {
            key: 'useTargetIcon',
            label: t('packages.core.dashboardStepUseTargetIconLabel'),
            description: t('packages.core.dashboardStepUseTargetIconDesc'),
            checked: useTargetIcon,
        },
        {
            key: 'showTargetDescription',
            label: t('packages.core.dashboardStepShowTargetDescLabel'),
            description: t('packages.core.dashboardStepShowTargetDescDesc'),
            checked: showTargetDescription,
        },
    ];

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            {rows.map((row) => (
                <div key={row.key} className="py-3 flex items-center justify-between gap-4">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">{row.label}</div>
                        <div className="text-xs text-slate-500">{row.description}</div>
                    </div>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={row.checked}
                        onClick={() => updateConfigFlag(row.key, !row.checked)}
                        className={`w-10 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                            row.checked ? 'bg-accent-600' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                    >
                        <span
                            className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform absolute top-1 ${
                                row.checked ? 'translate-x-5' : 'translate-x-1'
                            }`}
                        />
                    </button>
                </div>
            ))}
        </div>
    );
};
