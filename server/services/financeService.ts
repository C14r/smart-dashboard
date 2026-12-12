import { serverCache, type CacheLoadResult } from '../cache.ts';
import { fetchFrankfurterRate, fetchYahooStockChart } from '../providers/finance.ts';
import { HttpApiError } from '../providers/http.ts';

const STOCK_TTL_MS = 2 * 60 * 1000;
const FX_TTL_MS = 15 * 60 * 1000;

export interface StockQuotePayload {
    symbol: string;
    name: string;
    price: string;
    unit: string;
    change: string;
    up: boolean;
}

export interface FxRatePayload {
    pair: string;
    target: string;
    rate: number;
    symbol: string;
}

const KNOWN_TICKERS: Record<string, { yahooSymbol: string; displayName: string; unit?: string }> = {
    DAX: { yahooSymbol: '^GDAXI', displayName: 'Deutscher Aktienindex', unit: 'Pkt' },
    IWDA: { yahooSymbol: 'IWDA.AS', displayName: 'MSCI World ETF', unit: '€' },
    AAPL: { yahooSymbol: 'AAPL', displayName: 'Apple Inc.', unit: '$' },
};

const CURRENCY_SYMBOLS: Record<string, string> = {
    EUR: '€',
    USD: '$',
    CHF: 'Fr.',
    GBP: '£',
    JPY: '¥',
};

function mapUnit(currency?: string, instrumentType?: string): string {
    if (instrumentType === 'INDEX') {
        return 'Pkt';
    }
    if (currency && CURRENCY_SYMBOLS[currency]) {
        return CURRENCY_SYMBOLS[currency];
    }
    return currency || '';
}

function formatGermanNumber(value: number): string {
    return value.toLocaleString('de-DE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function formatChangePercent(pct: number): string {
    const sign = pct >= 0 ? '+' : '';
    return `${sign}${pct.toLocaleString('de-DE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}%`;
}

function parseCurrencyPair(rawPair: string, fallbackBase: string): { from: string; to: string } {
    const cleaned = rawPair.trim().toUpperCase();
    const parts = cleaned.split(/[/\s-]+/).filter(Boolean);
    if (parts.length >= 2 && /^[A-Z]{3}$/.test(parts[0]) && /^[A-Z]{3}$/.test(parts[1])) {
        return { from: parts[0], to: parts[1] };
    }
    const base = /^[A-Z]{3}$/.test(fallbackBase.trim().toUpperCase())
        ? fallbackBase.trim().toUpperCase()
        : 'EUR';
    return { from: base, to: base === 'USD' ? 'EUR' : 'USD' };
}

export async function getStockQuote(parameters: {
    symbol: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<StockQuotePayload>> {
    const upperSymbol = parameters.symbol.trim().toUpperCase();
    const mapped = KNOWN_TICKERS[upperSymbol];
    const yahooSymbol = mapped?.yahooSymbol ?? upperSymbol;
    const cacheKey = `finance:stock:${upperSymbol}`;

    return serverCache.getOrLoad<StockQuotePayload>(
        cacheKey,
        {
            ttlMs: STOCK_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            const json = await fetchYahooStockChart(yahooSymbol, upperSymbol);
            const result = json.chart?.result?.[0];
            const meta = result?.meta;

            if (!result || !meta || typeof meta.regularMarketPrice !== 'number') {
                throw new HttpApiError(404, `Keine Kursdaten für "${upperSymbol}"`);
            }

            const price = meta.regularMarketPrice;
            let changePct =
                typeof meta.regularMarketChangePercent === 'number'
                    ? meta.regularMarketChangePercent
                    : null;

            if (changePct === null) {
                const closes = (result.indicators?.quote?.[0]?.close || []).filter(
                    (v): v is number => typeof v === 'number' && Number.isFinite(v),
                );
                const previousClose =
                    typeof meta.previousClose === 'number'
                        ? meta.previousClose
                        : closes.length >= 2
                          ? closes[closes.length - 2]
                          : meta.chartPreviousClose;
                changePct =
                    typeof previousClose === 'number' && previousClose > 0
                        ? ((price - previousClose) / previousClose) * 100
                        : 0;
            }

            const cleanName = (meta.shortName || meta.longName || upperSymbol)
                .replace(/\s+/g, ' ')
                .trim();

            return {
                symbol: upperSymbol,
                name: mapped?.displayName || cleanName,
                price: formatGermanNumber(price),
                unit: mapped?.unit ?? mapUnit(meta.currency, meta.instrumentType),
                change: formatChangePercent(changePct),
                up: changePct >= 0,
            };
        },
    );
}

export async function getFxRate(parameters: {
    pair: string;
    base: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<FxRatePayload>> {
    const { from, to } = parseCurrencyPair(parameters.pair, parameters.base);

    if (from === to) {
        return {
            hit: true,
            data: {
                pair: `${from} / ${to}`,
                target: to,
                rate: 1,
                symbol: CURRENCY_SYMBOLS[to] ?? to,
            },
        };
    }

    const cacheKey = `finance:fx:${from}:${to}`;
    return serverCache.getOrLoad<FxRatePayload>(
        cacheKey,
        {
            ttlMs: FX_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            const json = await fetchFrankfurterRate(from, to);
            const rate = json.rates?.[to];

            if (typeof rate !== 'number' || !Number.isFinite(rate)) {
                throw new HttpApiError(404, `Wechselkurs ${from}/${to} nicht verfügbar`);
            }

            return {
                pair: `${from} / ${to}`,
                target: to,
                rate,
                symbol: CURRENCY_SYMBOLS[to] ?? to,
            };
        },
    );
}
