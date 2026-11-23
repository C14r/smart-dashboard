import { fetchJson } from './http.ts';

export interface YahooChartResponse {
    chart?: {
        result?: Array<{
            meta?: {
                currency?: string;
                symbol?: string;
                instrumentType?: string;
                shortName?: string;
                longName?: string;
                regularMarketPrice?: number;
                regularMarketChangePercent?: number;
                chartPreviousClose?: number;
                previousClose?: number;
            };
            indicators?: {
                quote?: Array<{
                    close?: Array<number | null>;
                }>;
            };
        }>;
        error?: {
            description?: string;
        } | null;
    };
}

export interface FrankfurterResponse {
    base?: string;
    date?: string;
    rates?: Record<string, number>;
}

export async function fetchYahooStockChart(
    yahooSymbol: string,
    displaySymbol: string,
): Promise<YahooChartResponse> {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        yahooSymbol,
    )}?interval=1d&range=2d`;

    return fetchJson<YahooChartResponse>(url, {
        timeoutMs: 7000,
        headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; SmartDashboard/1.0)',
        },
        notFoundMessage: `Ticker "${displaySymbol}" nicht gefunden`,
        errorPrefix: 'Kurs-API Fehler',
    });
}

export async function fetchFrankfurterRate(from: string, to: string): Promise<FrankfurterResponse> {
    const url = `https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(
        from,
    )}&symbols=${encodeURIComponent(to)}`;

    return fetchJson<FrankfurterResponse>(url, {
        timeoutMs: 7000,
        errorPrefix: 'EZB-Wechselkurs Fehler',
    });
}
