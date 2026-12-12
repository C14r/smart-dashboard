import type { FxPair, StockQuote } from '@/types/dashboard';

export const MOCK_STOCKS: StockQuote[] = [
    {
        symbol: 'DAX',
        name: 'Deutscher Aktienindex',
        price: '21.480,25',
        unit: 'Pkt',
        change: '+1,14%',
        up: true,
    },
    {
        symbol: 'IWDA',
        name: 'MSCI World ETF',
        price: '108,64',
        unit: '€',
        change: '+0,62%',
        up: true,
    },
    { symbol: 'AAPL', name: 'Apple Inc.', price: '224,80', unit: '$', change: '-0,38%', up: false },
];

export const MOCK_FX_PAIRS: FxPair[] = [
    { pair: 'EUR / USD', target: 'USD', rate: 1.064, symbol: '$' },
    { pair: 'EUR / CHF', target: 'CHF', rate: 0.938, symbol: 'Fr.' },
    { pair: 'EUR / GBP', target: 'GBP', rate: 0.834, symbol: '£' },
];

export const MOCK_FX_DEFAULT_AMOUNT = 100;
