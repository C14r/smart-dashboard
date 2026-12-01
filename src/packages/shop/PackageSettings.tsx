import React, { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { fetchShopifyMetrics, type ShopifyMetricsPayload } from '@/packages/shop/api';
import type { PackageSettingsProps } from '@/types/dashboard';

export const ShopPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const [statusPayload, setStatusPayload] = useState<ShopifyMetricsPayload | null>(null);
    const [statusError, setStatusError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        setStatusError(null);
        void fetchShopifyMetrics(
            {
                domain: settings.mailShop.shopifyDomain,
                period: 'today',
                pollMin: settings.mailShop.shopifyPollMin,
            },
            controller.signal,
        )
            .then((res) => setStatusPayload(res))
            .catch((error) => {
                if (error instanceof DOMException && error.name === 'AbortError') {return;}
                setStatusPayload(null);
                setStatusError(error instanceof Error ? error.message : null);
            });
        return () => controller.abort();
    }, [settings.mailShop.shopifyDomain, settings.mailShop.shopifyPollMin, settings.mockMode]);

    const isLive = statusPayload?.isDemo === false;

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.shop.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'shop' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="space-y-4 text-sm">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.shop.storeDomain')}
                    </label>
                    <input
                        type="text"
                        value={settings.mailShop.shopifyDomain}
                        onChange={(e) =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                mailShop: { ...previous.mailShop, shopifyDomain: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                    />
                </div>
                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.shop.pollingInterval')}</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                mailShop: {
                                    ...previous.mailShop,
                                    shopifyPollMin: previous.mailShop.shopifyPollMin === 5 ? 15 : 5,
                                },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {t('common.everyMinutes', { min: settings.mailShop.shopifyPollMin })}
                    </button>
                </div>
                <div
                    className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                        isLive
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/60'
                    }`}
                >
                    <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <i
                            className={`ph ${
                                isLive
                                    ? 'ph-check-circle text-emerald-600 dark:text-emerald-400'
                                    : 'ph-flask text-amber-600 dark:text-amber-400'
                            }`}
                        ></i>
                        <span>
                            {isLive
                                ? t('packages.shop.statusLiveTitle', {
                                      store: statusPayload?.storeDomain || settings.mailShop.shopifyDomain,
                                  })
                                : t('packages.shop.statusDemoTitle')}
                        </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        {statusError || t('packages.shop.serverEnvHintBody')}
                    </p>
                </div>
            </div>
        </div>
    );
};
