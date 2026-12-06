import React from 'react';
import { CalendarSourceSettings } from '@/packages/calendar/widgets/CalendarSourceSettings';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const CalendarEventsSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    return (
        <CalendarSourceSettings
            widget={widget}
            settings={settings}
            onUpdateWidget={onUpdateWidget}
            onUpdateSettings={onUpdateSettings}
        />
    );
};
