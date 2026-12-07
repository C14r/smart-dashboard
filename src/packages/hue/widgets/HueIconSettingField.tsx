import React from 'react';
import { IconPickerDropdown } from '@/components/IconPickerDropdown';
import { useI18n } from '@/i18n';
import { HUE_ICON_OPTIONS } from '@/packages/hue/hueIcons';
import type { WidgetInstanceConfig } from '@/types/dashboard';

interface HueIconSettingFieldProps {
    widget: WidgetInstanceConfig;
    defaultIcon: string;
    onUpdateWidget: (patch: Partial<WidgetInstanceConfig>) => void;
}

export const HueIconSettingField: React.FC<HueIconSettingFieldProps> = ({
    widget,
    defaultIcon,
    onUpdateWidget,
}) => {
    const { t } = useI18n();

    return (
        <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                {t('quickEdit.iconLabel')}
            </label>
            <IconPickerDropdown
                value={widget.icon || defaultIcon}
                options={HUE_ICON_OPTIONS}
                iconColorClass={widget.iconColor || 'text-amber-500'}
                ariaLabel={t('quickEdit.selectIconAria')}
                onChange={(icon) => onUpdateWidget({ icon })}
            />
        </div>
    );
};
