import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { FinancePackageSettings } from '@/packages/finance/PackageSettings';
import { FinanceFx } from '@/packages/finance/widgets/FinanceFx/FinanceFx';
import { FinanceFxSettings } from '@/packages/finance/widgets/FinanceFx/FinanceFxSettings';
import { FinanceStocks } from '@/packages/finance/widgets/FinanceStocks/FinanceStocks';
import { FinanceStocksSettings } from '@/packages/finance/widgets/FinanceStocks/FinanceStocksSettings';

export const financePackageManifest: DashboardPackageManifest = {
    slug: 'finance',
    name: 'Finanzen & Kurse',
    icon: 'ph ph-trend-up',
    description: 'Börsenkurse (DAX, MSCI World, Apple) und Währungsumrechner.',
    defaultSettings: {
        finance: {
            provider: 'Yahoo Finance / ECB',
            baseCurrency: 'EUR',
            pollMin: 5,
            defaultStockSymbol: 'DAX',
            defaultFxPair: 'EUR / USD',
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'finance'),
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
