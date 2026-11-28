import { financeSearchProvider } from '@/packages/finance/searchProvider';
import { FinancePackageSettings } from '@/packages/finance/PackageSettings';
import { FinanceFx } from '@/packages/finance/widgets/FinanceFx/FinanceFx';
import { FinanceFxSettings } from '@/packages/finance/widgets/FinanceFx/FinanceFxSettings';
import { FinanceStocks } from '@/packages/finance/widgets/FinanceStocks/FinanceStocks';
import { FinanceStocksSettings } from '@/packages/finance/widgets/FinanceStocks/FinanceStocksSettings';
import { BAR_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const financePackageManifest: DashboardPackageManifest = {
    slug: 'finance',
    name: 'Finanzen & Kurse',
    icon: 'ph ph-trend-up',
    description: 'Börsenkurse (DAX, MSCI World, Apple) und Währungsumrechner.',
    origin: 'builtin',
    defaultSettings: {
        finance: {
            provider: 'Yahoo Finance / ECB',
            baseCurrency: 'EUR',
            pollMin: 5,
            defaultStockSymbol: 'DAX',
            defaultFxPair: 'EUR / USD',
        },
    },
    customDetailUiTypes: ['finance:stocks', 'finance:fx'],
    searchProvider: financeSearchProvider,
    widgets: [
        {
            key: 'cat-stocks',
            type: 'finance:stocks',
            pkg: 'finance',
            title: 'Börsenkurs',
            description: 'Aktuelle Kurse für DAX, ETFs und Einzelaktien',
            keywords: 'finance börse aktien dax etf finanzen kurs',
            icon: 'ph-duotone ph-trend-up',
            iconColor: 'text-emerald-500',
            defaultSize: '2x1',
            availableSizes: BAR_SIZES,
            detailLabel: 'Watchlist',
            detailValue: 'DAX, IWDA, AAPL',
            prodReady: true,
        },
        {
            key: 'cat-fx',
            type: 'finance:fx',
            pkg: 'finance',
            title: 'Wechselkurs',
            description: 'Schnell-Umrechner für EUR, USD, CHF und GBP',
            keywords: 'finance wechselkurs währung euro dollar franken',
            icon: 'ph-duotone ph-arrows-left-right',
            iconColor: 'text-blue-500',
            defaultSize: '2x1',
            availableSizes: BAR_SIZES,
            detailLabel: 'Basiswährung',
            detailValue: 'EUR',
            prodReady: true,
        },
    ],
    PackageSettings: FinancePackageSettings,
    widgetComponents: {
        'finance:stocks': FinanceStocks,
        'finance:fx': FinanceFx,
    },
    widgetSettingsComponents: {
        'finance:stocks': FinanceStocksSettings,
        'finance:fx': FinanceFxSettings,
    },
};
