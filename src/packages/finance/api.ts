import { MOCK_FX_PAIRS, MOCK_STOCKS } from '@/packages/finance/mock';
import { requestWidgetEndpoint } from '@/services/widgetClient';
import type { FxPair, StockQuote } from '@/types/dashboard';

export function fetchStockQuote(
    parameters: { symbol: string; provider: string },
    signal?: AbortSignal,
): Promise<StockQuote> {
    return requestWidgetEndpoint<StockQuote>({
        endpoint: '/api/finance/stocks',
        query: {
            symbol: parameters.symbol,
            provider: parameters.provider,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 480,
        mockResolver: () => {
            const match =
                MOCK_STOCKS.find(
                    (s) => s.symbol.toLowerCase() === parameters.symbol.toLowerCase(),
                ) || MOCK_STOCKS[0];
            return { ...match };
        },
    });
}

export function fetchFxRate(
    parameters: { pair: string; baseCurrency: string },
    signal?: AbortSignal,
): Promise<FxPair> {
    return requestWidgetEndpoint<FxPair>({
        endpoint: '/api/finance/fx',
        query: {
            pair: parameters.pair,
            base: parameters.baseCurrency,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 560,
        mockResolver: () => {
            const match =
                MOCK_FX_PAIRS.find(
                    (f) => f.pair.toLowerCase() === parameters.pair.toLowerCase(),
                ) || MOCK_FX_PAIRS[0];
            return { ...match };
        },
    });
}
