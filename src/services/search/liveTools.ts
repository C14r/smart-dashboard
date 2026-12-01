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
    if (!Number.isFinite(value)) {return '';}
    const rounded = Math.abs(value) < 1e-12 ? 0 : Number(value.toPrecision(12));
    return new Intl.NumberFormat(getIntlLocale(lang), {
        maximumFractionDigits: maxDecimals,
    }).format(rounded);
}

function parseLocaleNumber(raw: string): number | null {
    const clean = raw.trim().replace(/\s+/g, '');
    if (!clean) {return null;}
    // Handle 1.234,56 or 1,234.56 or 12,5 or 12.5
    let normalized: string;
    if (/^\d{1,3}(\.\d{3})+,\d+$/.test(clean)) {
        normalized = clean.replace(/\./g, '').replace(',', '.');
    } else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(clean)) {
        normalized = clean.replace(/,/g, '');
    } else {
        normalized = clean.replace(',', '.');
    }
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(normalized)) {return null;}
    const number_ = Number(normalized);
    return Number.isFinite(number_) ? number_ : null;
}

// ============================================================================
// 1. Safe Recursive-Descent Math & Percentage Evaluator (no eval/Function)
// ============================================================================

type MathToken =
    | { type: 'num'; value: number; hasPercent: boolean }
    | { type: 'op'; value: '+' | '-' | '*' | '/' }
    | { type: 'paren'; value: '(' | ')' };

function tokenizeMath(input: string): MathToken[] | null {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 120) {return null;}
    // Must contain at least one operator or trailing % to avoid triggering on plain numbers/years
    if (!/[+\-*/%]/.test(trimmed)) {return null;}
    // Reject obvious URLs, dates, or IP addresses
    if (/https?:|^\d{4}-\d{2}-\d{2}$|^\d+\.\d+\.\d+/i.test(trimmed)) {return null;}

    const tokens: MathToken[] = [];
    let index = 0;

    while (index < trimmed.length) {
        const ch = trimmed[index];
        if (/\s/.test(ch)) {
            index++;
            continue;
        }
        if (ch === '(' || ch === ')') {
            tokens.push({ type: 'paren', value: ch });
            index++;
            continue;
        }
        if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
            // Check unary sign at start or after '(' or another operator
            const previous = tokens[tokens.length - 1];
            const canBeUnary =
                (ch === '+' || ch === '-') &&
                (!previous || (previous.type === 'paren' && previous.value === '(') || previous.type === 'op');
            if (canBeUnary) {
                let index_ = index + 1;
                while (index_ < trimmed.length && /\s/.test(trimmed[index_])) {index_++;}
                if (index_ < trimmed.length && /[\d.,]/.test(trimmed[index_])) {
                    const numberMatch = trimmed.slice(index).match(/^[+-]\s*(\d+(?:[.,]\d+)?|\.\d+)(\s*%)?/);
                    if (numberMatch) {
                        const rawNumber = numberMatch[1].replace(',', '.');
                        const value = Number(`${ch === '-' ? '-' : ''}${rawNumber}`);
                        if (!Number.isFinite(value)) {return null;}
                        tokens.push({ type: 'num', value: value, hasPercent: Boolean(numberMatch[2]) });
                        index += numberMatch[0].length;
                        continue;
                    }
                }
            }
            tokens.push({ type: 'op', value: ch });
            index++;
            continue;
        }
        if (/\d/.test(ch) || ch === '.' || ch === ',') {
            const match = trimmed.slice(index).match(/^(\d+(?:[.,]\d+)?|[.,]\d+)(\s*%)?/);
            if (!match) {return null;}
            const rawNumber = match[1].replace(',', '.');
            const value = Number(rawNumber);
            if (!Number.isFinite(value)) {return null;}
            tokens.push({ type: 'num', value: value, hasPercent: Boolean(match[2]) });
            index += match[0].length;
            continue;
        }
        return null;
    }

    if (tokens.length === 0) {return null;}
    const hasOperator = tokens.some((t) => t.type === 'op');
    const hasPercent = tokens.some((t) => t.type === 'num' && t.hasPercent);
    if (!hasOperator && !hasPercent) {return null;}
    return tokens;
}

function evaluateMathTokens(tokens: MathToken[]): number | null {
    let pos = 0;

    const peek = (): MathToken | undefined => tokens[pos];
    const consume = (): MathToken | undefined => tokens[pos++];

    const parsePrimary = (): { value: number; isPercent: boolean } | null => {
        const tok = peek();
        if (!tok) {return null;}
        if (tok.type === 'num') {
            consume();
            return { value: tok.value, isPercent: tok.hasPercent };
        }
        if (tok.type === 'paren' && tok.value === '(') {
            consume();
            const inner = parseAddSub();
            if (inner === null) {return null;}
            const close = consume();
            if (!close || close.type !== 'paren' || close.value !== ')') {return null;}
            return { value: inner, isPercent: false };
        }
        return null;
    };

    const parseMulDiv = (): { value: number; isPercent: boolean } | null => {
        const left = parsePrimary();
        if (!left) {return null;}
        let accumulator = left.isPercent ? left.value / 100 : left.value;
        let singlePercent = left.isPercent;

        while (true) {
            const op = peek();
            if (!op || op.type !== 'op' || (op.value !== '*' && op.value !== '/')) {break;}
            consume();
            singlePercent = false;
            const right = parsePrimary();
            if (!right) {return null;}
            const rightValue = right.isPercent ? right.value / 100 : right.value;
            if (op.value === '*') {
                accumulator = accumulator * rightValue;
            } else {
                if (rightValue === 0) {return null;}
                accumulator = accumulator / rightValue;
            }
        }
        return { value: accumulator, isPercent: singlePercent };
    };

    const parseAddSub = (): number | null => {
        const left = parseMulDiv();
        if (!left) {return null;}
        let accumulator = left.value;

        while (true) {
            const op = peek();
            if (!op || op.type !== 'op' || (op.value !== '+' && op.value !== '-')) {break;}
            consume();
            const right = parseMulDiv();
            if (!right) {return null;}
            const delta = right.isPercent ? accumulator * right.value : right.value;
            accumulator = op.value === '+' ? accumulator + delta : accumulator - delta;
        }
        return accumulator;
    };

    const result = parseAddSub();
    if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
        return null;
    }
    return result;
}

function tryEvaluateMath(raw: string, lang: AppLanguage): LiveToolResult | null {
    const cleaned = raw.trim().replace(/^=\s*/, '');
    const tokens = tokenizeMath(cleaned);
    if (!tokens) {return null;}
    const result = evaluateMathTokens(tokens);
    if (result === null) {return null;}

    const formatted = formatNumberLocale(result, lang, 6);
    if (!formatted) {return null;}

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

// ============================================================================
// 2. Unit & CSS Converter (Length, Weight, Temperature, px <-> rem)
// ============================================================================

const LENGTH_TO_METERS: Record<string, { factor: number; label: string }> = {
    km: { factor: 1000, label: 'km' },
    m: { factor: 1, label: 'm' },
    cm: { factor: 0.01, label: 'cm' },
    mm: { factor: 0.001, label: 'mm' },
    mi: { factor: 1609.344, label: 'mi' },
    ft: { factor: 0.3048, label: 'ft' },
    in: { factor: 0.0254, label: 'in' },
};

const WEIGHT_TO_KG: Record<string, { factor: number; label: string }> = {
    kg: { factor: 1, label: 'kg' },
    g: { factor: 0.001, label: 'g' },
    lbs: { factor: 0.45359237, label: 'lbs' },
    lb: { factor: 0.45359237, label: 'lbs' },
    oz: { factor: 0.028349523125, label: 'oz' },
};

function convertLength(value: number, fromUnit: string, targetUnit?: string): { primary: string; summary: string; copy: string } {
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
        if (candidate === fromUnit || candidate === destination) {continue;}
        const cValue = meters / LENGTH_TO_METERS[candidate].factor;
        if (cValue >= 0.01 && cValue <= 100_000) {
            extras.push(`${Number(cValue.toFixed(2))} ${candidate}`);
        }
        if (extras.length >= 2) {break;}
    }
    return {
        primary: destination,
        summary: extras.join(' · '),
        copy: `${Number(destinationValue.toFixed(4))} ${LENGTH_TO_METERS[destination].label}`,
    };
}

function convertWeight(value: number, fromUnit: string, targetUnit?: string): { destLabel: string; destVal: number; summary: string } {
    const kg = value * WEIGHT_TO_KG[fromUnit].factor;
    const defaultTarget =
        fromUnit === 'kg'
            ? 'lbs'
            : fromUnit === 'lbs' || fromUnit === 'lb'
              ? 'kg'
              : fromUnit === 'g'
                ? 'oz'
                : 'g';
    const destination = targetUnit && WEIGHT_TO_KG[targetUnit] ? targetUnit : defaultTarget;
    const destinationValue = kg / WEIGHT_TO_KG[destination].factor;
    const altUnit = destination === 'kg' ? 'g' : destination === 'lbs' ? 'oz' : 'kg';
    const altValue = kg / WEIGHT_TO_KG[altUnit].factor;
    return {
        destLabel: WEIGHT_TO_KG[destination].label,
        destVal: destinationValue,
        summary: `${Number(altValue.toFixed(2))} ${WEIGHT_TO_KG[altUnit].label}`,
    };
}

function normalizeTemporaryUnit(u: string): 'C' | 'F' | 'K' | null {
    const clean = u.replace(/°/g, '').trim().toLowerCase();
    if (clean === 'c' || clean === 'celsius') {return 'C';}
    if (clean === 'f' || clean === 'fahrenheit') {return 'F';}
    if (clean === 'k' || clean === 'kelvin') {return 'K';}
    return null;
}

function convertTemperature(
    value: number,
    from: 'C' | 'F' | 'K',
    to?: 'C' | 'F' | 'K',
): { dest: 'C' | 'F' | 'K'; destVal: number; secondary: string } {
    const celsius = from === 'C' ? value : from === 'F' ? ((value - 32) * 5) / 9 : value - 273.15;
    const fahrenheit = (celsius * 9) / 5 + 32;
    const kelvin = celsius + 273.15;
    const destination: 'C' | 'F' | 'K' = to && to !== from ? to : from === 'C' ? 'F' : from === 'F' ? 'C' : 'C';
    const destinationValue = destination === 'C' ? celsius : destination === 'F' ? fahrenheit : kelvin;

    const others: string[] = [];
    if (from !== 'C' && destination !== 'C') {others.push(`${celsius.toFixed(1)} °C`);}
    if (from !== 'F' && destination !== 'F') {others.push(`${fahrenheit.toFixed(1)} °F`);}
    if (from !== 'K' && destination !== 'K') {others.push(`${kelvin.toFixed(1)} K`);}

    return { dest: destination, destVal: destinationValue, secondary: others.join(' · ') };
}

function tryConvertUnits(raw: string, lang: AppLanguage): LiveToolResult | null {
    const trimmed = raw.trim();
    const match = trimmed.match(
        /^([+-]?\d+(?:[.,]\d+)?)\s*(°?[a-zA-Z]+)(?:\s+(?:in|to|nach|->)\s+(°?[a-zA-Z]+))?$/i,
    );
    if (!match) {return null;}

    const number_ = parseLocaleNumber(match[1]);
    if (number_ === null) {return null;}

    const fromRaw = match[2].toLowerCase();
    const toRaw = match[3]?.toLowerCase();

    // CSS px <-> rem (16px root)
    if (fromRaw === 'px' && (!toRaw || toRaw === 'rem')) {
        const remValue = number_ / 16;
        const formatted = `${formatNumberLocale(remValue, lang, 4)} rem`;
        return {
            id: 'conv-css',
            kind: 'converter',
            title: formatted,
            meta: translate(lang, 'search.liveTools.cssBase', { value: match[1], unit: 'px' }),
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: 'CSS px → rem',
            copyValue: `${Number(remValue.toFixed(4))}rem`,
            icon: 'ph-duotone ph-arrows-left-right',
            iconColor: 'text-indigo-600 dark:text-indigo-400',
        };
    }
    if (fromRaw === 'rem' && (!toRaw || toRaw === 'px')) {
        const pxValue = number_ * 16;
        const formatted = `${formatNumberLocale(pxValue, lang, 2)} px`;
        return {
            id: 'conv-css',
            kind: 'converter',
            title: formatted,
            meta: translate(lang, 'search.liveTools.cssBase', { value: match[1], unit: 'rem' }),
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: 'CSS rem → px',
            copyValue: `${Number(pxValue.toFixed(2))}px`,
            icon: 'ph-duotone ph-arrows-left-right',
            iconColor: 'text-indigo-600 dark:text-indigo-400',
        };
    }

    // Length
    if (LENGTH_TO_METERS[fromRaw] && (!toRaw || LENGTH_TO_METERS[toRaw])) {
        const conv = convertLength(number_, fromRaw, toRaw);
        const targetValue =
            (number_ * LENGTH_TO_METERS[fromRaw].factor) / LENGTH_TO_METERS[conv.primary].factor;
        const title = `${formatNumberLocale(targetValue, lang, 4)} ${LENGTH_TO_METERS[conv.primary].label}`;
        return {
            id: 'conv-length',
            kind: 'converter',
            title,
            meta: conv.summary ? `${trimmed} · ${conv.summary}` : trimmed,
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: translate(lang, 'search.liveTools.length'),
            copyValue: `${Number(targetValue.toFixed(4))} ${LENGTH_TO_METERS[conv.primary].label}`,
            icon: 'ph-duotone ph-ruler',
            iconColor: 'text-sky-600 dark:text-sky-400',
        };
    }

    // Weight
    if (WEIGHT_TO_KG[fromRaw] && (!toRaw || WEIGHT_TO_KG[toRaw])) {
        const conv = convertWeight(number_, fromRaw, toRaw);
        const title = `${formatNumberLocale(conv.destVal, lang, 3)} ${conv.destLabel}`;
        return {
            id: 'conv-weight',
            kind: 'converter',
            title,
            meta: conv.summary ? `${trimmed} · ${conv.summary}` : trimmed,
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: translate(lang, 'search.liveTools.weight'),
            copyValue: `${Number(conv.destVal.toFixed(3))} ${conv.destLabel}`,
            icon: 'ph-duotone ph-scales',
            iconColor: 'text-amber-600 dark:text-amber-400',
        };
    }

    // Temperature
    const fromTemporary = normalizeTemporaryUnit(fromRaw);
    const toTemporary = toRaw ? normalizeTemporaryUnit(toRaw) : undefined;
    // Require explicit degree sign or target or multi-char/clear temp unit ('c'/'f'/'k' only if >= 2 chars or has ° or target)
    if (fromTemporary && (fromRaw.includes('°') || toTemporary || fromRaw.length > 1 || fromTemporary === 'C' || fromTemporary === 'F' || fromTemporary === 'K')) {
        if (toRaw && !toTemporary) {return null;}
        const conv = convertTemperature(number_, fromTemporary, toTemporary || undefined);
        const unitSymbol = conv.dest === 'K' ? 'K' : `°${conv.dest}`;
        const title = `${formatNumberLocale(conv.destVal, lang, 2)} ${unitSymbol}`;
        return {
            id: 'conv-temp',
            kind: 'converter',
            title,
            meta: conv.secondary ? `${trimmed} · ${conv.secondary}` : trimmed,
            typeLabel: translate(lang, 'search.types.converter'),
            originLabel: translate(lang, 'search.liveTools.temperature'),
            copyValue: `${Number(conv.destVal.toFixed(2))} ${unitSymbol}`,
            icon: 'ph-duotone ph-thermometer',
            iconColor: 'text-orange-600 dark:text-orange-400',
        };
    }

    return null;
}

// ============================================================================
// 3. Color Converter (Hex -> RGB + Swatch)
// ============================================================================

function tryConvertColor(raw: string, lang: AppLanguage): LiveToolResult | null {
    const trimmed = raw.trim();
    const match = trimmed.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
    if (!match) {return null;}

    let hex = match[1];
    if (hex.length === 3) {
        hex = hex
            .split('')
            .map((c) => c + c)
            .join('');
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const rgbString = `rgb(${r}, ${g}, ${b})`;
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

// ============================================================================
// 4. Unix Timestamp Converter (`now` + 10/13 digits)
// ============================================================================

function tryConvertTimestamp(raw: string, lang: AppLanguage): LiveToolResult | null {
    const trimmed = raw.trim();
    const locale = getIntlLocale(lang);
    const unixLabel = translate(lang, 'search.liveTools.unixTimestamp');
    const converterLabel = translate(lang, 'search.types.converter');

    if (trimmed.toLowerCase() === 'now') {
        const nowSec = Math.floor(Date.now() / 1000);
        const readable = new Date(nowSec * 1000).toLocaleString(locale, {
            dateStyle: 'medium',
            timeStyle: 'medium',
        });
        return {
            id: 'conv-unix-now',
            kind: 'converter',
            title: String(nowSec),
            meta: `${readable} · ${unixLabel}`,
            typeLabel: converterLabel,
            originLabel: unixLabel,
            copyValue: String(nowSec),
            icon: 'ph-duotone ph-clock-countdown',
            iconColor: 'text-violet-600 dark:text-violet-400',
        };
    }

    if (/^\d{10}$/.test(trimmed) || /^\d{13}$/.test(trimmed)) {
        const number_ = Number(trimmed);
        const ms = trimmed.length === 10 ? number_ * 1000 : number_;
        const date = new Date(ms);
        if (Number.isNaN(date.getTime())) {return null;}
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
    if (!trimmed) {return [];}

    const results: LiveToolResult[] = [];
    const color = tryConvertColor(trimmed, lang);
    if (color) {results.push(color);}

    const timestamp = tryConvertTimestamp(trimmed, lang);
    if (timestamp) {results.push(timestamp);}

    const unit = tryConvertUnits(trimmed, lang);
    if (unit) {results.push(unit);}

    const math = tryEvaluateMath(trimmed, lang);
    if (math) {results.push(math);}

    return results;
}
