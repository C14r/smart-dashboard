import React from 'react';
import { CalendarSourceSettings } from '@/packages/calendar/widgets/CalendarSourceSettings';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const CalendarMonthSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    return <CalendarSourceSettings widget={widget} onUpdateWidget={onUpdateWidget} />;
};
