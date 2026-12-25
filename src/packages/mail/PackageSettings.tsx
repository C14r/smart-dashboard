import React, { useState } from 'react';
import { ColorFamilyPicker } from '@/components/ColorFamilyPicker';
import {
    IntervalSelector,
    PackageSettingsHeader,
    PackageStatusBanner,
    SecretStatusBadge,
    SettingsFieldGroup,
} from '@/components/settings';
import { usePackageConfigStatus } from '@/hooks/usePackageConfigStatus';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import {
    fetchMailConfigStatus,
    testMailConnection,
    type MailConfigStatusPayload,
} from '@/packages/mail/api';
import {
    MAIL_PROVIDER_PRESETS,
    detectMailProviderByEmail,
    detectMailProviderByHost,
    getMailProviderPreset,
    isDefaultMailProviderName,
    type MailProviderId,
} from '@/packages/mail/providers';
import { deleteSecretValue, saveSecretValue } from '@/services/secretsClient';
import { getMockModeState } from '@/services/widgetClient';
import type {
    MailAccountConfig,
    MailAccountSecurity,
    PackageSettingsProps,
} from '@/types/dashboard';

const POLL_SECONDS_OPTIONS = [30, 60, 180, 300] as const;

const MAIL_QUICK_COLOR_FAMILIES = [
    'blue',
    'emerald',
    'indigo',
    'violet',
    'orange',
    'rose',
    'cyan',
    'amber',
    'slate',
] as const;

interface AccountDraftState {
    editingId: string | null;
    providerId: MailProviderId;
    name: string;
    color: string;
    enabled: boolean;
    host: string;
    port: string;
    security: MailAccountSecurity;
    username: string;
    password: string;
    allowSelfSigned: boolean;
    discoveredFolders: string[];
}

function createEmptyAccountDraft(): AccountDraftState {
    return {
        editingId: null,
        providerId: 'custom',
        name: '',
        color: 'blue',
        enabled: true,
        host: '',
        port: '993',
        security: 'tls',
        username: '',
        password: '',
        allowSelfSigned: false,
        discoveredFolders: [],
    };
}

function createMailAccountId(): string {
    const randomPart = Math.random().toString(36).slice(2, 7);
    return `mail-${Date.now().toString(36)}-${randomPart}`;
}

export const MailPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const {
        status: serverStatus,
        statusMap,
        loadingSecrets,
    } = usePackageConfigStatus<MailConfigStatusPayload>({
        fetcher: (signal) => fetchMailConfigStatus(signal),
        dependencies: [settings.mail?.accounts],
    });

    const [editorOpen, setEditorOpen] = useState(false);
    const [draft, setDraft] = useState<AccountDraftState>(() => createEmptyAccountDraft());
    const [savingAccount, setSavingAccount] = useState(false);
    const [testingConnection, setTestingConnection] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

    const accounts = settings.mail?.accounts || [];
    const pollSec = settings.mail?.pollSec ?? 60;

    const envLockedMock = getMockModeState(settings.mockMode).envLockedMock;
    const isLiveActive =
        !envLockedMock && (serverStatus ? serverStatus.configured && !serverStatus.demo : false);

    const openNewAccountEditor = () => {
        setDraft(createEmptyAccountDraft());
        setStatusMessage(null);
        setEditorOpen(true);
    };

    const openEditAccountEditor = (account: MailAccountConfig) => {
        const matchedProvider = detectMailProviderByHost(
            account.host,
            account.port,
            account.security,
        );
        setDraft({
            editingId: account.id,
            providerId: matchedProvider,
            name: account.name,
            color: account.color || 'blue',
            enabled: account.enabled,
            host: account.host,
            port: String(account.port || 993),
            security: account.security || 'tls',
            username: account.username,
            password: '',
            allowSelfSigned: Boolean(account.allowSelfSigned),
            discoveredFolders: account.discoveredFolders || [],
        });
        setStatusMessage(null);
        setEditorOpen(true);
    };

    const handleSelectProvider = (providerId: MailProviderId) => {
        if (providerId === 'custom') {
            setDraft((previous) => ({
                ...previous,
                providerId: 'custom',
            }));
            return;
        }
        const preset = getMailProviderPreset(providerId);
        if (!preset) {
            return;
        }
        setDraft((previous) => ({
            ...previous,
            providerId: preset.id,
            host: preset.host,
            port: String(preset.port),
            security: preset.security,
            name: isDefaultMailProviderName(previous.name)
                ? preset.defaultAccountName
                : previous.name,
        }));
    };

    const handleUsernameChange = (nextUsername: string) => {
        setDraft((previous) => {
            const detected =
                previous.providerId === 'custom' && !previous.host.trim()
                    ? detectMailProviderByEmail(nextUsername)
                    : null;
            if (!detected) {
                return {
                    ...previous,
                    username: nextUsername,
                };
            }
            return {
                ...previous,
                username: nextUsername,
                providerId: detected.id,
                host: detected.host,
                port: String(detected.port),
                security: detected.security,
                name: isDefaultMailProviderName(previous.name)
                    ? detected.defaultAccountName
                    : previous.name,
            };
        });
    };

    const handleSecurityChange = (nextSecurity: MailAccountSecurity) => {
        setDraft((previous) => {
            let nextPort = previous.port;
            if (nextSecurity === 'tls' && previous.port === '143') {
                nextPort = '993';
            } else if (nextSecurity === 'starttls' && previous.port === '993') {
                nextPort = '143';
            }
            return {
                ...previous,
                security: nextSecurity,
                port: nextPort,
                providerId: detectMailProviderByHost(previous.host, nextPort, nextSecurity),
            };
        });
    };

    const handleTestConnection = async () => {
        if (testingConnection) {
            return;
        }
        const cleanHost = draft.host.trim();
        const cleanUsername = draft.username.trim();
        const parsedPort = Number.parseInt(draft.port, 10);
        const port = Number.isFinite(parsedPort) ? Math.max(1, Math.min(65535, parsedPort)) : 993;

        if (!cleanHost || !cleanUsername) {
            setStatusMessage({
                tone: 'error',
                text: t('packages.mail.missingHostOrUser'),
            });
            return;
        }

        setTestingConnection(true);
        setStatusMessage(null);
        try {
            const result = await testMailConnection({
                accountId: draft.editingId || undefined,
                host: cleanHost,
                port,
                security: draft.security,
                username: cleanUsername,
                password: draft.password.length > 0 ? draft.password : undefined,
                allowSelfSigned: draft.allowSelfSigned,
            });
            setDraft((previous) => ({
                ...previous,
                discoveredFolders: result.folders || [],
            }));
            setStatusMessage({
                tone: 'success',
                text: t('packages.mail.testSuccess', {
                    count: result.folders.length,
                    unread: result.unreadCount,
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.testFailed', { name: 'IMAP' }),
            });
        } finally {
            setTestingConnection(false);
        }
    };

    const handleSaveAccount = async () => {
        if (savingAccount) {
            return;
        }
        const cleanHost = draft.host.trim();
        const cleanUsername = draft.username.trim();
        const cleanName = draft.name.trim() || cleanHost;
        const parsedPort = Number.parseInt(draft.port, 10);
        const port = Number.isFinite(parsedPort) ? Math.max(1, Math.min(65535, parsedPort)) : 993;

        if (!cleanHost || !cleanUsername) {
            setStatusMessage({
                tone: 'error',
                text: t('packages.mail.missingHostOrUser'),
            });
            return;
        }

        const accountId = draft.editingId || createMailAccountId();
        const secretKey = `mail.account.${accountId}.password`;
        const alreadyHasSecret = statusMap.get(secretKey) === true;

        if (!draft.password.trim() && !alreadyHasSecret) {
            setStatusMessage({
                tone: 'error',
                text: t('packages.mail.passwordRequired'),
            });
            return;
        }

        setSavingAccount(true);
        setStatusMessage(null);

        try {
            if (draft.password.trim()) {
                await saveSecretValue(secretKey, draft.password.trim());
            }

            const nextAccount: MailAccountConfig = {
                id: accountId,
                name: cleanName,
                color: draft.color || 'blue',
                enabled: draft.enabled,
                host: cleanHost,
                port,
                security: draft.security,
                username: cleanUsername,
                allowSelfSigned: draft.allowSelfSigned,
                passwordPlaceholder: `{{secret:${secretKey}}}`,
                ...(draft.discoveredFolders.length > 0
                    ? { discoveredFolders: draft.discoveredFolders }
                    : {}),
            };

            onUpdateSettings((previous) => {
                const previousAccounts = previous.mail?.accounts || [];
                const exists = previousAccounts.some((item) => item.id === accountId);
                const updatedAccounts = exists
                    ? previousAccounts.map((item) => (item.id === accountId ? nextAccount : item))
                    : [...previousAccounts, nextAccount];

                return {
                    ...previous,
                    mail: {
                        pollSec: previous.mail?.pollSec ?? 60,
                        accounts: updatedAccounts,
                    },
                };
            });

            refreshAllWidgetQueries({ resetState: true });
            setEditorOpen(false);
            setDraft(createEmptyAccountDraft());
            setStatusMessage({
                tone: 'success',
                text: t('packages.common.itemSaved', {
                    kind: t('common.account'),
                    name: cleanName,
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.itemSaveFailed', { name: t('common.account') }),
            });
        } finally {
            setSavingAccount(false);
        }
    };

    const handleToggleAccountEnabled = (accountId: string) => {
        onUpdateSettings((previous) => ({
            ...previous,
            mail: {
                pollSec: previous.mail?.pollSec ?? 60,
                accounts: (previous.mail?.accounts || []).map((account) =>
                    account.id === accountId ? { ...account, enabled: !account.enabled } : account,
                ),
            },
        }));
        refreshAllWidgetQueries({ resetState: true });
    };

    const handleDeleteAccount = async (account: MailAccountConfig) => {
        const secretKey = `mail.account.${account.id}.password`;
        try {
            await deleteSecretValue(secretKey);
        } catch {
            // Remove account config even if secret was not yet written.
        }
        onUpdateSettings((previous) => ({
            ...previous,
            mail: {
                pollSec: previous.mail?.pollSec ?? 60,
                accounts: (previous.mail?.accounts || []).filter(
                    (entry) => entry.id !== account.id,
                ),
            },
        }));
        if (draft.editingId === account.id) {
            setEditorOpen(false);
            setDraft(createEmptyAccountDraft());
        }
        refreshAllWidgetQueries({ resetState: true });
    };

    const editingSecretSet = draft.editingId
        ? statusMap.get(`mail.account.${draft.editingId}.password`) === true
        : false;
    const envAccounts = (serverStatus?.accounts || []).filter(
        (account) => account.origin === 'env' && account.id !== 'env-default',
    );
    const hasEnvironmentAccount = Boolean(
        serverStatus?.accounts.some((account) => account.id === 'env-default'),
    );
    const activeProviderPreset = getMailProviderPreset(draft.providerId);

    return (
        <div className="space-y-6">
            <PackageSettingsHeader
                title={t('packages.mail.name')}
                slug="mail"
                widgetTypes={widgetTypes}
                badge={{
                    label: isLiveActive
                        ? t('packages.mail.liveStatusBadge')
                        : t('packages.mail.demoStatusBadge'),
                    tone: isLiveActive ? 'success' : 'neutral',
                }}
            />

            {statusMessage && (
                <PackageStatusBanner tone={statusMessage.tone} message={statusMessage.text} />
            )}

            <SettingsFieldGroup
                title={t('packages.mail.accountsTitle')}
                description={t('packages.mail.accountsSubtitle')}
                headerAction={
                    <button
                        type="button"
                        onClick={openNewAccountEditor}
                        className="px-3 py-1.5 rounded-md bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                        <i className="ph ph-plus text-sm"></i>
                        <span>{t('packages.mail.addAccount')}</span>
                    </button>
                }
            >
                {accounts.length === 0 && envAccounts.length === 0 && !editorOpen && (
                    <div className="px-4 py-4 rounded-md border border-dashed border-neutral-300 dark:border-neutral-700 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                        <p>{t('packages.mail.noAccountsConfigured')}</p>
                        {hasEnvironmentAccount && (
                            <p className="text-blue-600 dark:text-blue-400">
                                {t('packages.mail.envFallbackActive')}
                            </p>
                        )}
                    </div>
                )}

                {(accounts.length > 0 || envAccounts.length > 0) && (
                    <div className="space-y-2">
                        {accounts.map((account) => {
                            const hasPassword =
                                statusMap.get(`mail.account.${account.id}.password`) === true;
                            const accountColor = account.color || 'blue';
                            return (
                                <div
                                    key={account.id}
                                    className="px-3.5 py-3 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-slate-900/60 flex items-center justify-between gap-3"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span
                                            className={`w-2.5 h-2.5 rounded-full bg-${accountColor}-500 shrink-0`}
                                        />
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-semibold truncate">
                                                    {account.name}
                                                </span>
                                                <SecretStatusBadge
                                                    isLoading={loadingSecrets}
                                                    isSecretSet={hasPassword}
                                                    secretLabel={t('packages.mail.passwordSet')}
                                                    unsetLabel={t('packages.mail.passwordMissing')}
                                                />
                                            </div>
                                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                                {account.username} · {account.host}:{account.port} (
                                                {account.security.toUpperCase()})
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => handleToggleAccountEnabled(account.id)}
                                            className="px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                                        >
                                            {account.enabled
                                                ? t('common.active')
                                                : t('common.paused')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openEditAccountEditor(account)}
                                            aria-label={t('packages.common.editItemAria', {
                                                kind: t('common.account'),
                                                name: account.name,
                                            })}
                                            className="w-8 h-8 rounded-md border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                                        >
                                            <i className="ph ph-pencil-simple text-sm"></i>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void handleDeleteAccount(account)}
                                            aria-label={t('packages.common.deleteItemAria', {
                                                kind: t('common.account'),
                                                name: account.name,
                                            })}
                                            className="w-8 h-8 rounded-md border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                        >
                                            <i className="ph ph-trash text-sm"></i>
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                        {envAccounts.map((account) => {
                            const accountColor = account.color || 'blue';
                            return (
                                <div
                                    key={account.id}
                                    className="px-3.5 py-3 rounded-md border border-neutral-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-slate-900/30 flex items-center justify-between gap-3"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span
                                            className={`w-2.5 h-2.5 rounded-full bg-${accountColor}-500 shrink-0`}
                                        />
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-semibold truncate">
                                                    {account.name}
                                                </span>
                                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 shrink-0">
                                                    {t('common.envBadge')}
                                                </span>
                                                <SecretStatusBadge
                                                    isLoading={false}
                                                    isSecretSet={account.hasPassword}
                                                    secretLabel={t('packages.mail.passwordSet')}
                                                    unsetLabel={t('packages.mail.passwordMissing')}
                                                />
                                            </div>
                                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                                {account.username} · {account.host}:{account.port} (
                                                {account.security.toUpperCase()})
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-slate-600 dark:text-slate-300">
                                            {account.enabled
                                                ? t('common.active')
                                                : t('common.paused')}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {editorOpen && (
                    <div className="p-4 rounded-md border border-neutral-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h5 className="text-sm font-semibold">
                                {draft.editingId
                                    ? t('packages.mail.editAccountTitle')
                                    : t('packages.mail.newAccountTitle')}
                            </h5>
                            <button
                                type="button"
                                onClick={() => {
                                    setEditorOpen(false);
                                    setDraft(createEmptyAccountDraft());
                                }}
                                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                            >
                                {t('common.cancel')}
                            </button>
                        </div>

                        <div className="space-y-2">
                            <label className="block text-xs font-medium text-slate-500">
                                {t('packages.mail.providerLabel')}
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {MAIL_PROVIDER_PRESETS.map((preset) => {
                                    const isSelected = draft.providerId === preset.id;
                                    return (
                                        <button
                                            key={preset.id}
                                            type="button"
                                            onClick={() => handleSelectProvider(preset.id)}
                                            aria-pressed={isSelected}
                                            className={`px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                                                isSelected
                                                    ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                            }`}
                                        >
                                            {preset.label}
                                        </button>
                                    );
                                })}
                                <button
                                    type="button"
                                    onClick={() => handleSelectProvider('custom')}
                                    aria-pressed={draft.providerId === 'custom'}
                                    className={`px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                                        draft.providerId === 'custom'
                                            ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                    }`}
                                >
                                    {t('packages.mail.providerCustom')}
                                </button>
                            </div>
                            {activeProviderPreset?.hintKey && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 pt-0.5">
                                    <i
                                        className="ph ph-info text-xs mt-0.5 shrink-0 text-blue-500"
                                        aria-hidden="true"
                                    ></i>
                                    <span>{t(activeProviderPreset.hintKey)}</span>
                                </p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">
                                    {t('packages.mail.accountNameLabel')}
                                </label>
                                <input
                                    type="text"
                                    value={draft.name}
                                    onChange={(event) =>
                                        setDraft((previous) => ({
                                            ...previous,
                                            name: event.target.value,
                                        }))
                                    }
                                    placeholder={t('packages.mail.accountNamePlaceholder')}
                                    className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">
                                    {t('packages.mail.accountColorLabel')}
                                </label>
                                <ColorFamilyPicker
                                    value={draft.color}
                                    onChange={(family) =>
                                        setDraft((previous) => ({
                                            ...previous,
                                            color: family,
                                        }))
                                    }
                                    quickFamilies={MAIL_QUICK_COLOR_FAMILIES}
                                    fallbackFamily="blue"
                                    compact
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">
                                    {t('packages.mail.imapServer')}
                                </label>
                                <input
                                    type="text"
                                    value={draft.host}
                                    onChange={(event) => {
                                        const nextHost = event.target.value;
                                        setDraft((previous) => ({
                                            ...previous,
                                            host: nextHost,
                                            providerId: detectMailProviderByHost(
                                                nextHost,
                                                previous.port,
                                                previous.security,
                                            ),
                                        }));
                                    }}
                                    placeholder="imap.example.org"
                                    className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">
                                        {t('packages.mail.imapPortLabel')}
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={65535}
                                        value={draft.port}
                                        onChange={(event) => {
                                            const nextPort = event.target.value;
                                            setDraft((previous) => ({
                                                ...previous,
                                                port: nextPort,
                                                providerId: detectMailProviderByHost(
                                                    previous.host,
                                                    nextPort,
                                                    previous.security,
                                                ),
                                            }));
                                        }}
                                        className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm tabular-nums focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">
                                        {t('packages.mail.securityLabel')}
                                    </label>
                                    <select
                                        value={draft.security}
                                        onChange={(event) =>
                                            handleSecurityChange(
                                                event.target.value as MailAccountSecurity,
                                            )
                                        }
                                        className="w-full px-2.5 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                    >
                                        <option value="tls">TLS / SSL</option>
                                        <option value="starttls">STARTTLS</option>
                                        <option value="auto">Auto</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">
                                    {t('packages.mail.usernameLabel')}
                                </label>
                                <input
                                    type="text"
                                    value={draft.username}
                                    onChange={(event) => handleUsernameChange(event.target.value)}
                                    placeholder={
                                        activeProviderPreset?.usernamePlaceholder ||
                                        'name@example.org'
                                    }
                                    className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">
                                    {t('common.appPassword')}
                                </label>
                                <input
                                    type="password"
                                    autoComplete="new-password"
                                    value={draft.password}
                                    onChange={(event) =>
                                        setDraft((previous) => ({
                                            ...previous,
                                            password: event.target.value,
                                        }))
                                    }
                                    placeholder={
                                        editingSecretSet
                                            ? t('common.secretKeepPlaceholder')
                                            : t('common.passwordPlaceholder')
                                    }
                                    className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs">
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={draft.enabled}
                                    onChange={(event) =>
                                        setDraft((previous) => ({
                                            ...previous,
                                            enabled: event.target.checked,
                                        }))
                                    }
                                    className="rounded border-neutral-300 dark:border-neutral-700"
                                />
                                <span>{t('packages.mail.accountEnabledCheckbox')}</span>
                            </label>

                            <label className="inline-flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={draft.allowSelfSigned}
                                    onChange={(event) =>
                                        setDraft((previous) => ({
                                            ...previous,
                                            allowSelfSigned: event.target.checked,
                                        }))
                                    }
                                    className="rounded border-neutral-300 dark:border-neutral-700"
                                />
                                <span>{t('common.allowSelfSignedTls')}</span>
                            </label>
                        </div>

                        {draft.discoveredFolders.length > 0 && (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-medium text-slate-700 dark:text-slate-200 mr-1.5">
                                    {t('packages.mail.discoveredFoldersLabel')}:
                                </span>
                                <span>{draft.discoveredFolders.slice(0, 10).join(', ')}</span>
                            </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                            <button
                                type="button"
                                disabled={testingConnection}
                                onClick={() => void handleTestConnection()}
                                className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                                <i
                                    className={`ph text-sm ${
                                        testingConnection
                                            ? 'ph-spinner animate-spin'
                                            : 'ph-plugs-connected'
                                    }`}
                                ></i>
                                <span>{t('common.testConnection')}</span>
                            </button>

                            <button
                                type="button"
                                disabled={savingAccount}
                                onClick={() => void handleSaveAccount()}
                                className="px-3.5 py-1.5 rounded-md bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                                <i
                                    className={`ph text-sm ${
                                        savingAccount ? 'ph-spinner animate-spin' : 'ph-floppy-disk'
                                    }`}
                                ></i>
                                <span>{t('packages.mail.saveAccount')}</span>
                            </button>
                        </div>
                    </div>
                )}
            </SettingsFieldGroup>

            <IntervalSelector
                label={t('packages.common.pollIntervalFor', { name: 'IMAP' })}
                description={t('packages.common.pollingCacheHint')}
                value={pollSec}
                options={POLL_SECONDS_OPTIONS.map((seconds) => ({
                    value: seconds,
                    label: `${seconds}s`,
                }))}
                onChange={(seconds) =>
                    onUpdateSettings((previous) => ({
                        ...previous,
                        mail: {
                            pollSec: seconds,
                            accounts: previous.mail?.accounts || [],
                        },
                    }))
                }
            />
        </div>
    );
};
