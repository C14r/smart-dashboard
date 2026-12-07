import { describe, expect, it } from 'vitest';
import deJson from '../src/locales/de.json';
import enJson from '../src/locales/en.json';
import {
    DEFAULT_HUE_WIDGET_ICONS,
    HUE_ICON_OPTIONS,
    resolveHueStaticIconClasses,
    resolveHueSwitchIconClasses,
} from '../src/packages/hue/hueIcons.ts';
import {
    ALL_PHOSPHOR_ICON_SLUGS,
    extractPhosphorSlug,
} from '../src/services/phosphorIcons.ts';

describe('Hue widget icon options and resolution', () => {
    it('contains valid unique Phosphor icons with DE and EN translations', () => {
        const slugSet = new Set(ALL_PHOSPHOR_ICON_SLUGS);
        const deIcons = deJson.widgetIcons as Record<string, string>;
        const enIcons = enJson.widgetIcons as Record<string, string>;
        const seenValues = new Set<string>();

        for (const option of HUE_ICON_OPTIONS) {
            expect(seenValues.has(option.value)).toBe(false);
            seenValues.add(option.value);

            const slug = extractPhosphorSlug(option.value);
            expect(slugSet.has(slug)).toBe(true);
            expect(deIcons[option.value]).toBeTruthy();
            expect(enIcons[option.value]).toBeTruthy();
        }
    });

    it('resolves fill/regular switch classes for custom and fallback icons', () => {
        expect(
            resolveHueSwitchIconClasses(
                'ph-duotone ph-bed',
                DEFAULT_HUE_WIDGET_ICONS['hue:room'],
                true,
            ),
        ).toBe('ph-fill ph-bed');

        expect(
            resolveHueSwitchIconClasses(
                'ph-duotone ph-bed',
                DEFAULT_HUE_WIDGET_ICONS['hue:room'],
                false,
            ),
        ).toBe('ph ph-bed');

        expect(
            resolveHueSwitchIconClasses(
                'ph-plug',
                DEFAULT_HUE_WIDGET_ICONS['hue:light'],
                true,
            ),
        ).toBe('ph-fill ph-plug');

        expect(
            resolveHueSwitchIconClasses(
                '',
                DEFAULT_HUE_WIDGET_ICONS['hue:light'],
                false,
            ),
        ).toBe('ph ph-lamp');

        expect(
            resolveHueSwitchIconClasses(
                undefined,
                DEFAULT_HUE_WIDGET_ICONS['hue:room'],
                true,
            ),
        ).toBe('ph-fill ph-couch');
    });

    it('resolves static icon classes for skeletons and HueScene tiles', () => {
        expect(
            resolveHueStaticIconClasses(
                'ph-duotone ph-film-slate',
                DEFAULT_HUE_WIDGET_ICONS['hue:scene'],
            ),
        ).toBe('ph-duotone ph-film-slate');

        expect(
            resolveHueStaticIconClasses(
                'ph-moon-stars',
                DEFAULT_HUE_WIDGET_ICONS['hue:scene'],
            ),
        ).toBe('ph-duotone ph-moon-stars');

        expect(
            resolveHueStaticIconClasses(
                undefined,
                DEFAULT_HUE_WIDGET_ICONS['hue:scene'],
            ),
        ).toBe('ph-duotone ph-palette');
    });
});
