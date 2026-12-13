import { translate } from '@/i18n';
import type { LiveToolResult } from '@/packages/core/suggestions/tools/types';
import type { AppLanguage } from '@/types/dashboard';

interface CarrierDefinition {
    id: string;
    name: string;
    iconColor: string;
    domain: string;
    buildUrl: (code: string, lang: AppLanguage) => string;
}

const CARRIERS: Record<string, CarrierDefinition> = {
    dhl: {
        id: 'dhl',
        name: 'DHL',
        iconColor: 'text-amber-500',
        domain: 'dhl.de',
        buildUrl: (code, lang) =>
            `https://www.dhl.de/${lang === 'de' ? 'de' : 'en'}/privatkunden/pakete-empfangen/verfolgen.html?piececode=${encodeURIComponent(code)}`,
    },
    post: {
        id: 'post',
        name: 'Deutsche Post',
        iconColor: 'text-yellow-500',
        domain: 'deutschepost.de',
        buildUrl: (code) =>
            `https://www.deutschepost.de/de/s/sendungsverfolgung.html?piececode=${encodeURIComponent(code)}`,
    },
    dpd: {
        id: 'dpd',
        name: 'DPD',
        iconColor: 'text-rose-600 dark:text-rose-400',
        domain: 'tracking.dpd.de',
        buildUrl: (code, lang) =>
            `https://tracking.dpd.de/status/${lang === 'de' ? 'de_DE' : 'en_US'}/parcel/${encodeURIComponent(code)}`,
    },
    hermes: {
        id: 'hermes',
        name: 'Hermes',
        iconColor: 'text-sky-600 dark:text-sky-400',
        domain: 'myhermes.de',
        buildUrl: (code) =>
            `https://www.myhermes.de/empfangen/sendungsverfolgung/sendungsinformation/#${encodeURIComponent(code)}`,
    },
    gls: {
        id: 'gls',
        name: 'GLS',
        iconColor: 'text-blue-600 dark:text-blue-400',
        domain: 'gls-pakete.de',
        buildUrl: (code, lang) =>
            lang === 'de'
                ? `https://www.gls-pakete.de/reach-sendungsverfolgung?match=${encodeURIComponent(code)}`
                : `https://gls-group.com/GROUP/en/parcel-tracking?match=${encodeURIComponent(code)}`,
    },
    ups: {
        id: 'ups',
        name: 'UPS',
        iconColor: 'text-amber-700 dark:text-amber-400',
        domain: 'ups.com',
        buildUrl: (code, lang) =>
            `https://www.ups.com/track?loc=${lang === 'de' ? 'de_DE' : 'en_US'}&tracknum=${encodeURIComponent(code)}`,
    },
    fedex: {
        id: 'fedex',
        name: 'FedEx',
        iconColor: 'text-violet-600 dark:text-violet-400',
        domain: 'fedex.com',
        buildUrl: (code) =>
            `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(code)}`,
    },
};

function buildTrackingSuggestion(
    carrier: CarrierDefinition,
    code: string,
    lang: AppLanguage,
): LiveToolResult {
    return {
        id: `track-${carrier.id}-${code}`,
        kind: 'package',
        title: translate(lang, 'search.liveTools.trackParcel', {
            carrier: carrier.name,
            code,
        }),
        meta: carrier.domain,
        typeLabel: translate(lang, 'search.liveTools.tracking'),
        originLabel: carrier.name,
        url: carrier.buildUrl(code, lang),
        icon: 'ph-duotone ph-package',
        iconColor: carrier.iconColor,
    };
}

function detectExplicitCarrier(trimmed: string, lang: AppLanguage): LiveToolResult | null {
    const match = trimmed.match(
        /^(dhl|dpd|hermes|gls|ups|fedex|deutsche\s*post|post)(?:\s*:\s*|\s+)([A-Za-z0-9][A-Za-z0-9\s-]{6,32}[A-Za-z0-9])$/i,
    );
    if (!match) {
        return null;
    }

    const rawCarrier = match[1].toLowerCase().replace(/\s+/g, '');
    const carrierKey = rawCarrier === 'deutschepost' ? 'post' : rawCarrier;
    const carrier = CARRIERS[carrierKey];
    if (!carrier) {
        return null;
    }

    const code = match[2].replace(/[\s-]+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{8,30}$/.test(code)) {
        return null;
    }

    return buildTrackingSuggestion(carrier, code, lang);
}

function detectImplicitCarriers(trimmed: string, lang: AppLanguage): LiveToolResult[] {
    if (/[+()/.]/.test(trimmed)) {
        return [];
    }
    const compact = trimmed.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{10,24}$/.test(compact)) {
        return [];
    }

    if (/^1Z[0-9A-Z]{16}$/.test(compact)) {
        return [buildTrackingSuggestion(CARRIERS.ups, compact, lang)];
    }

    if (
        /^JJD\d{14,20}$/.test(compact) ||
        /^0034\d{16}$/.test(compact) ||
        /^3S[A-Z0-9]{11,15}$/.test(compact) ||
        /^[A-Z]{2}\d{9}DE$/.test(compact) ||
        /^\d{12}$/.test(compact) ||
        /^\d{16}$/.test(compact) ||
        /^\d{20}$/.test(compact)
    ) {
        return [buildTrackingSuggestion(CARRIERS.dhl, compact, lang)];
    }

    if (/^H\d{10,19}$/.test(compact)) {
        return [buildTrackingSuggestion(CARRIERS.hermes, compact, lang)];
    }

    if (/^\d{14}$/.test(compact)) {
        return [
            buildTrackingSuggestion(CARRIERS.dpd, compact, lang),
            buildTrackingSuggestion(CARRIERS.hermes, compact, lang),
        ];
    }

    return [];
}

export function tryDetectPackageTracking(rawInput: string, lang: AppLanguage): LiveToolResult[] | null {
    const trimmed = rawInput.trim();
    if (!trimmed || trimmed.length < 10) {
        return null;
    }

    const explicit = detectExplicitCarrier(trimmed, lang);
    if (explicit) {
        return [explicit];
    }

    const implicit = detectImplicitCarriers(trimmed, lang);
    return implicit.length > 0 ? implicit : null;
}
