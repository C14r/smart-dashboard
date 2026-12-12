import { describe, expect, it } from 'vitest';
import { sanitizeSettingsObject } from '../server/state/sanitizers.ts';
import { resolveWidgetColorOption } from '../src/services/constants.ts';
import {
    ALL_PHOSPHOR_ICON_SLUGS,
    buildPhosphorIconValue,
    extractPhosphorSlug,
    formatPhosphorIconLabel,
    normalizeScreenIconClass,
} from '../src/services/phosphorIcons.ts';
import {
    TAILWIND_COLOR_FAMILIES,
    TAILWIND_COLOR_FAMILY_KEYS,
    buildAccentCssVariables,
    getTailwindColorLabel,
    isLightTailwindColorSwatch,
    isValidTailwindColorFamily,
    mapHexToTailwindColorFamily,
    normalizeTailwindColorFamily,
    parseTailwindTextClass,
} from '../src/services/tailwindColors.ts';

describe('phosphorIcons catalog helpers', () => {
    it('exposes the full @phosphor-icons/web catalog', () => {
        expect(ALL_PHOSPHOR_ICON_SLUGS.length).toBeGreaterThanOrEqual(1500);
        expect(ALL_PHOSPHOR_ICON_SLUGS).toContain('rocket-launch');
        expect(ALL_PHOSPHOR_ICON_SLUGS).toContain('squares-four');
    });

    it('extracts slugs and formats human-readable labels cleanly', () => {
        expect(extractPhosphorSlug('ph-duotone ph-rocket-launch')).toBe('rocket-launch');
        expect(extractPhosphorSlug('ph-hard-drives')).toBe('hard-drives');
        expect(formatPhosphorIconLabel('ph-duotone ph-rocket-launch')).toBe('Rocket Launch');
        expect(formatPhosphorIconLabel('ph-qr-code')).toBe('QR Code');
        expect(formatPhosphorIconLabel('ph-usb')).toBe('USB');
    });

    it('builds icon values and normalizes screen icons for widget vs screen formats', () => {
        expect(buildPhosphorIconValue('rocket-launch', 'widget')).toBe(
            'ph-duotone ph-rocket-launch',
        );
        expect(buildPhosphorIconValue('rocket-launch', 'screen')).toBe('ph-rocket-launch');
        expect(normalizeScreenIconClass('ph-rocket-launch', 'ph-duotone')).toBe(
            'ph-duotone ph-rocket-launch',
        );
        expect(normalizeScreenIconClass('ph-rocket-launch', 'ph')).toBe('ph ph-rocket-launch');
        expect(normalizeScreenIconClass('ph-duotone ph-rocket-launch', 'ph')).toBe(
            'ph-duotone ph-rocket-launch',
        );
    });
});

describe('tailwindColors & widget/accent resolution', () => {
    it('includes all 26 Tailwind color families and validates keys', () => {
        expect(TAILWIND_COLOR_FAMILIES).toHaveLength(26);
        expect(TAILWIND_COLOR_FAMILY_KEYS).toContain('cyan');
        expect(TAILWIND_COLOR_FAMILY_KEYS).toContain('fuchsia');
        expect(isValidTailwindColorFamily('cyan')).toBe(true);
        expect(isValidTailwindColorFamily('mauve')).toBe(true);
        expect(isValidTailwindColorFamily('not-a-color')).toBe(false);
    });

    it('parses and resolves any Tailwind text class including shade and contrast', () => {
        expect(parseTailwindTextClass('text-cyan-400')).toEqual({
            family: 'cyan',
            shade: '400',
        });

        const cyanOption = resolveWidgetColorOption('text-cyan-400', 'de');
        expect(cyanOption.value).toBe('text-cyan-400');
        expect(cyanOption.swatchClass).toBe('bg-cyan-400');
        expect(cyanOption.label).toBe('Cyan 400');
        expect(cyanOption.solidCardClass).toContain('bg-cyan-400');
        expect(cyanOption.solidTextClass).toBe('text-slate-950');

        const fuchsiaOption = resolveWidgetColorOption('text-fuchsia-600', 'en');
        expect(fuchsiaOption.value).toBe('text-fuchsia-600');
        expect(fuchsiaOption.label).toBe('Fuchsia 600');
        expect(fuchsiaOption.solidTextClass).toBe('text-white');
    });

    it('builds dynamic CSS variables for extended Tailwind accent colors', () => {
        expect(buildAccentCssVariables('blue', false)).toBeNull();
        expect(buildAccentCssVariables('slate', true)).toBeNull();

        const cyanVariables = buildAccentCssVariables('cyan', false);
        expect(cyanVariables).not.toBeNull();
        expect(cyanVariables?.['--accent-600']).toBeTruthy();
        expect(cyanVariables?.['--accent-contrast']).toBe('#ffffff');

        const yellowVariables = buildAccentCssVariables('yellow', false);
        expect(yellowVariables?.['--accent-contrast']).toBe('#0f172a');

        expect(getTailwindColorLabel('rose', 'de')).toBe('Rosé');
        expect(getTailwindColorLabel('rose', 'en', '500')).toBe('Rose 500');

        expect(mapHexToTailwindColorFamily('#3b82f6')).toBe('blue');
        expect(normalizeTailwindColorFamily('text-emerald-700')).toBe('emerald');
        expect(normalizeTailwindColorFamily('#f97316')).toBe('orange');
        expect(normalizeTailwindColorFamily('unknown', 'blue')).toBe('blue');
        expect(isLightTailwindColorSwatch('amber', '500')).toBe(true);
        expect(isLightTailwindColorSwatch('blue', '500')).toBe(false);
        expect(isLightTailwindColorSwatch('blue', '200')).toBe(true);
    });

    it('accepts extended Tailwind accent colors in server settings sanitizer', () => {
        const sanitizedCyan = sanitizeSettingsObject({ accentColor: 'cyan' });
        expect(sanitizedCyan.accentColor).toBe('cyan');

        const sanitizedFuchsia = sanitizeSettingsObject({ accentColor: 'fuchsia' });
        expect(sanitizedFuchsia.accentColor).toBe('fuchsia');

        const sanitizedInvalid = sanitizeSettingsObject({ accentColor: 'invalid-color' });
        expect(sanitizedInvalid.accentColor).toBe('blue');
    });
});
