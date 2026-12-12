import React, { useState } from 'react';
import { useI18n } from '@/i18n';
import { MOCK_TODO_ITEMS as DEFAULT_TODO_ITEMS } from '@/packages/core/mock';
import { CORE_SUBCATEGORIES } from '@/services/constants';
import type { PackageSettingsProps } from '@/types/dashboard';

type CoreSection = 'all' | (typeof CORE_SUBCATEGORIES)[number]['key'];

export const CorePackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    onUpdateSettings,
    onOpenSearchSettings,
    onClockFormatChanged,
    todos = [],
    onUpdateTodos,
}) => {
    const { t, messages } = useI18n();
    const [activeSection, setActiveSection] = useState<CoreSection>('all');
    const openCount = todos.filter((item) => !item.done).length;
    const doneCount = todos.length - openCount;

    const showClock = activeSection === 'all' || activeSection === 'Uhr & Timer';
    const showProductivity = activeSection === 'all' || activeSection === 'Aufgaben & Notizen';
    const showNavigation = activeSection === 'all' || activeSection === 'Navigation & Links';
    const showAutomation = activeSection === 'all' || activeSection === 'APIs & Webhooks';
    const showNetwork = activeSection === 'all' || activeSection === 'Netzwerk & Dienste';
    const showSystem = activeSection === 'all' || activeSection === 'System & Layout';

    return (
        <div className="space-y-5">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.core.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('packages.core.description')}
                </p>
            </div>

            {/* Subcategory Switcher */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-3">
                <button
                    type="button"
                    onClick={() => setActiveSection('all')}
                    className={`${
                        activeSection === 'all'
                            ? 'bg-accent-600 text-accent-contrast'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    } px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors`}
                >
                    {t('common.all')}
                </button>
                {CORE_SUBCATEGORIES.map((sub) => (
                    <button
                        key={sub.key}
                        type="button"
                        onClick={() => setActiveSection(sub.key)}
                        className={`${
                            activeSection === sub.key
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        } px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5`}
                    >
                        <i className={`${sub.icon} text-sm`}></i>
                        <span>{messages.subcategories[sub.key] || sub.label}</span>
                    </button>
                ))}
            </div>

            <div className="space-y-6 text-sm">
                {showClock && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            {t('packages.core.sectionClockHeader')}
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">
                                        {t('packages.core.showSeconds')}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                        {t('packages.core.showSecondsDesc')}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            clock: {
                                                ...previous.clock,
                                                showSeconds: !previous.clock.showSeconds,
                                            },
                                        }))
                                    }
                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                                        settings.clock.showSeconds
                                            ? 'bg-accent-600 text-accent-contrast'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {settings.clock.showSeconds ? t('common.on') : t('common.off')}
                                </button>
                            </div>
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">
                                        {t('packages.core.timeFormat')}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                        {t('packages.core.timeFormatDesc')}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            clock: {
                                                ...previous.clock,
                                                format24h: !previous.clock.format24h,
                                            },
                                        }));
                                        onClockFormatChanged?.();
                                    }}
                                    className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium tabular-nums cursor-pointer"
                                >
                                    {settings.clock.format24h
                                        ? t('packages.core.format24h')
                                        : t('packages.core.format12h')}
                                </button>
                            </div>
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">
                                        {t('packages.core.defaultCountdown')}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                        {t('packages.core.defaultCountdownDesc')}
                                    </div>
                                </div>
                                <div className="flex gap-1.5 text-xs">
                                    {[5, 15, 30].map((m) => (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() =>
                                                onUpdateSettings((previous) => ({
                                                    ...previous,
                                                    clock: {
                                                        ...previous.clock,
                                                        defaultCountdownMin: m,
                                                    },
                                                }))
                                            }
                                            className={`px-3 py-1.5 rounded-lg tabular-nums font-medium cursor-pointer ${
                                                settings.clock.defaultCountdownMin === m
                                                    ? 'bg-accent-600 text-accent-contrast'
                                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                            }`}
                                        >
                                            {t('common.minShort', { min: m })}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {showProductivity && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            {t('packages.core.sectionProductivityHeader')}
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">
                                        {t('packages.core.cleanupTodos')}
                                    </div>
                                    <div className="text-xs text-slate-500 tabular-nums">
                                        {t('packages.core.todoCountSummary', {
                                            open: openCount,
                                            done: doneCount,
                                        })}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        disabled={!onUpdateTodos || doneCount === 0}
                                        onClick={() =>
                                            onUpdateTodos?.((previous) =>
                                                previous.filter((item) => !item.done),
                                            )
                                        }
                                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium cursor-pointer"
                                    >
                                        {t('packages.core.clearCompleted')}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!onUpdateTodos}
                                        onClick={() =>
                                            onUpdateTodos?.(() =>
                                                DEFAULT_TODO_ITEMS.map((item) => ({ ...item })),
                                            )
                                        }
                                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-xs font-medium cursor-pointer"
                                    >
                                        {t('packages.core.loadExamples')}
                                    </button>
                                </div>
                            </div>
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">
                                        {t('packages.core.notesTilesTitle')}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                        {t('packages.core.notesTilesDesc')}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {showNavigation && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            {t('packages.core.sectionNavigationHeader')}
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">{t('system.openLinksTitle')}</div>
                                    <div className="text-xs text-slate-500">
                                        {t('packages.core.openBookmarksNewTabDesc')}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            openLinksNewTab: !previous.openLinksNewTab,
                                        }))
                                    }
                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                                        settings.openLinksNewTab
                                            ? 'bg-accent-600 text-accent-contrast'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {settings.openLinksNewTab
                                        ? t('common.newTab')
                                        : t('common.sameTab')}
                                </button>
                            </div>
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div className="text-xs text-slate-600 dark:text-slate-300">
                                    {t('packages.core.searchHintPrefix')}
                                    <span className="font-semibold text-slate-900 dark:text-white">
                                        {t('packages.core.searchHintPath')}
                                    </span>
                                    {t('packages.core.searchHintSuffix')}
                                </div>
                                <button
                                    type="button"
                                    onClick={onOpenSearchSettings}
                                    className="text-xs font-semibold text-accent-600 dark:text-accent-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    {t('packages.core.goToSearchBtn')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {showAutomation && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            {t('packages.core.sectionAutomationHeader')}
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5">
                                <div className="font-medium">
                                    {t('packages.core.automationCustomApiTitle')}
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                    {t('packages.core.automationCustomApiDesc')}
                                </div>
                            </div>
                            <div className="py-3.5">
                                <div className="font-medium">
                                    {t('packages.core.automationWebhookTitle')}
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                    {t('packages.core.automationWebhookDesc')}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {showNetwork && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            {t('packages.core.sectionNetworkHeader')}
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">
                                        {t('packages.core.maskWanLabel')}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                        {t('packages.core.maskWanDesc')}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            core: {
                                                ...previous.core,
                                                maskPublicIp: !previous.core.maskPublicIp,
                                            },
                                        }))
                                    }
                                    className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer shrink-0 transition-colors ${
                                        settings.core.maskPublicIp
                                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                            : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                                    }`}
                                >
                                    {settings.core.maskPublicIp
                                        ? t('common.active')
                                        : t('common.off')}
                                </button>
                            </div>
                            <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                                <span className="font-medium">
                                    {t('packages.core.checkIntervalLabel')}
                                </span>
                                <div className="flex gap-1.5">
                                    {[5, 10, 15, 30].map((seconds) => (
                                        <button
                                            key={seconds}
                                            type="button"
                                            onClick={() =>
                                                onUpdateSettings((previous) => ({
                                                    ...previous,
                                                    core: {
                                                        ...previous.core,
                                                        pingSec: seconds,
                                                    },
                                                }))
                                            }
                                            className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                                settings.core.pingSec === seconds
                                                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                                    : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                                            }`}
                                        >
                                            {t('common.everySeconds', { sec: seconds })}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {showSystem && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            {t('packages.core.sectionSystemHeader')}
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">{t('design.glassModeTitle')}</div>
                                    <div className="text-xs text-slate-500">
                                        {t('packages.core.glassModeDesc')}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            glassMode: !previous.glassMode,
                                        }))
                                    }
                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                                        settings.glassMode
                                            ? 'bg-accent-600 text-accent-contrast'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {settings.glassMode ? t('common.active') : t('common.off')}
                                </button>
                            </div>
                            <div className="py-3.5">
                                <div className="font-medium">
                                    {t('packages.core.hostInfoPackageTitle')}
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                    {t('packages.core.hostInfoPackageDesc')}
                                </div>
                            </div>
                            <div className="py-3.5 text-xs text-slate-500 dark:text-slate-400">
                                {t('packages.core.spacerHintPrefix')}
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                    {t('packages.core.spacerHintEmpty')}
                                </span>
                                {t('packages.core.spacerHintAnd')}
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                    {t('packages.core.spacerHintRecessed')}
                                </span>
                                {t('packages.core.spacerHintSuffix')}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
