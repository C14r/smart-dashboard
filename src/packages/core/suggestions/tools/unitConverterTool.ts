import { translate } from '@/i18n';
import {
    formatNumberLocale,
    parseLocaleNumber,
} from '@/packages/core/suggestions/tools/numberFormat';
import type { LiveToolResult } from '@/packages/core/suggestions/tools/types';
import type { AppLanguage } from '@/types/dashboard';

interface UnitDefinition {
    factor: number;
    label: string;
}

const LENGTH_TO_METERS: Record<string, UnitDefinition> = {
    km: { factor: 1000, label: 'km' },
    m: { factor: 1, label: 'm' },
    cm: { factor: 0.01, label: 'cm' },
    mm: { factor: 0.001, label: 'mm' },
    mi: { factor: 1609.344, label: 'mi' },
    ft: { factor: 0.3048, label: 'ft' },
    in: { factor: 0.0254, label: 'in' },
};

const WEIGHT_TO_KILOGRAMS: Record<string, UnitDefinition> = {
    kg: { factor: 1, label: 'kg' },
    g: { factor: 0.001, label: 'g' },
    lbs: { factor: 0.45359237, label: 'lbs' },
    lb: { factor: 0.45359237, label: 'lbs' },
    oz: { factor: 0.028349523125, label: 'oz' },
};

const SPEED_TO_MPS: Record<string, UnitDefinition> = {
    'km/h': { factor: 1000 / 3600, label: 'km/h' },
    kmh: { factor: 1000 / 3600, label: 'km/h' },
    mph: { factor: 0.44704, label: 'mph' },
    'm/s': { factor: 1, label: 'm/s' },
    kn: { factor: 1852 / 3600, label: 'kn' },
    kt: { factor: 1852 / 3600, label: 'kn' },
};

const VOLUME_TO_LITERS: Record<string, UnitDefinition> = {
    l: { factor: 1, label: 'l' },
    liter: { factor: 1, label: 'l' },
    ml: { factor: 0.001, label: 'ml' },
    cl: { factor: 0.01, label: 'cl' },
    dl: { factor: 0.1, label: 'dl' },
    gal: { factor: 3.785411784, label: 'gal' },
};

const AREA_TO_SQM: Record<string, UnitDefinition> = {
    'm²': { factor: 1, label: 'm²' },
    m2: { factor: 1, label: 'm²' },
    qm: { factor: 1, label: 'm²' },
    'cm²': { factor: 0.0001, label: 'cm²' },
    cm2: { factor: 0.0001, label: 'cm²' },
    'km²': { factor: 1_000_000, label: 'km²' },
    km2: { factor: 1_000_000, label: 'km²' },
    ha: { factor: 10_000, label: 'ha' },
    sqft: { factor: 0.09290304, label: 'sq ft' },
    'ft²': { factor: 0.09290304, label: 'sq ft' },
    ft2: { factor: 0.09290304, label: 'sq ft' },
    acre: { factor: 4046.8564224, label: 'acre' },
    acres: { factor: 4046.8564224, label: 'acre' },
};

const DATA_TO_BYTES: Record<string, UnitDefinition> = {
    kb: { factor: 1e3, label: 'KB' },
    mb: { factor: 1e6, label: 'MB' },
    gb: { factor: 1e9, label: 'GB' },
    tb: { factor: 1e12, label: 'TB' },
    kib: { factor: 1024, label: 'KiB' },
    mib: { factor: 1024 ** 2, label: 'MiB' },
    gib: { factor: 1024 ** 3, label: 'GiB' },
    tib: { factor: 1024 ** 4, label: 'TiB' },
};

function convertFactorTable(options: {
    id: string;
    trimmed: string;
    value: number;
    fromRaw: string;
    toRaw: string | undefined;
    table: Record<string, UnitDefinition>;
    defaultTargets: Record<string, string>;
    fallbackTarget: string;
    extrasOrder: string[];
    decimals: number;
    originLabel: string;
    icon: string;
    iconColor: string;
    lang: AppLanguage;
}): LiveToolResult | null {
    const { table, fromRaw, toRaw } = options;
    const fromDef = table[fromRaw];
    if (!fromDef || (toRaw && !table[toRaw])) {
        return null;
    }

    const baseValue = options.value * fromDef.factor;
    const destinationKey = toRaw || options.defaultTargets[fromRaw] || options.fallbackTarget;
    const destDef = table[destinationKey];
    const targetValue = baseValue / destDef.factor;

    const extras: string[] = [];
    for (const candidate of options.extrasOrder) {
        if (candidate === fromRaw || candidate === destinationKey) {
            continue;
        }
        const candidateDef = table[candidate];
        if (!candidateDef || candidateDef.label === fromDef.label || candidateDef.label === destDef.label) {
            continue;
        }
        const candidateValue = baseValue / candidateDef.factor;
        if (candidateValue >= 0.01 && candidateValue <= 1_000_000) {
            extras.push(`${formatNumberLocale(candidateValue, options.lang, 2)} ${candidateDef.label}`);
        }
        if (extras.length >= 2) {
            break;
        }
    }

    return {
        id: options.id,
        kind: 'converter',
        title: `${formatNumberLocale(targetValue, options.lang, options.decimals)} ${destDef.label}`,
        meta: extras.length > 0 ? `${options.trimmed} · ${extras.join(' · ')}` : options.trimmed,
        typeLabel: translate(options.lang, 'search.types.converter'),
        originLabel: options.originLabel,
        copyValue: `${Number(targetValue.toFixed(options.decimals))} ${destDef.label}`,
        icon: options.icon,
        iconColor: options.iconColor,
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
        fromUnit === 'C' ? value : fromUnit === 'F' ? ((value - 32) * 5) / 9 : value - 273.15;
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

export function tryConvertUnits(rawInput: string, lang: AppLanguage): LiveToolResult | null {
    const trimmed = rawInput.trim();
    const match = trimmed.match(
        /^([+-]?\d+(?:[.,]\d+)?)\s*(°?[a-zA-Z²³/]+)(?:\s+(?:in|to|nach|->)\s+(°?[a-zA-Z²³/]+))?$/i,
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

    const lengthResult = convertFactorTable({
        id: 'conv-length',
        trimmed,
        value: numericValue,
        fromRaw,
        toRaw,
        table: LENGTH_TO_METERS,
        defaultTargets: {
            km: 'mi',
            mi: 'km',
            m: 'ft',
            ft: 'm',
            cm: 'in',
            mm: 'in',
        },
        fallbackTarget: 'cm',
        extrasOrder: ['km', 'm', 'cm', 'mi', 'ft', 'in'],
        decimals: 4,
        originLabel: translate(lang, 'search.liveTools.length'),
        icon: 'ph-duotone ph-ruler',
        iconColor: 'text-sky-600 dark:text-sky-400',
        lang,
    });
    if (lengthResult) {
        return lengthResult;
    }

    const weightResult = convertFactorTable({
        id: 'conv-weight',
        trimmed,
        value: numericValue,
        fromRaw,
        toRaw,
        table: WEIGHT_TO_KILOGRAMS,
        defaultTargets: {
            kg: 'lbs',
            lbs: 'kg',
            lb: 'kg',
            g: 'oz',
        },
        fallbackTarget: 'g',
        extrasOrder: ['kg', 'g', 'lbs', 'oz'],
        decimals: 3,
        originLabel: translate(lang, 'search.liveTools.weight'),
        icon: 'ph-duotone ph-scales',
        iconColor: 'text-amber-600 dark:text-amber-400',
        lang,
    });
    if (weightResult) {
        return weightResult;
    }

    const speedResult = convertFactorTable({
        id: 'conv-speed',
        trimmed,
        value: numericValue,
        fromRaw,
        toRaw,
        table: SPEED_TO_MPS,
        defaultTargets: {
            'km/h': 'mph',
            kmh: 'mph',
            mph: 'km/h',
            'm/s': 'km/h',
            kn: 'km/h',
            kt: 'km/h',
        },
        fallbackTarget: 'km/h',
        extrasOrder: ['km/h', 'mph', 'm/s', 'kn'],
        decimals: 2,
        originLabel: translate(lang, 'search.liveTools.speed'),
        icon: 'ph-duotone ph-gauge',
        iconColor: 'text-teal-600 dark:text-teal-400',
        lang,
    });
    if (speedResult) {
        return speedResult;
    }

    const volumeResult = convertFactorTable({
        id: 'conv-volume',
        trimmed,
        value: numericValue,
        fromRaw,
        toRaw,
        table: VOLUME_TO_LITERS,
        defaultTargets: {
            l: 'gal',
            liter: 'gal',
            ml: 'l',
            cl: 'ml',
            dl: 'ml',
            gal: 'l',
        },
        fallbackTarget: 'l',
        extrasOrder: ['l', 'ml', 'cl', 'gal'],
        decimals: 3,
        originLabel: translate(lang, 'search.liveTools.volume'),
        icon: 'ph-duotone ph-drop',
        iconColor: 'text-cyan-600 dark:text-cyan-400',
        lang,
    });
    if (volumeResult) {
        return volumeResult;
    }

    const areaResult = convertFactorTable({
        id: 'conv-area',
        trimmed,
        value: numericValue,
        fromRaw,
        toRaw,
        table: AREA_TO_SQM,
        defaultTargets: {
            'm²': 'sqft',
            m2: 'sqft',
            qm: 'sqft',
            'cm²': 'm²',
            cm2: 'm²',
            'km²': 'ha',
            km2: 'ha',
            ha: 'm²',
            sqft: 'm²',
            'ft²': 'm²',
            ft2: 'm²',
            acre: 'ha',
            acres: 'ha',
        },
        fallbackTarget: 'm²',
        extrasOrder: ['m²', 'ha', 'km²', 'sqft'],
        decimals: 2,
        originLabel: translate(lang, 'search.liveTools.area'),
        icon: 'ph-duotone ph-bounding-box',
        iconColor: 'text-emerald-600 dark:text-emerald-400',
        lang,
    });
    if (areaResult) {
        return areaResult;
    }

    const dataResult = convertFactorTable({
        id: 'conv-data',
        trimmed,
        value: numericValue,
        fromRaw,
        toRaw,
        table: DATA_TO_BYTES,
        defaultTargets: {
            kb: 'kib',
            mb: 'mib',
            gb: 'gib',
            tb: 'tib',
            kib: 'kb',
            mib: 'mb',
            gib: 'gb',
            tib: 'tb',
        },
        fallbackTarget: 'gb',
        extrasOrder: ['tb', 'gb', 'mb', 'gib', 'mib'],
        decimals: 2,
        originLabel: translate(lang, 'search.liveTools.dataSize'),
        icon: 'ph-duotone ph-hard-drives',
        iconColor: 'text-indigo-600 dark:text-indigo-400',
        lang,
    });
    if (dataResult) {
        return dataResult;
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
