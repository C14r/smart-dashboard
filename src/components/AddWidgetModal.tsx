import React, { useMemo } from 'react';
import { CORE_SUBCATEGORIES, getPackageNameBySlug } from '@/services/api';
import type { WidgetCatalogItem, WidgetPackageMeta } from '@/types/dashboard';

interface AddWidgetModalProps {
    open: boolean;
    targetScreenTitle: string;
    packages: WidgetPackageMeta[];
    widgetPackageFilter: string;
    setWidgetPackageFilter: React.Dispatch<React.SetStateAction<string>>;
    widgetSearchQuery: string;
    setWidgetSearchQuery: React.Dispatch<React.SetStateAction<string>>;
    widgetSearchInputRef: React.RefObject<HTMLInputElement | null>;
    catalogCountForPackage: (pkgSlug: string) => number;
    filteredWidgetCatalog: WidgetCatalogItem[];
    onAddWidget: (item: WidgetCatalogItem) => void;
    onClose: () => void;
}

export const AddWidgetModal: React.FC<AddWidgetModalProps> = ({
    open,
    targetScreenTitle,
    packages,
    widgetPackageFilter,
    setWidgetPackageFilter,
    widgetSearchQuery,
    setWidgetSearchQuery,
    widgetSearchInputRef,
    catalogCountForPackage,
    filteredWidgetCatalog,
    onAddWidget,
    onClose,
}) => {
    const showGroupedCoreHeaders = widgetPackageFilter === 'core';

    const groupedCoreItems = useMemo(() => {
        if (!showGroupedCoreHeaders) return null;
        const groups: Array<{
            key: string;
            label: string;
            icon: string;
            items: WidgetCatalogItem[];
        }> = CORE_SUBCATEGORIES.map((sub) => ({
            key: sub.key,
            label: sub.label,
            icon: sub.icon,
            items: filteredWidgetCatalog.filter((item) => item.category === sub.key),
        })).filter((g) => g.items.length > 0);
        const uncategorized = filteredWidgetCatalog.filter((item) => !item.category);
        if (uncategorized.length > 0) {
            groups.push({
                key: 'Sonstige',
                label: 'Sonstige',
                icon: 'ph ph-package',
                items: uncategorized,
            });
        }
        return groups;
    }, [filteredWidgetCatalog, showGroupedCoreHeaders]);

    if (!open) return null;

    const renderCatalogRow = (item: WidgetCatalogItem) => (
        <button
            key={item.key}
            type="button"
            onClick={() => onAddWidget(item)}
            className="w-full px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between gap-4 transition-colors cursor-pointer group"
        >
            <span className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <i className={`text-xl ${item.icon} ${item.iconColor}`}></i>
                </span>
                <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.description}
                    </span>
                    <span className="block text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        <span>{getPackageNameBySlug(item.pkg)}</span>
                        {item.category && (
                            <>
                                <span aria-hidden="true"> · </span>
                                <span>{item.category}</span>
                            </>
                        )}
                        <span aria-hidden="true"> · </span>
                        <span>{item.type}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{item.defaultSize}</span>
                    </span>
                </span>
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-600 text-slate-700 dark:text-slate-200 group-hover:text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5">
                <i className="ph-bold ph-plus text-xs"></i>
                <span>Hinzufügen</span>
            </span>
        </button>
    );

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Kachel aus Liste auswählen"
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-3xl h-[82vh] max-h-[680px] flex flex-col overflow-hidden"
            >
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <i className="ph-duotone ph-squares-four text-lg text-blue-600 dark:text-blue-400 shrink-0"></i>
                        <h2 className="font-display text-base font-bold truncate">
                            Kachel zu „{targetScreenTitle}“ hinzufügen
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Auswahl schließen"
                        className="w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                        <i className="ph-bold ph-x text-base"></i>
                    </button>
                </div>

                <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                    <aside className="hidden md:flex md:flex-col w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 overflow-y-auto custom-scrollbar p-3 gap-1">
                        <button
                            type="button"
                            onClick={() => setWidgetPackageFilter('all')}
                            className={`${
                                widgetPackageFilter === 'all'
                                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                            } px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer text-left`}
                        >
                            <span className="flex items-center gap-2.5 min-w-0">
                                <i className="ph ph-squares-four text-base shrink-0"></i>
                                <span className="truncate">Alle Pakete</span>
                            </span>
                            <span className="text-[11px] tabular-nums text-slate-400 shrink-0">
                                {catalogCountForPackage('all')}
                            </span>
                        </button>

                        <div className="px-2.5 pt-2.5 pb-1 text-[11px] font-semibold text-slate-400">
                            Nach Paket
                        </div>

                        {packages.map((pkg) => (
                            <React.Fragment key={pkg.slug}>
                                <button
                                    type="button"
                                    onClick={() => setWidgetPackageFilter(pkg.slug)}
                                    className={`${
                                        widgetPackageFilter === pkg.slug
                                            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                            : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                    } px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer text-left`}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <i className={`text-base shrink-0 ${pkg.icon}`}></i>
                                        <span className="truncate">{pkg.name}</span>
                                    </span>
                                    <span className="text-[11px] tabular-nums text-slate-400 shrink-0">
                                        {catalogCountForPackage(pkg.slug)}
                                    </span>
                                </button>

                                {pkg.slug === 'core' && (
                                    <div className="ml-3 pl-2 border-l border-slate-200 dark:border-slate-800 space-y-0.5 my-0.5">
                                        {CORE_SUBCATEGORIES.map((sub) => {
                                            const filterKey = `core:${sub.key}`;
                                            const count = catalogCountForPackage(filterKey);
                                            if (count === 0) return null;
                                            return (
                                                <button
                                                    key={filterKey}
                                                    type="button"
                                                    onClick={() => setWidgetPackageFilter(filterKey)}
                                                    className={`${
                                                        widgetPackageFilter === filterKey
                                                            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                                            : 'border-transparent text-slate-500 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-900/60 hover:text-slate-800 dark:hover:text-slate-200'
                                                    } w-full px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 cursor-pointer text-left`}
                                                >
                                                    <span className="flex items-center gap-2 min-w-0">
                                                        <i className={`text-sm shrink-0 ${sub.icon}`}></i>
                                                        <span className="truncate">{sub.label}</span>
                                                    </span>
                                                    <span className="text-[10px] tabular-nums text-slate-400 shrink-0">
                                                        {count}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </aside>

                    <div className="flex-1 flex flex-col min-w-0 min-h-0">
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5 shrink-0">
                            <div className="relative flex-1 flex items-center">
                                <i className="ph ph-magnifying-glass text-base text-slate-400 absolute left-3.5 pointer-events-none"></i>
                                <input
                                    type="text"
                                    ref={widgetSearchInputRef}
                                    value={widgetSearchQuery}
                                    onChange={(e) => setWidgetSearchQuery(e.target.value)}
                                    placeholder="Kacheln durchsuchen (z. B. Uhr, Notizfeld, To-Do-Liste, Sport)..."
                                    aria-label="Kacheln durchsuchen"
                                    className="w-full h-10 pl-10 pr-9 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
                                />
                                {widgetSearchQuery.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setWidgetSearchQuery('')}
                                        aria-label="Suche leeren"
                                        className="absolute right-2.5 w-6 h-6 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer"
                                    >
                                        <i className="ph-bold ph-x text-xs"></i>
                                    </button>
                                )}
                            </div>

                            <select
                                value={widgetPackageFilter}
                                onChange={(e) => setWidgetPackageFilter(e.target.value)}
                                aria-label="Paket auswählen"
                                className="md:hidden h-10 px-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                            >
                                <option value="all">
                                    Alle Pakete ({catalogCountForPackage('all')})
                                </option>
                                {packages.map((pkg) => (
                                    <React.Fragment key={pkg.slug}>
                                        <option value={pkg.slug}>
                                            {pkg.name} ({catalogCountForPackage(pkg.slug)})
                                        </option>
                                        {pkg.slug === 'core' &&
                                            CORE_SUBCATEGORIES.map((sub) => {
                                                const key = `core:${sub.key}`;
                                                return (
                                                    <option key={key} value={key}>
                                                        Kern · {sub.label} ({catalogCountForPackage(key)})
                                                    </option>
                                                );
                                            })}
                                    </React.Fragment>
                                ))}
                            </select>
                        </div>

                        <div className="flex-1 overflow-y-auto custom-scrollbar">
                            {groupedCoreItems ? (
                                groupedCoreItems.map((group) => (
                                    <div key={group.key}>
                                        <div className="px-5 py-2 bg-slate-50/90 dark:bg-slate-950/60 border-y border-slate-100 dark:border-slate-800/80 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            <i className={`${group.icon} text-xs`}></i>
                                            <span>{group.label}</span>
                                        </div>
                                        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                            {group.items.map(renderCatalogRow)}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                    {filteredWidgetCatalog.map(renderCatalogRow)}
                                </div>
                            )}

                            {filteredWidgetCatalog.length === 0 && (
                                <div className="px-5 py-12 text-center">
                                    <i className="ph-duotone ph-magnifying-glass text-3xl text-slate-400 mb-2"></i>
                                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                                        Keine passenden Kacheln gefunden
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                        Suchbegriff anpassen oder Paket-Filter zurücksetzen.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setWidgetSearchQuery('');
                                            setWidgetPackageFilter('all');
                                        }}
                                        className="mt-3 px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                                    >
                                        Filter zurücksetzen
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
