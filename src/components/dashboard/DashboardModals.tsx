import React, { useCallback } from 'react';
import { AddWidgetModal } from '@/components/AddWidgetModal';
import { PluginSettingsErrorBoundary } from '@/components/PluginErrorBoundary';
import { QuickEditModal } from '@/components/QuickEditModal';
import { SearchHistoryModal } from '@/components/SearchHistoryModal';
import { SettingsModal } from '@/components/SettingsModal/SettingsModal';
import { resolveScreenTitle, useI18n } from '@/i18n';
import { getWidgetPackage } from '@/services/api';
import { REGISTERED_PACKAGES } from '@/services/packageRegistry';
import {
    useDashboardActions,
    useDashboardDerived,
    useDashboardState,
} from '@/state/useDashboardContext';
import type {
    AppProfile,
    ScreenKey,
    SearchHistoryEntry,
    WidgetInstanceConfig,
} from '@/types/dashboard';

interface DashboardModalsProps {
    authRequired: boolean;
    onLogout: () => Promise<void>;
    onApplyProfilePreset: (profile: AppProfile) => Promise<void>;
    onExportBackup: () => Promise<{ filename: string }>;
    onImportBackup: (rawPayload: unknown) => Promise<{ restoredWallpapers: number }>;
    onOpenScreenAndArrange: (screenKey: ScreenKey) => void;
    onClockFormatChanged: () => void;
    searchHistory: SearchHistoryEntry[];
    onSelectHistoryEntry: (entry: SearchHistoryEntry) => void;
    onDeleteHistoryEntry: (id: string) => void;
    onClearHistory: () => Promise<void>;
}

export const DashboardModals: React.FC<DashboardModalsProps> = ({
    authRequired,
    onLogout,
    onApplyProfilePreset,
    onExportBackup,
    onImportBackup,
    onOpenScreenAndArrange,
    onClockFormatChanged,
    searchHistory,
    onSelectHistoryEntry,
    onDeleteHistoryEntry,
    onClearHistory,
}) => {
    const { lang, t } = useI18n();
    const state = useDashboardState();
    const actions = useDashboardActions();
    const derived = useDashboardDerived();

    const renderWidgetSettingsComponent = useCallback(
        (widget: WidgetInstanceConfig) => {
            const packageSlug = getWidgetPackage(widget.type);
            const manifest = REGISTERED_PACKAGES[packageSlug];
            const SettingsComponent = manifest?.widgetSettingsComponents?.[widget.type];
            if (!SettingsComponent) {
                return null;
            }
            return (
                <PluginSettingsErrorBoundary scopeKey={widget.id}>
                    <SettingsComponent
                        widget={widget}
                        settings={state.settings}
                        screensConfig={state.screensConfig}
                        screenOrder={state.screenOrder}
                        todos={state.todos}
                        onUpdateWidget={(patch) => actions.updateWidgetById(widget.id, patch)}
                        onUpdateSettings={actions.setSettings}
                        onUpdateTodos={actions.updateTodos}
                    />
                </PluginSettingsErrorBoundary>
            );
        },
        [actions, state.screenOrder, state.screensConfig, state.settings, state.todos],
    );

    return (
        <>
            <SettingsModal
                authRequired={authRequired}
                onLogout={onLogout}
                onApplyProfilePreset={onApplyProfilePreset}
                onExportBackup={onExportBackup}
                onImportBackup={onImportBackup}
                onOpenScreenAndArrange={onOpenScreenAndArrange}
                onClockFormatChanged={onClockFormatChanged}
                searchHistoryCount={searchHistory.length}
                renderWidgetSettingsComponent={renderWidgetSettingsComponent}
            />

            <SearchHistoryModal
                open={state.historyModalOpen}
                entries={searchHistory}
                onClose={() => actions.setHistoryModalOpen(false)}
                onSelectEntry={onSelectHistoryEntry}
                onDeleteEntry={onDeleteHistoryEntry}
                onClearAll={() => void onClearHistory()}
            />

            <AddWidgetModal
                open={state.addWidgetOpen}
                targetScreenTitle={
                    state.screensConfig[state.addWidgetTargetScreen]
                        ? resolveScreenTitle(
                              state.screensConfig[state.addWidgetTargetScreen],
                              lang,
                          )
                        : t('common.dashboard')
                }
                packages={derived.visiblePackages}
                widgetPackageFilter={state.widgetPackageFilter}
                setWidgetPackageFilter={(updater) => {
                    const next =
                        typeof updater === 'function'
                            ? updater(state.widgetPackageFilter)
                            : updater;
                    actions.setWidgetPackageFilter(next);
                }}
                widgetSearchQuery={state.widgetSearchQuery}
                setWidgetSearchQuery={(updater) => {
                    const next =
                        typeof updater === 'function'
                            ? updater(state.widgetSearchQuery)
                            : updater;
                    actions.setWidgetSearchQuery(next);
                }}
                widgetSearchInputRef={actions.widgetSearchInputRef}
                catalogCountForPackage={derived.catalogCountForPackage}
                filteredWidgetCatalog={derived.filteredWidgetCatalog}
                onAddWidget={actions.addWidgetFromCatalog}
                onManagePackages={() => {
                    actions.closeAddWidgetModal();
                    actions.openSettings('packages');
                }}
                onClose={actions.closeAddWidgetModal}
            />

            <QuickEditModal
                open={Boolean(state.quickEditWidgetId)}
                widget={derived.quickEditWidget}
                screensConfig={state.screensConfig}
                titleInputRef={actions.quickEditTitleInputRef}
                getTileSize={actions.getTileSize}
                onSetTileSize={actions.setTileSize}
                onUpdateWidget={actions.updateWidgetById}
                onDuplicateWidget={actions.duplicateWidget}
                onDeleteWidget={actions.deleteWidget}
                renderWidgetSettingsComponent={renderWidgetSettingsComponent}
                onClose={actions.closeQuickEdit}
            />
        </>
    );
};
