import { translate } from '@/i18n';
import type { LiveToolResult } from '@/packages/core/suggestions/tools/types';
import type { AppLanguage } from '@/types/dashboard';

export function tryConvertColor(rawInput: string, lang: AppLanguage): LiveToolResult | null {
    const trimmed = rawInput.trim();
    const match = trimmed.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
    if (!match) {
        return null;
    }

    let hex = match[1];
    if (hex.length === 3) {
        hex = hex
            .split('')
            .map((character) => character + character)
            .join('');
    }
    const red = Number.parseInt(hex.slice(0, 2), 16);
    const green = Number.parseInt(hex.slice(2, 4), 16);
    const blue = Number.parseInt(hex.slice(4, 6), 16);
    const rgbString = `rgb(${red}, ${green}, ${blue})`;
    const normalizedHex = `#${hex.toLowerCase()}`;

    return {
        id: 'conv-color',
        kind: 'converter',
        title: rgbString,
        meta: `${normalizedHex.toUpperCase()} · ${translate(lang, 'search.liveTools.clickToCopy')}`,
        typeLabel: translate(lang, 'search.types.converter'),
        originLabel: 'Hex → RGB',
        copyValue: rgbString,
        colorSwatchHex: normalizedHex,
        icon: 'ph-duotone ph-palette',
        iconColor: 'text-red-500',
    };
}
