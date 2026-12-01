import React, { useMemo, useState } from 'react';
import { getLocalizedPackageDescription, getLocalizedPackageName, useI18n } from '@/i18n';
import {
    useDashboardActions,
    useDashboardDerived,
    useDashboardState,
} from '@/state/useDashboardContext';

export const PackagesSettingsTab: React.FC = () => {
    const { t, lang } = useI18n();
    const { settings } = useDashboardState();
    const {
        togglePackageEnabled: onTogglePackage,
        enableAllPackages: onEnableAllPackages,
        disableUnusedPackages: onDisableUnusedPackages,
        setSettingsTab,
    } = useDashboardActions();
    const {
        profilePackages: packages,
        packageCatalogCount,
        packagePlacedCount,
    } = useDashboardDerived();
    const disabledPackages = useMemo(
        () => settings.disabledPackages || [],
        [settings.disabledPackages],
    );
    const onOpenPackageSettings = (slug: string) => setSettingsTab(`pkg-${slug}`);
    const [searchQuery, setSearchQuery] = useState<string>('');

    const disabledSet = useMemo(() => new Set(disabledPackages), [disabledPackages]);
    const activeCount = useMemo(
        () => packages.filter((p) => p.slug === 'core' || !disabledSet.has(p.slug)).length,
        [disabledSet, packages],
    );
    const hasDisabledOptional = activeCount < packages.length;
    const hasUnusedEnabled = useMemo(
        () =>
            packages.some(
                (p) =>
                    p.slug !== 'core' &&
                    !disabledSet.has(p.slug) &&
                    packagePlacedCount(p.slug) === 0,
            ),
        [disabledSet, packagePlacedCount, packages],
    );

    const filteredPackages = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) {return packages;}
        return packages.filter((package_) => {
            const localizedName = getLocalizedPackageName(package_.slug, lang).toLowerCase();
            const desc = getLocalizedPackageDescription(package_.slug, lang).toLowerCase();
            return (
                localizedName.includes(q) ||
                package_.name.toLowerCase().includes(q) ||
                package_.slug.toLowerCase().includes(q) ||
                desc.includes(q)
            );
        });
    }, [lang, packages, searchQuery]);

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                    <h3 className="font-display text-base font-bold">
                        {t('packageManager.title')}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('packageManager.subtitle')}
                    </p>
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0 pt-0.5">
                    {t('packageManager.activeSummary', {
                        active: activeCount,
                        total: packages.length,
                    })}
                </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-1 max-w-xs flex items-center">
                    <i className="ph ph-magnifying-glass text-sm text-slate-400 absolute left-3 pointer-events-none"></i>
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t('packageManager.searchPlaceholder')}
                        aria-label={t('packageManager.searchAria')}
                        className="w-full h-9 pl-8 pr-7 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                    />
                    {searchQuery.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label={t('packageManager.clearSearchAria')}
                            className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                            <i className="ph-bold ph-x text-xs"></i>
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                        type="button"
                        disabled={!hasDisabledOptional}
                        onClick={onEnableAllPackages}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                        {t('packageManager.enableAllBtn')}
                    </button>
                    <button
                        type="button"
                        disabled={!hasUnusedEnabled}
                        onClick={onDisableUnusedPackages}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                        {t('packageManager.disableUnusedBtn')}
                    </button>
                </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                {filteredPackages.map((package_) => {
                    const isCore = package_.slug === 'core';
                    const isEnabled = isCore || !disabledSet.has(package_.slug);
                    const localizedName = getLocalizedPackageName(package_.slug, lang);
                    const desc = getLocalizedPackageDescription(package_.slug, lang);
                    const catalogCount = packageCatalogCount(package_.slug);
                    const placedCount = packagePlacedCount(package_.slug);

                    return (
                        <div
                            key={package_.slug}
                            className="py-3.5 flex items-center justify-between gap-4"
                        >
                            <div className="flex items-start gap-3 min-w-0">
                                <span
                                    className={`${
                                        isEnabled
                                            ? 'bg-accent-50 dark:bg-accent-950/40 text-accent-600 dark:text-accent-400'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                                    } w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition-colors`}
                                >
                                    <i className={`text-lg ${package_.icon}`}></i>
                                </span>

                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className={`${
                                                isEnabled
                                                    ? 'text-slate-900 dark:text-slate-100'
                                                    : 'text-slate-500 dark:text-slate-400'
                                            } text-sm font-semibold`}
                                        >
                                            {localizedName}
                                        </span>
                                        {isCore && (
                                            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                                                · {t('packageManager.alwaysActiveBadge')}
                                            </span>
                                        )}
                                        {package_.origin === 'external' && (
                                            <span className="text-[11px] font-medium text-accent-600 dark:text-accent-400">
                                                · {t('packageManager.externalBadge')}
                                                {package_.version
                                                    ? ` ${t('packageManager.packageMetaVersion', {
                                                          version: package_.version,
                                                      })}`
                                                    : ''}
                                            </span>
                                        )}
                                    </div>

                                    {desc && (
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                                            {desc}
                                        </p>
                                    )}

                                    <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 flex flex-wrap items-center gap-1.5 tabular-nums">
                                        <span>
                                            {catalogCount === 1
                                                ? t('packageManager.catalogTilesSingular')
                                                : t('packageManager.catalogTilesCount', {
                                                      count: catalogCount,
                                                  })}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                            {placedCount > 0
                                                ? t('packageManager.placedCount', {
                                                      count: placedCount,
                                                  })
                                                : t('packageManager.placedNone')}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                                {isEnabled && (
                                    <button
                                        type="button"
                                        onClick={() => onOpenPackageSettings(package_.slug)}
                                        title={t('packageManager.openSettingsTitle', {
                                            name: localizedName,
                                        })}
                                        className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                                    >
                                        <i className="ph ph-sliders-horizontal text-xs"></i>
                                        <span>{t('packageManager.openSettingsBtn')}</span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={isEnabled}
                                    aria-label={t('packageManager.toggleAria', {
                                        name: localizedName,
                                    })}
                                    disabled={isCore}
                                    onClick={() => onTogglePackage(package_.slug)}
                                    className={`${
                                        isEnabled
                                            ? 'bg-accent-600'
                                            : 'bg-slate-300 dark:bg-slate-700'
                                    } ${
                                        isCore ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                                    } w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center`}
                                >
                                    <span
                                        className={`${
                                            isEnabled ? 'translate-x-4' : 'translate-x-0'
                                        } w-5 h-5 rounded-full bg-white shadow transition-transform block`}
                                    ></span>
                                </button>
                            </div>
                        </div>
                    );
                })}

                {filteredPackages.length === 0 && (
                    <div className="py-8 text-center text-xs text-slate-400">
                        {t('packageManager.emptyFilter')}
                    </div>
                )}
            </div>

            <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {t('packageManager.nonDestructiveHint')}
            </p>
        </div>
    );
};
