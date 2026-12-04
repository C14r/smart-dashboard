import { HuePackageSettings } from '@/packages/hue/PackageSettings';
import { hueCommands, hueSuggestionProviders } from '@/packages/hue/commands';
import { HueLight } from '@/packages/hue/widgets/HueLight/HueLight';
import { HueLightSettings } from '@/packages/hue/widgets/HueLight/HueLightSettings';
import { HueRoom } from '@/packages/hue/widgets/HueRoom/HueRoom';
import { HueRoomSettings } from '@/packages/hue/widgets/HueRoom/HueRoomSettings';
import { HueScene } from '@/packages/hue/widgets/HueScene/HueScene';
import { HueSceneSettings } from '@/packages/hue/widgets/HueScene/HueSceneSettings';
import { COMPACT_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const huePackageManifest: DashboardPackageManifest = {
    slug: 'hue',
    name: 'Philips Hue',
    icon: 'ph ph-lamp',
    description: 'Steuerung für Hue-Räume, Einzellampen und Lichtszenen über die Bridge.',
    origin: 'builtin',
    defaultSettings: {
        hue: {
            bridgeIp: '192.168.178.20',
            apiUser: 'hue-demo-token',
            pollSec: 5,
            transitionMs: 400,
        },
    },
    customDetailUiTypes: ['hue:room', 'hue:light', 'hue:scene'],
    commands: hueCommands,
    suggestionProviders: hueSuggestionProviders,
    widgets: [
        {
            key: 'cat-hue-room',
            type: 'hue:room',
            pkg: 'hue',
            title: 'Hue Raumschalter',
            description: 'Beleuchtung für einen Raum direkt umschalten',
            keywords: 'hue licht lampe wohnzimmer smart home',
            icon: 'ph-duotone ph-couch',
            iconColor: 'text-amber-500',
            defaultSize: '1x1',
            availableSizes: COMPACT_SIZES,
            detailLabel: 'Hue Raum-ID',
            detailValue: 'room-1',
            prodReady: true,
        },
        {
            key: 'cat-hue-light',
            type: 'hue:light',
            pkg: 'hue',
            title: 'Hue Einzellampe',
            description: 'Einzelne Lampe oder Steckdose ein- und ausschalten',
            keywords: 'hue lampe tischlampe licht schalter',
            icon: 'ph-duotone ph-lamp',
            iconColor: 'text-amber-500',
            defaultSize: '1x1',
            availableSizes: COMPACT_SIZES,
            detailLabel: 'Hue Licht-ID',
            detailValue: 'light-4',
            prodReady: true,
        },
        {
            key: 'cat-hue-scene',
            type: 'hue:scene',
            pkg: 'hue',
            title: 'Hue Lichtszene',
            description: 'Szenenwechsel per Klick (Abend, Fokus, Kino)',
            keywords: 'hue szene lichtstimmung smart home',
            icon: 'ph-duotone ph-palette',
            iconColor: 'text-amber-500',
            defaultSize: '1x1',
            availableSizes: COMPACT_SIZES,
            detailLabel: 'Standard-Szene',
            detailValue: 'Abend',
            prodReady: true,
        },
    ],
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
