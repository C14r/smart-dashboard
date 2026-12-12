import React from 'react';
import { useI18n } from '@/i18n';

export interface SecretStatusBadgeProps {
    isLoading?: boolean;
    isSecretSet: boolean;
    isEnvSet?: boolean;
    secretLabel?: string;
    envLabel?: string;
    unsetLabel?: string;
}

export const SecretStatusBadge: React.FC<SecretStatusBadgeProps> = ({
    isLoading = false,
    isSecretSet,
    isEnvSet = false,
    secretLabel,
    envLabel,
    unsetLabel,
}) => {
    const { t } = useI18n();
    const isConfigured = isSecretSet || isEnvSet;

    const text = isLoading
        ? '…'
        : isSecretSet
          ? secretLabel || t('common.secretBadge')
          : isEnvSet
            ? envLabel || t('common.envBadge')
            : unsetLabel || t('common.notSetBadge');

    return (
        <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${
                isConfigured
                    ? 'border-green-300 dark:border-green-900 bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300'
                    : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
            }`}
        >
            {text}
        </span>
    );
};

export interface SecretCredentialFieldProps {
    label: string;
    isLoadingStatus?: boolean;
    isSecretSet: boolean;
    isEnvSet?: boolean;
    secretStatusLabel?: string;
    envStatusLabel?: string;
    unsetStatusLabel?: string;
    editing: boolean;
    onToggleEdit: () => void;
    value: string;
    onChangeValue: (nextValue: string) => void;
    onSave: () => void;
    onRemove?: () => void;
    saving?: boolean;
    changeLabel: string;
    setLabel: string;
    saveLabel: string;
    removeLabel?: string;
    inputPlaceholder: string;
    hint?: React.ReactNode;
    extraActions?: React.ReactNode;
    withBorderTop?: boolean;
}

export const SecretCredentialField: React.FC<SecretCredentialFieldProps> = ({
    label,
    isLoadingStatus = false,
    isSecretSet,
    isEnvSet = false,
    secretStatusLabel,
    envStatusLabel,
    unsetStatusLabel,
    editing,
    onToggleEdit,
    value,
    onChangeValue,
    onSave,
    onRemove,
    saving = false,
    changeLabel,
    setLabel,
    saveLabel,
    removeLabel,
    inputPlaceholder,
    hint,
    extraActions,
    withBorderTop = false,
}) => {
    const { t } = useI18n();

    return (
        <div
            className={`space-y-2 ${
                withBorderTop ? 'pt-2 border-t border-neutral-100 dark:border-neutral-800' : ''
            }`.trim()}
        >
            <div className="flex items-center gap-2">
                <label className="block text-xs font-medium text-slate-500">{label}</label>
                <SecretStatusBadge
                    isLoading={isLoadingStatus}
                    isSecretSet={isSecretSet}
                    isEnvSet={isEnvSet}
                    secretLabel={secretStatusLabel}
                    envLabel={envStatusLabel}
                    unsetLabel={unsetStatusLabel}
                />
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    disabled={saving}
                    onClick={onToggleEdit}
                    className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                >
                    <i className="ph ph-key text-sm"></i>
                    <span>
                        {editing ? t('common.cancel') : isSecretSet ? changeLabel : setLabel}
                    </span>
                </button>

                {isSecretSet && onRemove && removeLabel && (
                    <button
                        type="button"
                        disabled={saving}
                        onClick={onRemove}
                        className="px-3 py-2 rounded-md border border-red-300 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer transition-colors whitespace-nowrap"
                    >
                        {removeLabel}
                    </button>
                )}

                {extraActions}
            </div>

            {editing && (
                <div className="flex flex-wrap items-center gap-2 max-w-md pt-1">
                    <input
                        type="password"
                        autoComplete="new-password"
                        value={value}
                        onChange={(event) => onChangeValue(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' && value.trim() && !saving) {
                                event.preventDefault();
                                onSave();
                            }
                        }}
                        placeholder={inputPlaceholder}
                        aria-label={inputPlaceholder}
                        className="flex-1 min-w-[200px] px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                    />
                    <button
                        type="button"
                        disabled={saving || !value.trim()}
                        onClick={onSave}
                        className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors"
                    >
                        {saveLabel}
                    </button>
                </div>
            )}

            {hint && <div className="text-[11px] text-slate-400">{hint}</div>}
        </div>
    );
};
