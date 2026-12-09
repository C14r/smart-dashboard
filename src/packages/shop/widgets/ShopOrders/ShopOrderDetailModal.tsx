import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/i18n';
import type { ShopifyOrderSummary } from '@/types/dashboard';

interface ShopOrderDetailModalProps {
    open: boolean;
    order: ShopifyOrderSummary | null;
    onClose: () => void;
}

function isAllowedAdminUrl(rawUrl: string | undefined): string | null {
    if (!rawUrl) {
        return null;
    }
    try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.myshopify.com')) {
            return parsed.toString();
        }
    } catch {
        return null;
    }
    return null;
}

function formatFullTimestamp(isoString: string, intlLocale: string): string {
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) {
        return isoString;
    }
    return new Intl.DateTimeFormat(intlLocale, {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(parsed);
}

export const ShopOrderDetailModal: React.FC<ShopOrderDetailModalProps> = ({
    open,
    order,
    onClose,
}) => {
    const { intlLocale, t } = useI18n();

    useEffect(() => {
        if (!open) {
            return;
        }
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, onClose]);

    if (!open || !order || typeof document === 'undefined') {
        return null;
    }

    const safeAdminUrl = isAllowedAdminUrl(order.adminUrl);

    const resolveFinancialLabel = (status: string): string => {
        switch (status.toLowerCase()) {
            case 'paid':
                return t('packages.shop.statusPaid');
            case 'refunded':
            case 'partially_refunded':
                return t('packages.shop.statusRefunded');
            default:
                return t('packages.shop.statusPending');
        }
    };

    const resolveFulfillmentLabel = (status: string): string => {
        switch (status.toLowerCase()) {
            case 'fulfilled':
                return t('packages.shop.fulfillmentFulfilled');
            case 'partial':
                return t('packages.shop.fulfillmentPartial');
            default:
                return t('packages.shop.fulfillmentUnfulfilled');
        }
    };

    const financialStatusClass =
        order.financialStatus.toLowerCase() === 'paid'
            ? 'text-green-600 dark:text-green-400'
            : order.financialStatus.toLowerCase().includes('refund')
              ? 'text-red-600 dark:text-red-400'
              : 'text-yellow-600 dark:text-yellow-400';

    const fulfillmentStatusClass =
        order.fulfillmentStatus.toLowerCase() === 'fulfilled'
            ? 'text-green-600 dark:text-green-400'
            : order.fulfillmentStatus.toLowerCase() === 'partial'
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-yellow-600 dark:text-yellow-400';

    const locationParts = [order.shippingCity, order.shippingCountry].filter(Boolean);
    const locationSummary = locationParts.join(', ');

    return createPortal(
        <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t('packages.shop.orderModalTitle', { orderNumber: order.orderNumber })}
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <i className="ph ph-receipt text-base text-slate-600 dark:text-slate-300"></i>
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                                {order.orderNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                                {formatFullTimestamp(order.createdAtIso, intlLocale)}
                            </span>
                        </div>
                        <h3 className="font-display text-lg font-bold mt-1 text-slate-900 dark:text-white truncate">
                            {order.customerDisplay}
                        </h3>
                        {(locationSummary || order.customerEmail) && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {locationSummary && <span>{locationSummary}</span>}
                                {locationSummary && order.customerEmail && (
                                    <span aria-hidden="true">·</span>
                                )}
                                {order.customerEmail && <span>{order.customerEmail}</span>}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {t('packages.shop.orderTotalLabel')}
                            </div>
                            <div className="font-display text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                                {order.formattedTotal}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t('common.close')}
                            className="w-8 h-8 rounded-md border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                            <i className="ph ph-x text-base"></i>
                        </button>
                    </div>
                </div>

                <div className="px-5 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                    <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 dark:text-slate-400">
                            {t('packages.shop.paymentStatusLabel')}:
                        </span>
                        <span className={`font-semibold ${financialStatusClass}`}>
                            {resolveFinancialLabel(order.financialStatus)}
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 dark:text-slate-400">
                            {t('packages.shop.fulfillmentStatusLabel')}:
                        </span>
                        <span className={`font-semibold ${fulfillmentStatusClass}`}>
                            {resolveFulfillmentLabel(order.fulfillmentStatus)}
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5 tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">
                            {t('packages.shop.itemsCountLabel')}:
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {order.itemsCount}
                        </span>
                    </div>
                </div>

                <div className="p-5 overflow-y-auto custom-scrollbar space-y-4">
                    <div>
                        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                            {t('packages.shop.lineItemsHeading')}
                        </h4>
                        {order.lineItems.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {t('packages.shop.noLineItems')}
                            </p>
                        ) : (
                            <div className="border border-neutral-200 dark:border-neutral-800 rounded-md divide-y divide-neutral-200 dark:divide-neutral-800">
                                {order.lineItems.map((lineItem) => (
                                    <div
                                        key={lineItem.id}
                                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                                    >
                                        <div className="min-w-0">
                                            <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                                {lineItem.title}
                                            </div>
                                            {(lineItem.variantTitle || lineItem.sku) && (
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                                                    {lineItem.variantTitle && (
                                                        <span>{lineItem.variantTitle}</span>
                                                    )}
                                                    {lineItem.variantTitle && lineItem.sku && (
                                                        <span aria-hidden="true">·</span>
                                                    )}
                                                    {lineItem.sku && (
                                                        <span className="font-mono">
                                                            {lineItem.sku}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-3 shrink-0 tabular-nums">
                                            <span className="text-slate-500 dark:text-slate-400">
                                                {lineItem.quantity} × {lineItem.formattedPrice}
                                            </span>
                                            <span className="font-semibold text-slate-900 dark:text-slate-100 min-w-16 text-right">
                                                {lineItem.formattedTotal}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {(order.note || order.tags.length > 0) && (
                        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2 text-xs">
                            {order.note && (
                                <div>
                                    <span className="font-medium text-slate-500 dark:text-slate-400 block mb-0.5">
                                        {t('packages.shop.orderNoteLabel')}
                                    </span>
                                    <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                                        {order.note}
                                    </p>
                                </div>
                            )}
                            {order.tags.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                    <span className="font-medium">
                                        {t('packages.shop.orderTagsLabel')}:
                                    </span>
                                    <span className="text-slate-700 dark:text-slate-300">
                                        {order.tags.join(' · ')}
                                    </span>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                        {t('common.close')}
                    </button>

                    {safeAdminUrl && (
                        <a
                            href={safeAdminUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-1.5 rounded-md bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 flex items-center gap-1.5"
                        >
                            <span>{t('packages.shop.openInShopifyAdmin')}</span>
                            <i className="ph ph-arrow-square-out text-sm"></i>
                        </a>
                    )}
                </div>
            </div>
        </div>,
        document.body,
    );
};
