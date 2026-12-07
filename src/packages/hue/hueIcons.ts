import { normalizeIconClass } from '@/services/constants';
import { extractPhosphorSlug } from '@/services/phosphorIcons';
import type { IconOption } from '@/types/dashboard';

export const DEFAULT_HUE_WIDGET_ICONS = {
    'hue:room': 'ph-duotone ph-couch',
    'hue:light': 'ph-duotone ph-lamp',
    'hue:scene': 'ph-duotone ph-palette',
} as const;

export const HUE_ICON_OPTIONS: IconOption[] = [
    // Lights, switches & plugs
    { value: 'ph-duotone ph-lamp', label: 'Lampe' },
    { value: 'ph-duotone ph-lamp-pendant', label: 'Pendelleuchte' },
    { value: 'ph-duotone ph-lightbulb', label: 'Glühbirne' },
    { value: 'ph-duotone ph-lightbulb-filament', label: 'Filament-Lampe' },
    { value: 'ph-duotone ph-flashlight', label: 'Spot / Strahler' },
    { value: 'ph-duotone ph-sparkle', label: 'LED-Streifen / Akzent' },
    { value: 'ph-duotone ph-plug', label: 'Steckdose' },
    { value: 'ph-duotone ph-power', label: 'Schalter' },
    // Rooms & areas
    { value: 'ph-duotone ph-couch', label: 'Wohnzimmer / Sofa' },
    { value: 'ph-duotone ph-bed', label: 'Schlafzimmer / Bett' },
    { value: 'ph-duotone ph-armchair', label: 'Leseecke / Sessel' },
    { value: 'ph-duotone ph-desk', label: 'Schreibtisch' },
    { value: 'ph-duotone ph-desktop', label: 'Arbeitszimmer' },
    { value: 'ph-duotone ph-chair', label: 'Esszimmer / Stuhl' },
    { value: 'ph-duotone ph-fork-knife', label: 'Essbereich' },
    { value: 'ph-duotone ph-cooking-pot', label: 'Küche' },
    { value: 'ph-duotone ph-bathtub', label: 'Badezimmer' },
    { value: 'ph-duotone ph-shower', label: 'Dusche' },
    { value: 'ph-duotone ph-door', label: 'Flur / Eingang' },
    { value: 'ph-duotone ph-stairs', label: 'Treppe / Diele' },
    { value: 'ph-duotone ph-garage', label: 'Garage' },
    { value: 'ph-duotone ph-house', label: 'Ganzes Haus' },
    { value: 'ph-duotone ph-potted-plant', label: 'Balkon / Garten' },
    { value: 'ph-duotone ph-baby', label: 'Kinderzimmer' },
    // Scenes & moods
    { value: 'ph-duotone ph-palette', label: 'Szene / Palette' },
    { value: 'ph-duotone ph-sun', label: 'Tageslicht / Hell' },
    { value: 'ph-duotone ph-sun-horizon', label: 'Abendrot' },
    { value: 'ph-duotone ph-moon', label: 'Nachtlicht' },
    { value: 'ph-duotone ph-moon-stars', label: 'Schlummern' },
    { value: 'ph-duotone ph-film-slate', label: 'Kino / Film' },
    { value: 'ph-duotone ph-television', label: 'TV / Heimkino' },
    { value: 'ph-duotone ph-game-controller', label: 'Gaming' },
    { value: 'ph-duotone ph-music-notes', label: 'Musik / Party' },
    { value: 'ph-duotone ph-fire', label: 'Kamin / Gemütlich' },
    { value: 'ph-duotone ph-book-open', label: 'Lesen / Fokus' },
    { value: 'ph-duotone ph-coffee', label: 'Morgen / Kaffee' },
    { value: 'ph-duotone ph-wine', label: 'Dinner / Lounge' },
];

export function resolveHueSwitchIconClasses(
    rawIcon: string | undefined,
    fallbackIcon: string,
    isOn: boolean,
): string {
    const candidate = (rawIcon || '').trim() || fallbackIcon;
    const slug =
        extractPhosphorSlug(candidate) || extractPhosphorSlug(fallbackIcon) || 'lamp';
    return `${isOn ? 'ph-fill' : 'ph'} ph-${slug}`;
}

export function resolveHueStaticIconClasses(
    rawIcon: string | undefined,
    fallbackIcon: string,
): string {
    const candidate = (rawIcon || '').trim() || fallbackIcon;
    return normalizeIconClass(candidate);
}
