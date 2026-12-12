import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { useI18n } from '@/i18n';
import type { ScreenKey, TileSize, WidgetInstanceConfig } from '@/types/dashboard';

interface TileBoundaryProps {
    widget: WidgetInstanceConfig;
    screen: ScreenKey;
    tileSize: TileSize;
    spanClass: string;
    dragClass: string;
    order: number;
    arrangeMode: boolean;
    onPointerDown: (event: React.PointerEvent<HTMLElement>, sk: ScreenKey, tileId: string) => void;
    onResizePointerDown: (
        event: React.PointerEvent<HTMLElement>,
        sk: ScreenKey,
        tileId: string,
    ) => void;
    onEdit: (sk: ScreenKey, tileId: string) => void;
    onDelete: (sk: ScreenKey, tileId: string) => void;
    children: React.ReactNode;
}

interface BoundaryState {
    hasError: boolean;
    errorMessage: string;
}

const TileErrorFallback: React.FC<{
    widget: WidgetInstanceConfig;
    screen: ScreenKey;
    tileSize: TileSize;
    spanClass: string;
    dragClass: string;
    order: number;
    arrangeMode: boolean;
    onPointerDown: (event: React.PointerEvent<HTMLElement>, sk: ScreenKey, tileId: string) => void;
    onResizePointerDown: (
        event: React.PointerEvent<HTMLElement>,
        sk: ScreenKey,
        tileId: string,
    ) => void;
    onEdit: (sk: ScreenKey, tileId: string) => void;
    onDelete: (sk: ScreenKey, tileId: string) => void;
    onReset: () => void;
}> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onReset,
}) => {
    const { t } = useI18n();
    if (!widget.visible) {
        return null;
    }

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/70 rounded-2xl p-3 flex flex-col items-center justify-center text-center gap-1.5`.trim()}
        >
            <i className="ph-duotone ph-warning-circle text-xl text-red-500"></i>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate max-w-full">
                {widget.title || widget.type}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                {t('pluginErrors.tileRenderFailed')}
            </span>
            {!arrangeMode && (
                <button
                    type="button"
                    onClick={onReset}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                >
                    {t('common.retry')}
                </button>
            )}
            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </div>
    );
};

export class WidgetTileErrorBoundary extends React.Component<TileBoundaryProps, BoundaryState> {
    state: BoundaryState = {
        hasError: false,
        errorMessage: '',
    };

    static getDerivedStateFromError(error: Error): BoundaryState {
        return {
            hasError: true,
            errorMessage: error?.message || '',
        };
    }

    componentDidCatch(error: Error): void {
        console.error(`[plugins] Widget-Fehler (${this.props.widget.type}):`, error);
    }

    componentDidUpdate(previousProps: TileBoundaryProps): void {
        if (this.state.hasError && previousProps.widget.id !== this.props.widget.id) {
            this.setState({ hasError: false, errorMessage: '' });
        }
    }

    render(): React.ReactNode {
        if (this.state.hasError) {
            return (
                <TileErrorFallback
                    widget={this.props.widget}
                    screen={this.props.screen}
                    tileSize={this.props.tileSize}
                    spanClass={this.props.spanClass}
                    dragClass={this.props.dragClass}
                    order={this.props.order}
                    arrangeMode={this.props.arrangeMode}
                    onPointerDown={this.props.onPointerDown}
                    onResizePointerDown={this.props.onResizePointerDown}
                    onEdit={this.props.onEdit}
                    onDelete={this.props.onDelete}
                    onReset={() => this.setState({ hasError: false, errorMessage: '' })}
                />
            );
        }
        return this.props.children;
    }
}

interface SettingsBoundaryProps {
    scopeKey: string;
    children: React.ReactNode;
}

const SettingsErrorFallback: React.FC<{ onReset: () => void }> = ({ onReset }) => {
    const { t } = useI18n();
    return (
        <div className="p-4 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/70 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
                <i className="ph ph-warning-circle text-base shrink-0"></i>
                <span>{t('pluginErrors.settingsRenderFailed')}</span>
            </span>
            <button
                type="button"
                onClick={onReset}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 text-slate-700 dark:text-slate-200 font-medium cursor-pointer shrink-0"
            >
                {t('common.retry')}
            </button>
        </div>
    );
};

export class PluginSettingsErrorBoundary extends React.Component<
    SettingsBoundaryProps,
    BoundaryState
> {
    state: BoundaryState = {
        hasError: false,
        errorMessage: '',
    };

    static getDerivedStateFromError(error: Error): BoundaryState {
        return {
            hasError: true,
            errorMessage: error?.message || '',
        };
    }

    componentDidCatch(error: Error): void {
        console.error(`[plugins] Einstellungs-Fehler (${this.props.scopeKey}):`, error);
    }

    componentDidUpdate(previousProps: SettingsBoundaryProps): void {
        if (this.state.hasError && previousProps.scopeKey !== this.props.scopeKey) {
            this.setState({ hasError: false, errorMessage: '' });
        }
    }

    render(): React.ReactNode {
        if (this.state.hasError) {
            return (
                <SettingsErrorFallback
                    onReset={() => this.setState({ hasError: false, errorMessage: '' })}
                />
            );
        }
        return this.props.children;
    }
}
