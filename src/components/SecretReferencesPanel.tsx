import React, { useMemo, useState } from 'react';
import { useI18n } from '@/i18n';
import {
    deleteSecretValue,
    doesTargetHostMatchAllowedHosts,
    extractSecretPlaceholders,
    extractTargetHostname,
    isPackageSecretKey,
    parseAllowedHostsInput,
    saveSecretValue,
    updateSecretAllowedHosts,
    useSecretStatuses,
} from '@/services/secretsClient';

interface SecretReferencesPanelProps {
    headersText: string;
    bodyOrPayloadText: string;
    bodyFieldKind: 'body' | 'payload';
    targetUrl?: string;
    onInsertHeaderLine: (headerLine: string) => void;
    onInsertBodyPlaceholder: (placeholder: string) => void;
}

const SECRET_KEY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;
const SENSITIVE_HEADER_PATTERN = /(token|secret|key|authorization|auth|password)/i;
const PLACEHOLDER_VALUE_PATTERN =
    /^(your[_-]?token|your[_-]?api[_-]?key|changeme|placeholder|example|\.\.\.|<[^>]+>)$/i;

function detectPlaintextSensitiveHeaders(headersText: string): boolean {
    if (!headersText.trim()) {
        return false;
    }
    const lines = headersText.split(/\r?\n/);
    for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) {
            continue;
        }
        const colonIndex = rawLine.indexOf(':');
        if (colonIndex <= 0) {
            continue;
        }
        const headerName = rawLine.slice(0, colonIndex).trim();
        const headerValue = rawLine.slice(colonIndex + 1).trim();
        if (!headerName || !headerValue) {
            continue;
        }
        if (!SENSITIVE_HEADER_PATTERN.test(headerName)) {
            continue;
        }
        if (extractSecretPlaceholders(headerValue).length > 0) {
            continue;
        }
        const bearerMatch = /^Bearer\s+(.+)$/i.exec(headerValue);
        const tokenValue = bearerMatch ? bearerMatch[1].trim() : headerValue;
        if (tokenValue && !PLACEHOLDER_VALUE_PATTERN.test(tokenValue)) {
            return true;
        }
    }
    return false;
}

export const SecretReferencesPanel: React.FC<SecretReferencesPanelProps> = ({
    headersText,
    bodyOrPayloadText,
    bodyFieldKind,
    targetUrl,
    onInsertHeaderLine,
    onInsertBodyPlaceholder,
}) => {
    const { t } = useI18n();
    const { statuses, statusMap, loading } = useSecretStatuses();
    const [editingKey, setEditingKey] = useState<string | null>(null);
    const [editingValue, setEditingValue] = useState<string>('');
    const [editingHostsInput, setEditingHostsInput] = useState<string>('');
    const [newKeyInput, setNewKeyInput] = useState<string>('');
    const [newValueInput, setNewValueInput] = useState<string>('');
    const [newHostsInput, setNewHostsInput] = useState<string>('');
    const [isAddingNew, setIsAddingNew] = useState<boolean>(false);
    const [busyKey, setBusyKey] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{
        tone: 'success' | 'error';
        message: string;
    } | null>(null);

    const currentTargetHost = useMemo(() => extractTargetHostname(targetUrl), [targetUrl]);

    const hostsByKey = useMemo(() => {
        const map = new Map<string, string[]>();
        for (const entry of statuses) {
            map.set(entry.key, entry.allowedHosts || []);
        }
        return map;
    }, [statuses]);

    const allReferencedKeys = useMemo(() => {
        const keys = new Set<string>();
        for (const key of extractSecretPlaceholders(headersText)) {
            keys.add(key);
        }
        for (const key of extractSecretPlaceholders(bodyOrPayloadText)) {
            keys.add(key);
        }
        return Array.from(keys);
    }, [headersText, bodyOrPayloadText]);

    const referencedPackageKeys = useMemo(
        () => allReferencedKeys.filter((key) => isPackageSecretKey(key)),
        [allReferencedKeys],
    );

    const referencedCustomKeys = useMemo(
        () => allReferencedKeys.filter((key) => !isPackageSecretKey(key)),
        [allReferencedKeys],
    );

    const availableKeys = useMemo(() => {
        const keys = new Set<string>(referencedCustomKeys);
        for (const entry of statuses) {
            if (!isPackageSecretKey(entry.key)) {
                keys.add(entry.key);
            }
        }
        return Array.from(keys).sort((left, right) => left.localeCompare(right, 'en'));
    }, [referencedCustomKeys, statuses]);

    const hasPlaintextHeaderWarning = useMemo(
        () => detectPlaintextSensitiveHeaders(headersText),
        [headersText],
    );

    const handleSaveExisting = async (secretKey: string) => {
        if (busyKey) {
            return;
        }
        const isSet = statusMap.get(secretKey) === true;
        const parsedHosts = parseAllowedHostsInput(editingHostsInput);

        if (!isSet && !editingValue.trim()) {
            setFeedback({
                tone: 'error',
                message: t('packages.core.secretsEmptyValue'),
            });
            return;
        }
        if (parsedHosts.length === 0) {
            setFeedback({
                tone: 'error',
                message: t('packages.core.secretsHostRequiredError'),
            });
            return;
        }

        setBusyKey(secretKey);
        setFeedback(null);
        try {
            if (editingValue.trim()) {
                await saveSecretValue(secretKey, editingValue, parsedHosts);
            } else {
                await updateSecretAllowedHosts(secretKey, parsedHosts);
            }
            setEditingKey(null);
            setEditingValue('');
            setEditingHostsInput('');
            setFeedback({
                tone: 'success',
                message: t('packages.core.secretsSaved', { key: secretKey }),
            });
        } catch (error: unknown) {
            setFeedback({
                tone: 'error',
                message:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.itemSaveFailed', { name: 'Secret' }),
            });
        } finally {
            setBusyKey(null);
        }
    };

    const handleBindCurrentHost = async (secretKey: string) => {
        if (!currentTargetHost || busyKey) {
            return;
        }
        const existingHosts = hostsByKey.get(secretKey) || [];
        const nextHosts = Array.from(new Set([...existingHosts, currentTargetHost]));

        setBusyKey(secretKey);
        setFeedback(null);
        try {
            await updateSecretAllowedHosts(secretKey, nextHosts);
            setFeedback({
                tone: 'success',
                message: t('packages.core.secretsHostBoundFeedback', {
                    key: secretKey,
                    host: currentTargetHost,
                }),
            });
        } catch (error: unknown) {
            setFeedback({
                tone: 'error',
                message:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.itemSaveFailed', { name: 'Secret' }),
            });
        } finally {
            setBusyKey(null);
        }
    };

    const handleDelete = async (secretKey: string) => {
        if (busyKey) {
            return;
        }
        setBusyKey(secretKey);
        setFeedback(null);
        try {
            await deleteSecretValue(secretKey);
            if (editingKey === secretKey) {
                setEditingKey(null);
                setEditingValue('');
                setEditingHostsInput('');
            }
            setFeedback({
                tone: 'success',
                message: t('packages.core.secretsDeleted', { key: secretKey }),
            });
        } catch (error: unknown) {
            setFeedback({
                tone: 'error',
                message:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.secretRemoveFailed', { name: 'Secret' }),
            });
        } finally {
            setBusyKey(null);
        }
    };

    const handleCreateSecret = async () => {
        const cleanKey = newKeyInput.trim();
        if (!SECRET_KEY_PATTERN.test(cleanKey)) {
            setFeedback({
                tone: 'error',
                message: t('packages.core.secretsInvalidKey'),
            });
            return;
        }
        if (isPackageSecretKey(cleanKey)) {
            setFeedback({
                tone: 'error',
                message: t('packages.core.secretsReservedPrefixError'),
            });
            return;
        }
        if (!newValueInput.trim() || busyKey) {
            setFeedback({
                tone: 'error',
                message: t('packages.core.secretsEmptyValue'),
            });
            return;
        }
        const parsedHosts = parseAllowedHostsInput(newHostsInput);
        if (parsedHosts.length === 0) {
            setFeedback({
                tone: 'error',
                message: t('packages.core.secretsHostRequiredError'),
            });
            return;
        }

        setBusyKey(cleanKey);
        setFeedback(null);
        try {
            await saveSecretValue(cleanKey, newValueInput, parsedHosts);
            setNewKeyInput('');
            setNewValueInput('');
            setNewHostsInput('');
            setIsAddingNew(false);
            setFeedback({
                tone: 'success',
                message: t('packages.core.secretsSaved', { key: cleanKey }),
            });
        } catch (error: unknown) {
            setFeedback({
                tone: 'error',
                message:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.itemSaveFailed', { name: 'Secret' }),
            });
        } finally {
            setBusyKey(null);
        }
    };

    return (
        <div className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/40 p-3 space-y-2.5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200">
                    <i className="ph ph-key text-sm text-neutral-500"></i>
                    <span>{t('packages.core.secretsTitle')}</span>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setIsAddingNew((previous) => {
                            const next = !previous;
                            if (next && !newHostsInput.trim() && currentTargetHost) {
                                setNewHostsInput(currentTargetHost);
                            }
                            return next;
                        });
                        setFeedback(null);
                    }}
                    className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer transition-colors flex items-center gap-1"
                >
                    <i className={`ph ${isAddingNew ? 'ph-x' : 'ph-plus'} text-xs`}></i>
                    <span>
                        {isAddingNew ? t('common.cancel') : t('packages.core.secretsAddBtn')}
                    </span>
                </button>
            </div>

            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('packages.core.secretsHint')}
            </p>

            {referencedPackageKeys.length > 0 && (
                <div className="rounded-md border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 px-2.5 py-1.5 text-[11px] text-red-800 dark:text-red-300 flex items-start gap-1.5">
                    <i className="ph ph-shield-warning text-sm shrink-0 mt-0.5"></i>
                    <span>
                        {t('packages.core.secretsPackageBlockedWarning', {
                            keys: referencedPackageKeys.join(', '),
                        })}
                    </span>
                </div>
            )}

            {hasPlaintextHeaderWarning && (
                <div className="rounded-md border border-yellow-300 dark:border-yellow-900/70 bg-yellow-50 dark:bg-yellow-950/30 px-2.5 py-1.5 text-[11px] text-yellow-800 dark:text-yellow-300 flex items-start gap-1.5">
                    <i className="ph ph-warning text-sm shrink-0 mt-0.5"></i>
                    <span>{t('packages.core.secretsPlaintextWarning')}</span>
                </div>
            )}

            {isAddingNew && (
                <div className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-2.5 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                            type="text"
                            value={newKeyInput}
                            onChange={(event) => setNewKeyInput(event.target.value)}
                            placeholder={t('packages.core.secretsKeyPlaceholder')}
                            aria-label={t('packages.core.secretsKeyPlaceholder')}
                            className="px-2.5 py-1.5 rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-xs font-mono focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                        <input
                            type="password"
                            autoComplete="new-password"
                            value={newValueInput}
                            onChange={(event) => setNewValueInput(event.target.value)}
                            placeholder={t('packages.core.secretsValuePlaceholder')}
                            aria-label={t('packages.core.secretsValuePlaceholder')}
                            className="px-2.5 py-1.5 rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                    <div className="space-y-1">
                        <input
                            type="text"
                            value={newHostsInput}
                            onChange={(event) => setNewHostsInput(event.target.value)}
                            placeholder={t('packages.core.secretsHostsPlaceholder')}
                            aria-label={t('packages.core.secretsHostsPlaceholder')}
                            className="w-full px-2.5 py-1.5 rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-xs font-mono focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                        <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                            {t('packages.core.secretsHostsHint')}
                        </div>
                    </div>
                    <div className="flex justify-end">
                        <button
                            type="button"
                            disabled={
                                busyKey !== null ||
                                !newKeyInput.trim() ||
                                !newValueInput.trim() ||
                                parseAllowedHostsInput(newHostsInput).length === 0
                            }
                            onClick={() => void handleCreateSecret()}
                            className="px-3 py-1 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                            {t('common.save')}
                        </button>
                    </div>
                </div>
            )}

            {availableKeys.length > 0 && (
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                    {availableKeys.map((secretKey) => {
                        const isSet = statusMap.get(secretKey) === true;
                        const allowedHosts = hostsByKey.get(secretKey) || [];
                        const isReferenced = referencedCustomKeys.includes(secretKey);
                        const isEditing = editingKey === secretKey;
                        const hasHostBinding = allowedHosts.length > 0;
                        const targetHostMatches =
                            !currentTargetHost ||
                            doesTargetHostMatchAllowedHosts(currentTargetHost, allowedHosts);

                        return (
                            <div key={secretKey} className="p-2.5 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                        <code className="text-[11px] font-mono text-neutral-800 dark:text-neutral-200 truncate">
                                            {`{{secret:${secretKey}}}`}
                                        </code>
                                        <span
                                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${
                                                isSet
                                                    ? 'border-green-300 dark:border-green-900 bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300'
                                                    : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                                            }`}
                                        >
                                            {loading
                                                ? '…'
                                                : isSet
                                                  ? t('packages.common.secretStatusStore')
                                                  : t('common.notSetBadge')}
                                        </span>
                                        {isSet && (
                                            <span
                                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono border ${
                                                    hasHostBinding && targetHostMatches
                                                        ? 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                                                        : 'border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                                                }`}
                                            >
                                                {hasHostBinding
                                                    ? t('packages.core.secretsHostBadgeList', {
                                                          hosts: allowedHosts.join(', '),
                                                      })
                                                    : t('packages.core.secretsUnboundBadge')}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {isSet &&
                                            currentTargetHost &&
                                            (!hasHostBinding || !targetHostMatches) && (
                                                <button
                                                    type="button"
                                                    disabled={busyKey === secretKey}
                                                    onClick={() =>
                                                        void handleBindCurrentHost(secretKey)
                                                    }
                                                    className="px-2 py-1 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-[11px] font-medium text-amber-800 dark:text-amber-300 cursor-pointer disabled:opacity-50"
                                                >
                                                    {t('packages.core.secretsBindCurrentHostBtn', {
                                                        host: currentTargetHost,
                                                    })}
                                                </button>
                                            )}

                                        {!isReferenced && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onInsertHeaderLine(
                                                            `Authorization: Bearer {{secret:${secretKey}}}`,
                                                        )
                                                    }
                                                    className="px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] text-neutral-700 dark:text-neutral-200 cursor-pointer"
                                                >
                                                    {t('packages.core.secretsInsertBearer')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onInsertBodyPlaceholder(
                                                            `{{secret:${secretKey}}}`,
                                                        )
                                                    }
                                                    className="px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] text-neutral-700 dark:text-neutral-200 cursor-pointer"
                                                >
                                                    {bodyFieldKind === 'body'
                                                        ? t('packages.core.secretsInsertBody')
                                                        : t('packages.core.secretsInsertPayload')}
                                                </button>
                                            </>
                                        )}

                                        <button
                                            type="button"
                                            disabled={busyKey === secretKey}
                                            onClick={() => {
                                                if (isEditing) {
                                                    setEditingKey(null);
                                                    setEditingValue('');
                                                    setEditingHostsInput('');
                                                } else {
                                                    setEditingKey(secretKey);
                                                    setEditingValue('');
                                                    setEditingHostsInput(
                                                        allowedHosts.length > 0
                                                            ? allowedHosts.join(', ')
                                                            : currentTargetHost || '',
                                                    );
                                                }
                                            }}
                                            className="px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer disabled:opacity-50"
                                        >
                                            {isEditing
                                                ? t('common.cancel')
                                                : isSet
                                                  ? t('common.change')
                                                  : t('packages.common.setSecret', {
                                                        name: 'Secret',
                                                    })}
                                        </button>

                                        {isSet && (
                                            <button
                                                type="button"
                                                disabled={busyKey === secretKey}
                                                onClick={() => void handleDelete(secretKey)}
                                                className="px-2 py-1 rounded-md border border-red-300 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 text-[11px] font-medium text-red-700 dark:text-red-300 cursor-pointer disabled:opacity-50"
                                            >
                                                {t('common.remove')}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {isEditing && (
                                    <div className="space-y-2 pt-1">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <input
                                                type="password"
                                                autoComplete="new-password"
                                                value={editingValue}
                                                onChange={(event) =>
                                                    setEditingValue(event.target.value)
                                                }
                                                placeholder={
                                                    isSet
                                                        ? t(
                                                              'packages.core.secretsOptionalNewValuePlaceholder',
                                                          )
                                                        : t(
                                                              'packages.core.secretsNewValuePlaceholder',
                                                          )
                                                }
                                                aria-label={t(
                                                    'packages.core.secretsNewValuePlaceholder',
                                                )}
                                                className="px-2.5 py-1 rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                            />
                                            <input
                                                type="text"
                                                value={editingHostsInput}
                                                onChange={(event) =>
                                                    setEditingHostsInput(event.target.value)
                                                }
                                                placeholder={t(
                                                    'packages.core.secretsHostsPlaceholder',
                                                )}
                                                aria-label={t(
                                                    'packages.core.secretsHostsPlaceholder',
                                                )}
                                                className="px-2.5 py-1 rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-xs font-mono focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                            />
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                                                {t('packages.core.secretsHostsHint')}
                                            </span>
                                            <button
                                                type="button"
                                                disabled={
                                                    busyKey === secretKey ||
                                                    (!isSet && !editingValue.trim()) ||
                                                    parseAllowedHostsInput(editingHostsInput)
                                                        .length === 0
                                                }
                                                onClick={() => void handleSaveExisting(secretKey)}
                                                className="px-3 py-1 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer disabled:opacity-50 shrink-0"
                                            >
                                                {t('common.save')}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {feedback && (
                <div
                    className={`text-[11px] ${
                        feedback.tone === 'error'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-green-700 dark:text-green-400'
                    }`}
                >
                    {feedback.message}
                </div>
            )}
        </div>
    );
};
