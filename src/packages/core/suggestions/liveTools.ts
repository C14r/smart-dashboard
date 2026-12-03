import { getIntlLocale, translate } from '@/i18n';
import type { AppLanguage } from '@/types/dashboard';

export interface LiveToolResult {
    id: string;
    kind: 'calculator' | 'converter';
    title: string;
    meta: string;
    typeLabel: string;
    originLabel: string;
    copyValue: string;
    icon: string;
    iconColor: string;
    colorSwatchHex?: string;
}

function formatNumberLocale(value: number, lang: AppLanguage, maxDecimals = 6): string {
    if (!Number.isFinite(value)) {
        return '';
    }
    const rounded = Math.abs(value) < 1e-12 ? 0 : Number(value.toPrecision(12));
    return new Intl.NumberFormat(getIntlLocale(lang), {
        maximumFractionDigits: maxDecimals,
    }).format(rounded);
}

function parseLocaleNumber(rawInput: string): number | null {
    const clean = rawInput.trim().replace(/\s+/g, '');
    if (!clean) {
        return null;
    }
    let normalized: string;
    if (/^\d{1,3}(\.\d{3})+,\d+$/.test(clean)) {
        normalized = clean.replace(/\./g, '').replace(',', '.');
    } else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(clean)) {
        normalized = clean.replace(/,/g, '');
    } else {
        normalized = clean.replace(',', '.');
    }
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(normalized)) {
        return null;
    }
    const parsedNumber = Number(normalized);
    return Number.isFinite(parsedNumber) ? parsedNumber : null;
}

type MathToken =
    | { type: 'num'; value: number; hasPercent: boolean }
    | { type: 'op'; value: '+' | '-' | '*' | '/' }
    | { type: 'paren'; value: '(' | ')' };

function tokenizeMath(input: string): MathToken[] | null {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 120) {
        return null;
    }
    if (!/[+\-*/%]/.test(trimmed)) {
        return null;
    }
    if (/https?:|^\d{4}-\d{2}-\d{2}$|^\d+\.\d+\.\d+/i.test(trimmed)) {
        return null;
    }

    const tokens: MathToken[] = [];
    let index = 0;

    while (index < trimmed.length) {
        const character = trimmed[index];
        if (/\s/.test(character)) {
            index++;
            continue;
        }
        if (character === '(' || character === ')') {
            tokens.push({ type: 'paren', value: character });
            index++;
            continue;
        }
        if (character === '+' || character === '-' || character === '*' || character === '/') {
            const previous = tokens[tokens.length - 1];
            const canBeUnary =
                (character === '+' || character === '-') &&
                (!previous ||
                    (previous.type === 'paren' && previous.value === '(') ||
                    previous.type === 'op');
            if (canBeUnary) {
                let lookaheadIndex = index + 1;
                while (lookaheadIndex < trimmed.length && /\s/.test(trimmed[lookaheadIndex])) {
                    lookaheadIndex++;
                }
                if (lookaheadIndex < trimmed.length && /[\d.,]/.test(trimmed[lookaheadIndex])) {
                    const numberMatch = trimmed
                        .slice(index)
                        .match(/^[+-]\s*(\d+(?:[.,]\d+)?|\.\d+)(\s*%)?/);
                    if (numberMatch) {
                        const rawNumber = numberMatch[1].replace(',', '.');
                        const value = Number(`${character === '-' ? '-' : ''}${rawNumber}`);
                        if (!Number.isFinite(value)) {
                            return null;
                        }
                        tokens.push({
                            type: 'num',
                            value,
                            hasPercent: Boolean(numberMatch[2]),
                        });
                        index += numberMatch[0].length;
                        continue;
                    }
                }
            }
            tokens.push({ type: 'op', value: character });
            index++;
            continue;
        }
        if (/\d/.test(character) || character === '.' || character === ',') {
            const match = trimmed.slice(index).match(/^(\d+(?:[.,]\d+)?|[.,]\d+)(\s*%)?/);
            if (!match) {
                return null;
            }
            const rawNumber = match[1].replace(',', '.');
            const value = Number(rawNumber);
            if (!Number.isFinite(value)) {
                return null;
            }
            tokens.push({ type: 'num', value, hasPercent: Boolean(match[2]) });
            index += match[0].length;
            continue;
        }
        return null;
    }

    if (tokens.length === 0) {
        return null;
    }
    const hasOperator = tokens.some((token) => token.type === 'op');
    const hasPercent = tokens.some((token) => token.type === 'num' && token.hasPercent);
    if (!hasOperator && !hasPercent) {
        return null;
    }
    return tokens;
}

function evaluateMathTokens(tokens: MathToken[]): number | null {
    let position = 0;

    const peek = (): MathToken | undefined => tokens[position];
    const consume = (): MathToken | undefined => tokens[position++];

    const parsePrimary = (): { value: number; isPercent: boolean } | null => {
        const token = peek();
        if (!token) {
            return null;
        }
        if (token.type === 'num') {
            consume();
            return { value: token.value, isPercent: token.hasPercent };
        }
        if (token.type === 'paren' && token.value === '(') {
            consume();
            const inner = parseAddSub();
            if (inner === null) {
                return null;
            }
            const close = consume();
            if (!close || close.type !== 'paren' || close.value !== ')') {
                return null;
            }
            return { value: inner, isPercent: false };
        }
        return null;
    };

    const parseMulDiv = (): { value: number; isPercent: boolean } | null => {
        const left = parsePrimary();
        if (!left) {
            return null;
        }
        let accumulator = left.isPercent ? left.value / 100 : left.value;
        let singlePercent = left.isPercent;

        while (true) {
            const operator = peek();
            if (
                !operator ||
                operator.type !== 'op' ||
                (operator.value !== '*' && operator.value !== '/')
            ) {
                break;
            }
            consume();
            singlePercent = false;
            const right = parsePrimary();
            if (!right) {
                return null;
            }
            const rightValue = right.isPercent ? right.value / 100 : right.value;
            if (operator.value === '*') {
                accumulator = accumulator * rightValue;
            } else {
                if (rightValue === 0) {
                    return null;
                }
                accumulator = accumulator / rightValue;
            }
        }
        return { value: accumulator, isPercent: singlePercent };
    };

    const parseAddSub = (): number | null => {
        const left = parseMulDiv();
        if (!left) {
            return null;
        }
        let accumulator = left.value;

        while (true) {
            const operator = peek();
            if (
                !operator ||
                operator.type !== 'op' ||
                (operator.value !== '+' && operator.value !== '-')
            ) {
                break;
            }
            consume();
            const right = parseMulDiv();
            if (!right) {
                return null;
            }
            const delta = right.isPercent ? accumulator * right.value : right.value;
            accumulator = operator.value === '+' ? accumulator + delta : accumulator - delta;
        }
        return accumulator;
    };

    const result = parseAddSub();
    if (result === null || position !== tokens.length || !Number.isFinite(result)) {
        return null;
    }
    return result;
}

function tryEvaluateMath(rawInput: string, lang: AppLanguage): LiveToolResult | null {
    const cleaned = rawInput.trim().replace(/^=\s*/, '');
    const tokens = tokenizeMath(cleaned);
    if (!tokens) {
        return null;
    }
    const result = evaluateMathTokens(tokens);
    if (result === null) {
        return null;
    }

    const formatted = formatNumberLocale(result, lang, 6);
    if (!formatted) {
        return null;
    }

    return {
        id: 'calc-result',
        kind: 'calculator',
        title: `= ${formatted}`,
        meta: cleaned,
        typeLabel: translate(lang, 'search.types.calculator'),
        originLabel: translate(lang, 'search.liveTools.clickToCopy'),
        copyValue: formatted,
        icon: 'ph-duotone ph-calculator',
        iconColor: 'text-emerald-600 dark:text-emerald-400',
    };
}

const LENGTH_TO_METERS: Record<string, { factor: number; label: string }> = {
    km: { factor: 1000, label: 'km' },
    m: { factor: 1, label: 'm' },
    cm: { factor: 0.01, label: 'cm' },
    mm: { factor: 0.001, label: 'mm' },
    mi: { factor: 1609.344, label: 'mi' },
    ft: { factor: 0.3048, label: 'ft' },
    in: { factor: 0.0254, label: 'in' },
};

const WEIGHT_TO_KILOGRAMS: Record<string, { factor: number; label: string }> = {
    kg: { factor: 1, label: 'kg' },
    g: { factor: 0.001, label: 'g' },
    lbs: { factor: 0.45359237, label: 'lbs' },
    lb: { factor: 0.45359237, label: 'lbs' },
    oz: { factor: 0.028349523125, label: 'oz' },
};

function convertLength(
    value: number,
    fromUnit: string,
    targetUnit?: string,
): { primary: string; summary: string; copy: string } {
    const meters = value * LENGTH_TO_METERS[fromUnit].factor;
    const defaultTarget =
        fromUnit === 'km'
            ? 'mi'
            : fromUnit === 'mi'
              ? 'km'
              : fromUnit === 'm'
                ? 'ft'
                : fromUnit === 'ft'
                  ? 'm'
                  : fromUnit === 'cm'
                    ? 'in'
                    : fromUnit === 'mm'
                      ? 'in'
                      : 'cm';
    const destination = targetUnit && LENGTH_TO_METERS[targetUnit] ? targetUnit : defaultTarget;
    const destinationValue = meters / LENGTH_TO_METERS[destination].factor;
    const extras: string[] = [];
    for (const candidate of ['km', 'm', 'cm', 'mi', 'ft', 'in']) {
        if (candidate === fromUnit || candidate === destination) {
            continue;
        }
        const candidateValue = meters / LENGTH_TO_METERS[candidate].factor;
        if (candidateValue >= 0.01 && candidateValue <= 100_000) {
            extras.push(`${Number(candidateValue.toFixed(2))} ${candidate}`);
        }
        if (extras.length >= 2) {
            break;
        }
    }
    return {
        primary: destination,
        summary: extras.join(' · '),
        copy: `${Number(destinationValue.toFixed(4))} ${LENGTH_TO_METERS[destination].label}`,
    };
}

function convertWeight(
    value: number,
    fromUnit: string,
    targetUnit?: string,
): { destinationLabel: string; destinationValue: number; summary: string } {
    const kilograms = value * WEIGHT_TO_KILOGRAMS[fromUnit].factor;
    const defaultTarget =
        fromUnit === 'kg'
            ? 'lbs'
            : fromUnit === 'lbs' || fromUnit === 'lb'
              ? 'kg'
              : fromUnit === 'g'
                ? 'oz'
                : 'g';
    const destination =
        targetUnit && WEIGHT_TO_KILOGRAMS[targetUnit] ? targetUnit : defaultTarget;
    const destinationValue = kilograms / WEIGHT_TO_KILOGRAMS[destination].factor;
    const alternateUnit = destination === 'kg' ? 'g' : destination === 'lbs' ? 'oz' : 'kg';
    const alternateValue = kilograms / WEIGHT_TO_KILOGRAMS[alternateUnit].factor;
    return {
        destinationLabel: WEIGHT_TO_KILOGRAMS[destination].label,
        destinationValue,
        summary: `${Number(alternateValue.toFixed(2))} ${WEIGHT_TO_KILOGRAMS[alternateUnit].label}`,
    };
}

function normalizeTemperatureUnit(rawUnit: string): 'C' | 'F' | 'K' | null {
    const clean = rawUnit.replace(/°/g, '').trim().toLowerCase();
    if (clean === 'c' || clean === 'celsius') {
        return 'C';
    }
    if (clean === 'f' || clean === 'fahrenheit') {
        return 'F';
    }
    if (clean === 'k' || clean === 'kelvin') {
        return 'K';
    }
    return null;
}

function convertTemperature(
    value: number,
    fromUnit: 'C' | 'F' | 'K',
    toUnit?: 'C' | 'F' | 'K',
): { destination: 'C' | 'F' | 'K'; destinationValue: number; secondary: string } {
    const celsius =
        fromUnit === 'C'
            ? value
            : fromUnit === 'F'
              ? ((value - 32) * 5) / 9
              : value - 273.15;
    const fahrenheit = (celsius * 9) / 5 + 32;
    const kelvin = celsius + 273.15;
    const destination: 'C' | 'F' | 'K' =
        toUnit && toUnit !== fromUnit
            ? toUnit
            : fromUnit === 'C'
              ? 'F'
              : fromUnit === 'F'
                ? 'C'
                : 'C';
    const destinationValue =
        destination === 'C' ? celsius : destination === 'F' ? fahrenheit : kelvin;

    const others: string[] = [];
    if (fromUnit !== 'C' && destination !== 'C') {
        others.push(`${celsius.toFixed(1)} °C`);
    }
    if (fromUnit !== 'F' && destination !== 'F') {
        others.push(`${fahrenheit.toFixed(1)} °F`);
    }
    if (fromUnit !== 'K' && destination !== 'K') {
        others.push(`${kelvin.toFixed(1)} K`);
    }

    return { destination, destinationValue, secondary: others.join(' · ') };
}

function tryConvertCssUnit(
    numericValue: number,
    rawNumberText: string,
    fromRaw: string,
    toRaw: string | undefined,
    lang: AppLanguage,
): LiveToolResult | null {
    if (fromRaw === 'px' && (!toRaw || toRaw === 'rem')) {
        const remValue = numericValue / 16;
        return {
            id: 'conv-css',
            kind: 'converter',
            title: `${formatNumberLocale(remValue, lang, 4)} rem`,
            meta: translate(lang, 'search.liveTools.cssBase', { value: rawNumberText, unit: 'px' }),
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: 'CSS px → rem',
            copyValue: `${Number(remValue.toFixed(4))}rem`,
            icon: 'ph-duotone ph-arrows-left-right',
            iconColor: 'text-indigo-600 dark:text-indigo-400',
        };
    }
    if (fromRaw === 'rem' && (!toRaw || toRaw === 'px')) {
        const pixelValue = numericValue * 16;
        return {
            id: 'conv-css',
            kind: 'converter',
            title: `${formatNumberLocale(pixelValue, lang, 2)} px`,
            meta: translate(lang, 'search.liveTools.cssBase', {
                value: rawNumberText,
                unit: 'rem',
            }),
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: 'CSS rem → px',
            copyValue: `${Number(pixelValue.toFixed(2))}px`,
            icon: 'ph-duotone ph-arrows-left-right',
            iconColor: 'text-indigo-600 dark:text-indigo-400',
        };
    }
    return null;
}

function tryConvertLengthOrWeight(
    trimmed: string,
    numericValue: number,
    fromRaw: string,
    toRaw: string | undefined,
    lang: AppLanguage,
): LiveToolResult | null {
    if (LENGTH_TO_METERS[fromRaw] && (!toRaw || LENGTH_TO_METERS[toRaw])) {
        const conversion = convertLength(numericValue, fromRaw, toRaw);
        const targetValue =
            (numericValue * LENGTH_TO_METERS[fromRaw].factor) /
            LENGTH_TO_METERS[conversion.primary].factor;
        const unitLabel = LENGTH_TO_METERS[conversion.primary].label;
        return {
            id: 'conv-length',
            kind: 'converter',
            title: `${formatNumberLocale(targetValue, lang, 4)} ${unitLabel}`,
            meta: conversion.summary ? `${trimmed} · ${conversion.summary}` : trimmed,
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: translate(lang, 'search.liveTools.length'),
            copyValue: `${Number(targetValue.toFixed(4))} ${unitLabel}`,
            icon: 'ph-duotone ph-ruler',
            iconColor: 'text-sky-600 dark:text-sky-400',
        };
    }

    if (WEIGHT_TO_KILOGRAMS[fromRaw] && (!toRaw || WEIGHT_TO_KILOGRAMS[toRaw])) {
        const conversion = convertWeight(numericValue, fromRaw, toRaw);
        return {
            id: 'conv-weight',
            kind: 'converter',
            title: `${formatNumberLocale(conversion.destinationValue, lang, 3)} ${conversion.destinationLabel}`,
            meta: conversion.summary ? `${trimmed} · ${conversion.summary}` : trimmed,
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: translate(lang, 'search.liveTools.weight'),
            copyValue: `${Number(conversion.destinationValue.toFixed(3))} ${conversion.destinationLabel}`,
            icon: 'ph-duotone ph-scales',
            iconColor: 'text-amber-600 dark:text-amber-400',
        };
    }

    return null;
}

function tryConvertUnits(rawInput: string, lang: AppLanguage): LiveToolResult | null {
    const trimmed = rawInput.trim();
    const match = trimmed.match(
        /^([+-]?\d+(?:[.,]\d+)?)\s*(°?[a-zA-Z]+)(?:\s+(?:in|to|nach|->)\s+(°?[a-zA-Z]+))?$/i,
    );
    if (!match) {
        return null;
    }

    const numericValue = parseLocaleNumber(match[1]);
    if (numericValue === null) {
        return null;
    }

    const fromRaw = match[2].toLowerCase();
    const toRaw = match[3]?.toLowerCase();

    const cssResult = tryConvertCssUnit(numericValue, match[1], fromRaw, toRaw, lang);
    if (cssResult) {
        return cssResult;
    }

    const lengthOrWeightResult = tryConvertLengthOrWeight(
        trimmed,
        numericValue,
        fromRaw,
        toRaw,
        lang,
    );
    if (lengthOrWeightResult) {
        return lengthOrWeightResult;
    }

    const fromTemperature = normalizeTemperatureUnit(fromRaw);
    const toTemperature = toRaw ? normalizeTemperatureUnit(toRaw) : undefined;
    if (
        fromTemperature &&
        (fromRaw.includes('°') ||
            toTemperature ||
            fromRaw.length > 1 ||
            fromTemperature === 'C' ||
            fromTemperature === 'F' ||
            fromTemperature === 'K')
    ) {
        if (toRaw && !toTemperature) {
            return null;
        }
        const conversion = convertTemperature(
            numericValue,
            fromTemperature,
            toTemperature || undefined,
        );
        const unitSymbol = conversion.destination === 'K' ? 'K' : `°${conversion.destination}`;
        return {
            id: 'conv-temp',
            kind: 'converter',
            title: `${formatNumberLocale(conversion.destinationValue, lang, 2)} ${unitSymbol}`,
            meta: conversion.secondary ? `${trimmed} · ${conversion.secondary}` : trimmed,
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: translate(lang, 'search.liveTools.temperature'),
            copyValue: `${Number(conversion.destinationValue.toFixed(2))} ${unitSymbol}`,
            icon: 'ph-duotone ph-thermometer',
            iconColor: 'text-orange-600 dark:text-orange-400',
        };
    }

    return null;
}

function tryConvertColor(rawInput: string, lang: AppLanguage): LiveToolResult | null {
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
        meta: `${normalizedHex.toUpperCase()} · ${translate(lang, 'search.liveTools.clickToCopyRgb')}`,
        typeLabel: translate(lang, 'search.types.converter'),
        originLabel: 'Hex → RGB',
        copyValue: rgbString,
        colorSwatchHex: normalizedHex,
        icon: 'ph-duotone ph-palette',
        iconColor: 'text-red-500',
    };
}

function tryConvertTimestamp(rawInput: string, lang: AppLanguage): LiveToolResult | null {
    const trimmed = rawInput.trim();
    const locale = getIntlLocale(lang);
    const unixLabel = translate(lang, 'search.liveTools.unixTimestamp');
    const converterLabel = translate(lang, 'search.types.converter');

    if (trimmed.toLowerCase() === 'now') {
        const nowSeconds = Math.floor(Date.now() / 1000);
        const readable = new Date(nowSeconds * 1000).toLocaleString(locale, {
            dateStyle: 'medium',
            timeStyle: 'medium',
        });
        return {
            id: 'conv-unix-now',
            kind: 'converter',
            title: String(nowSeconds),
            meta: `${readable} · ${unixLabel}`,
            typeLabel: converterLabel,
            originLabel: unixLabel,
            copyValue: String(nowSeconds),
            icon: 'ph-duotone ph-clock-countdown',
            iconColor: 'text-violet-600 dark:text-violet-400',
        };
    }

    if (/^\d{10}$/.test(trimmed) || /^\d{13}$/.test(trimmed)) {
        const numericValue = Number(trimmed);
        const milliseconds = trimmed.length === 10 ? numericValue * 1000 : numericValue;
        const date = new Date(milliseconds);
        if (Number.isNaN(date.getTime())) {
            return null;
        }
        const readable = date.toLocaleString(locale, {
            weekday: 'short',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
        const unitLabel = translate(
            lang,
            trimmed.length === 10
                ? 'search.liveTools.unixSeconds'
                : 'search.liveTools.unixMilliseconds',
        );
        return {
            id: 'conv-unix-epoch',
            kind: 'converter',
            title: readable,
            meta: `${date.toISOString()} (${unitLabel})`,
            typeLabel: converterLabel,
            originLabel: unixLabel,
            copyValue: readable,
            icon: 'ph-duotone ph-calendar-check',
            iconColor: 'text-violet-600 dark:text-violet-400',
        };
    }

    return null;
}

export function evaluateLiveTools(rawQuery: string, lang: AppLanguage): LiveToolResult[] {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
        return [];
    }

    const results: LiveToolResult[] = [];
    const color = tryConvertColor(trimmed, lang);
    if (color) {
        results.push(color);
    }

    const timestamp = tryConvertTimestamp(trimmed, lang);
    if (timestamp) {
        results.push(timestamp);
    }

    const unit = tryConvertUnits(trimmed, lang);
    if (unit) {
        results.push(unit);
    }

    const math = tryEvaluateMath(trimmed, lang);
    if (math) {
        results.push(math);
    }

    return results;
}
