import React, { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { fetchMailConfigStatus } from '@/packages/mail/api';
import type { MailAccountConfig, MailFilterMode, WidgetSettingsProps } from '@/types/dashboard';

const MESSAGE_LIMIT_OPTIONS = [5, 10, 15, 25] as const;

export const MailImapSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const settingsAccounts = settings.mail?.accounts;
    const [envAccounts, setEnvAccounts] = useState<MailAccountConfig[]>([]);

    useEffect(() => {
        const controller = new AbortController();
        fetchMailConfigStatus(controller.signal)
            .then((status) => {
                if (controller.signal.aborted) {
                    return;
                }
                const knownIds = new Set((settingsAccounts || []).map((account) => account.id));
                const fromEnv = (status.accounts || [])
                    .filter(
                        (account) =>
                            account.origin === 'env' &&
                            account.id !== 'env-default' &&
                            !knownIds.has(account.id),
                    )
                    .map((account): MailAccountConfig => ({
                        id: account.id,
                        name: account.name,
                        color: account.color,
                        enabled: account.enabled,
                        host: account.host,
                        port: account.port,
                        security: account.security,
                        username: account.username,
                        allowSelfSigned: account.allowSelfSigned,
                        discoveredFolders: account.discoveredFolders,
                    }));
                setEnvAccounts(fromEnv);
            })
            .catch(() => undefined);

        return () => {
            controller.abort();
        };
    }, [settingsAccounts]);

    const accounts = [...(settingsAccounts || []), ...envAccounts];
    const selectedAccountId =
        typeof widget.config?.accountId === 'string' ? widget.config.accountId : '';
    const filterMode: MailFilterMode = widget.config?.filterMode === 'unread' ? 'unread' : 'all';
    const folder = widget.detailValue || 'INBOX';
    const articleLimit = widget.articleLimit ?? 10;

    const selectedAccount =
        accounts.find((account) => account.id === selectedAccountId) ||
        accounts.find((account) => account.enabled) ||
        accounts[0];

    const quickFolders =
        selectedAccount?.discoveredFolders && selectedAccount.discoveredFolders.length > 0
            ? selectedAccount.discoveredFolders.slice(0, 8)
            : ['INBOX', 'Sent', 'Archive'];

    return (
        <div className="space-y-4">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                    {t('packages.mail.tileAccountLabel')}
                </label>
                {accounts.length > 0 ? (
                    <select
                        value={selectedAccountId}
                        onChange={(event) =>
                            onUpdateWidget({
                                config: {
                                    ...(widget.config || {}),
                                    accountId: event.target.value || undefined,
                                },
                            })
                        }
                        className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                    >
                        <option value="">{t('packages.mail.defaultAccountOption')}</option>
                        {accounts.map((account) => (
                            <option key={account.id} value={account.id}>
                                {account.name} ({account.username || account.host})
                                {!account.enabled ? ` — ${t('common.paused').toLowerCase()}` : ''}
                            </option>
                        ))}
                    </select>
                ) : (
                    <div className="px-3 py-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400">
                        {t('packages.mail.noAccountsHint')}
                    </div>
                )}
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                    {t('packages.mail.folderLabel')}
                </label>
                <input
                    type="text"
                    value={folder}
                    onChange={(event) => onUpdateWidget({ detailValue: event.target.value })}
                    placeholder="INBOX"
                    className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                />
                {quickFolders.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                        {quickFolders.map((folderName) => {
                            const isSelected = folder === folderName;
                            return (
                                <button
                                    key={folderName}
                                    type="button"
                                    onClick={() => onUpdateWidget({ detailValue: folderName })}
                                    className={`px-2 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                                        isSelected
                                            ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 border-neutral-950 dark:border-white font-medium'
                                            : 'border-neutral-200 dark:border-neutral-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                                >
                                    {folderName}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                    {t('common.defaultFilter')}
                </label>
                <div className="inline-flex rounded-md border border-neutral-200 dark:border-neutral-700 p-0.5 bg-slate-50 dark:bg-slate-800/60">
                    {(['all', 'unread'] as const).map((mode) => {
                        const isActive = filterMode === mode;
                        return (
                            <button
                                key={mode}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        config: {
                                            ...(widget.config || {}),
                                            filterMode: mode,
                                        },
                                    })
                                }
                                className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                                    isActive
                                        ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 shadow-xs'
                                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                {mode === 'all' ? t('common.all') : t('packages.mail.filterUnread')}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                    {t('packages.mail.messageLimitLabel')}
                </label>
                <div className="flex items-center gap-1.5">
                    {MESSAGE_LIMIT_OPTIONS.map((limitValue) => {
                        const isActive = articleLimit === limitValue;
                        return (
                            <button
                                key={limitValue}
                                type="button"
                                onClick={() => onUpdateWidget({ articleLimit: limitValue })}
                                className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium border transition-colors cursor-pointer ${
                                    isActive
                                        ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 border-neutral-950 dark:border-white'
                                        : 'border-neutral-200 dark:border-neutral-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                            >
                                {limitValue}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
