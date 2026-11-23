import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { HuePackageSettings } from '@/packages/hue/PackageSettings';
import { HueLight } from '@/packages/hue/widgets/HueLight/HueLight';
import { HueLightSettings } from '@/packages/hue/widgets/HueLight/HueLightSettings';
import { HueRoom } from '@/packages/hue/widgets/HueRoom/HueRoom';
import { HueRoomSettings } from '@/packages/hue/widgets/HueRoom/HueRoomSettings';
import { HueScene } from '@/packages/hue/widgets/HueScene/HueScene';
import { HueSceneSettings } from '@/packages/hue/widgets/HueScene/HueSceneSettings';

export const huePackageManifest: DashboardPackageManifest = {
    slug: 'hue',
    name: 'Philips Hue',
    icon: 'ph ph-lamp',
    description: 'Steuerung für Hue-Räume, Einzellampen und Lichtszenen über die Bridge.',
    defaultSettings: {
        hue: {
            bridgeIp: '192.168.178.20',
            apiUser: 'hue-demo-token',
            pollSec: 5,
            transitionMs: 400,
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'hue'),
    PackageSettings: HuePackageSettings,
    widgetComponents: {
        'hue:room': HueRoom,
        'hue:light': HueLight,
        'hue:scene': HueScene,
    },
    widgetSettingsComponents: {
        'hue:room': HueRoomSettings,
        'hue:light': HueLightSettings,
        'hue:scene': HueSceneSettings,
    },
};
