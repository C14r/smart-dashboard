import { FritzboxPackageSettings } from '@/packages/fritzbox/PackageSettings';
import { FritzCalls } from '@/packages/fritzbox/widgets/FritzCalls/FritzCalls';
import { FritzCallsSettings } from '@/packages/fritzbox/widgets/FritzCalls/FritzCallsSettings';
import { FritzDevices } from '@/packages/fritzbox/widgets/FritzDevices/FritzDevices';
import { FritzDevicesSettings } from '@/packages/fritzbox/widgets/FritzDevices/FritzDevicesSettings';
import { FritzGuestWifi } from '@/packages/fritzbox/widgets/FritzGuestWifi/FritzGuestWifi';
import { FritzGuestWifiSettings } from '@/packages/fritzbox/widgets/FritzGuestWifi/FritzGuestWifiSettings';
import { FritzSmartHome } from '@/packages/fritzbox/widgets/FritzSmartHome/FritzSmartHome';
import { FritzSmartHomeSettings } from '@/packages/fritzbox/widgets/FritzSmartHome/FritzSmartHomeSettings';
import { FritzStatus } from '@/packages/fritzbox/widgets/FritzStatus/FritzStatus';
import { FritzStatusSettings } from '@/packages/fritzbox/widgets/FritzStatus/FritzStatusSettings';
import { FritzTraffic } from '@/packages/fritzbox/widgets/FritzTraffic/FritzTraffic';
import { FritzTrafficSettings } from '@/packages/fritzbox/widgets/FritzTraffic/FritzTrafficSettings';
import { CARD_SIZES, FRITZ_FLEX_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const fritzboxPackageManifest: DashboardPackageManifest = {
    slug: 'fritzbox',
    name: 'FRITZ!Box',
    icon: 'ph ph-broadcast',
    description:
        'Live-Routerstatus, verbundene Mesh-Geräte, Anrufliste, FRITZ!Smart Home, Gast-WLAN mit QR-Code und DSL-Traffic.',
    origin: 'builtin',
    defaultSettings: {
        fritz: {
            host: 'fritz.box',
            username: 'dashboard-ro',
            pollSec: 30,
            guestSsid: 'Heimnetz-Gast',
            useHttps: false,
            tr64Port: 49000,
        },
    },
    customDetailUiTypes: [
        'fritzbox:devices',
        'fritzbox:calls',
        'fritzbox:smarthome',
        'fritzbox:guestwifi',
        'fritzbox:traffic',
    ],
    widgets: [
        {
            key: 'cat-fritz',
            type: 'fritzbox:status',
            pkg: 'fritzbox',
            title: 'FRITZ!Box Status',
            description: 'DSL-Sync, Up-/Downstream, externe IP und Gast-WLAN-Schalter',
            keywords: 'fritzbox router wlan gast dsl internet netzwerk status',
            icon: 'ph-duotone ph-broadcast',
            iconColor: 'text-red-500',
            defaultSize: '2x2',
            availableSizes: FRITZ_FLEX_SIZES,
            detailLabel: 'Anzeige-Label',
            detailValue: 'DSL Verbunden',
            prodReady: true,
        },
        {
            key: 'cat-fritz-devices',
            type: 'fritzbox:devices',
            pkg: 'fritzbox',
            title: 'FRITZ!Box Geräte',
            description: 'Verbundene LAN-, WLAN- und Mesh-Clients inkl. Wake-on-LAN',
            keywords: 'fritzbox geräte netzwerk mesh clients lan wlan wol wake',
            icon: 'ph-duotone ph-devices',
            iconColor: 'text-blue-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            prodReady: true,
        },
        {
            key: 'cat-fritz-calls',
            type: 'fritzbox:calls',
            pkg: 'fritzbox',
            title: 'FRITZ!Box Anrufliste',
            description: 'Eingehende, ausgehende und verpasste Anrufe im Überblick',
            keywords: 'fritzbox telefon anrufe verpasst anrufliste festnetz',
            icon: 'ph-duotone ph-phone-list',
            iconColor: 'text-emerald-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            prodReady: true,
        },
        {
            key: 'cat-fritz-smarthome',
            type: 'fritzbox:smarthome',
            pkg: 'fritzbox',
            title: 'FRITZ!Smart Home',
            description: 'FRITZ!DECT Steckdosen (Watt/kWh) und Heizkörperthermostate steuern',
            keywords: 'fritzbox smarthome dect steckdose thermostat temperatur heizung watt',
            icon: 'ph-duotone ph-plugs-connected',
            iconColor: 'text-amber-500',
            defaultSize: '2x2',
            availableSizes: FRITZ_FLEX_SIZES,
            prodReady: true,
        },
        {
            key: 'cat-fritz-guestwifi',
            type: 'fritzbox:guestwifi',
            pkg: 'fritzbox',
            title: 'FRITZ!Box Gast-WLAN',
            description: 'Gast-WLAN direkt schalten und per QR-Code teilen',
            keywords: 'fritzbox gast wlan qr code wifi passwort teilen',
            icon: 'ph-duotone ph-qr-code',
            iconColor: 'text-blue-500',
            defaultSize: '2x2',
            availableSizes: FRITZ_FLEX_SIZES,
            prodReady: true,
        },
        {
            key: 'cat-fritz-traffic',
            type: 'fritzbox:traffic',
            pkg: 'fritzbox',
            title: 'FRITZ!Box Live-Traffic',
            description: 'Aktuelle Auslastung, Verlaufsgrafik und Datenvolumen',
            keywords: 'fritzbox traffic bandbreite dsl download upload auslastung internet',
            icon: 'ph-duotone ph-chart-line-up',
            iconColor: 'text-blue-500',
            defaultSize: '2x2',
            availableSizes: FRITZ_FLEX_SIZES,
            prodReady: true,
        },
    ],
    PackageSettings: FritzboxPackageSettings,
    widgetComponents: {
        'fritzbox:status': FritzStatus,
        'fritzbox:devices': FritzDevices,
        'fritzbox:calls': FritzCalls,
        'fritzbox:smarthome': FritzSmartHome,
        'fritzbox:guestwifi': FritzGuestWifi,
        'fritzbox:traffic': FritzTraffic,
    },
    widgetSettingsComponents: {
        'fritzbox:status': FritzStatusSettings,
        'fritzbox:devices': FritzDevicesSettings,
        'fritzbox:calls': FritzCallsSettings,
        'fritzbox:smarthome': FritzSmartHomeSettings,
        'fritzbox:guestwifi': FritzGuestWifiSettings,
        'fritzbox:traffic': FritzTrafficSettings,
    },
};
