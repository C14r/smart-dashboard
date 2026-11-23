import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { FritzboxPackageSettings } from '@/packages/fritzbox/PackageSettings';
import { FritzStatus } from '@/packages/fritzbox/widgets/FritzStatus/FritzStatus';
import { FritzStatusSettings } from '@/packages/fritzbox/widgets/FritzStatus/FritzStatusSettings';

export const fritzboxPackageManifest: DashboardPackageManifest = {
    slug: 'fritzbox',
    name: 'FRITZ!Box',
    icon: 'ph ph-broadcast',
    description: 'DSL-Sync, Up-/Downstream, verbundene Geräte und Gast-WLAN-Schalter.',
    defaultSettings: {
        fritz: {
            host: 'fritz.box',
            username: 'dashboard-ro',
            pollSec: 30,
            guestSsid: 'Heimnetz-Gast',
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'fritzbox'),
    PackageSettings: FritzboxPackageSettings,
    widgetComponents: {
        'fritzbox:status': FritzStatus,
    },
    widgetSettingsComponents: {
        'fritzbox:status': FritzStatusSettings,
    },
};
