import { FritzboxPackageSettings } from '@/packages/fritzbox/PackageSettings';
import { FritzStatus } from '@/packages/fritzbox/widgets/FritzStatus/FritzStatus';
import { FritzStatusSettings } from '@/packages/fritzbox/widgets/FritzStatus/FritzStatusSettings';
import { CARD_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const fritzboxPackageManifest: DashboardPackageManifest = {
    slug: 'fritzbox',
    name: 'FRITZ!Box',
    icon: 'ph ph-broadcast',
    description: 'DSL-Sync, Up-/Downstream, verbundene Geräte und Gast-WLAN-Schalter.',
    origin: 'builtin',
    defaultSettings: {
        fritz: {
            host: 'fritz.box',
            username: 'dashboard-ro',
            pollSec: 30,
            guestSsid: 'Heimnetz-Gast',
        },
    },
    widgets: [
        {
            key: 'cat-fritz',
            type: 'fritzbox:status',
            pkg: 'fritzbox',
            title: 'FRITZ!Box Status',
            description: 'DSL-Sync, Up-/Downstream und Gast-WLAN-Schalter',
            keywords: 'fritzbox router wlan gast dsl internet netzwerk',
            icon: 'ph-duotone ph-broadcast',
            iconColor: 'text-red-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Anzeige-Label',
            detailValue: 'DSL Verbunden',
            prodReady: false,
        },
    ],
    PackageSettings: FritzboxPackageSettings,
    widgetComponents: {
        'fritzbox:status': FritzStatus,
    },
    widgetSettingsComponents: {
        'fritzbox:status': FritzStatusSettings,
    },
};
