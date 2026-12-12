import React, { useCallback, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import {
    DEFAULT_DIRECT_JUMPS,
    SEARCH_BANGS,
    normalizeBangPrefix,
    normalizeDirectJumpPrefix,
} from '@/services/api';
import type { DashboardSettings, DirectJump, SearchBang } from '@/types/dashboard';

export function parseAliasesInput(raw: string): string[] {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const part of raw.split(',')) {
        const cleaned = part
            .trim()
            .toLowerCase()
            .replace(/^[?!]+/, '')
            .replace(/\s+/g, '');
        if (!cleaned || seen.has(cleaned)) {
            continue;
        }
        seen.add(cleaned);
        list.push(cleaned);
    }
    return list;
}

export const openTargetUrl = (url: string, newTab: boolean) => {
    if (newTab) {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.click();
    } else {
        window.location.href = url;
    }
};

interface UseDashboardSearchParameters {
    initialBangs?: SearchBang[];
    initialJumps?: DirectJump[];
    searchSettings: DashboardSettings['search'];
    searchBangs?: SearchBang[];
    setSearchBangs?: React.Dispatch<React.SetStateAction<SearchBang[]>>;
    directJumps?: DirectJump[];
    setDirectJumps?: React.Dispatch<React.SetStateAction<DirectJump[]>>;
    searchSettingsTab?: 'general' | 'bangs' | 'jumps';
    setSearchSettingsTab?: React.Dispatch<React.SetStateAction<'general' | 'bangs' | 'jumps'>>;
}

export function useDashboardSearch({
    initialBangs = [],
    initialJumps = [],
    searchBangs: externalSearchBangs,
    setSearchBangs: externalSetSearchBangs,
    directJumps: externalDirectJumps,
    setDirectJumps: externalSetDirectJumps,
    searchSettingsTab: externalSearchSettingsTab,
    setSearchSettingsTab: externalSetSearchSettingsTab,
}: UseDashboardSearchParameters) {
    const { t } = useI18n();
    const [internalSearchBangs, setInternalSearchBangs] = useState<SearchBang[]>(initialBangs);
    const [internalDirectJumps, setInternalDirectJumps] = useState<DirectJump[]>(initialJumps);
    const [internalSearchSettingsTab, setInternalSearchSettingsTab] = useState<
        'general' | 'bangs' | 'jumps'
    >('general');

    const searchBangs = externalSearchBangs ?? internalSearchBangs;
    const setSearchBangs = externalSetSearchBangs ?? setInternalSearchBangs;
    const directJumps = externalDirectJumps ?? internalDirectJumps;
    const setDirectJumps = externalSetDirectJumps ?? setInternalDirectJumps;
    const searchSettingsTab = externalSearchSettingsTab ?? internalSearchSettingsTab;
    const setSearchSettingsTab = externalSetSearchSettingsTab ?? setInternalSearchSettingsTab;

    const [newBangForm, setNewBangForm] = useState({
        prefix: '',
        name: '',
        urlTemplate: '',
        hint: '',
        aliases: '',
        baseUrl: '',
    });
    const [newJumpForm, setNewJumpForm] = useState<{
        prefix: string;
        title: string;
        targetType: 'url' | 'dashboard';
        target: string;
        aliases: string;
    }>({
        prefix: '',
        title: '',
        targetType: 'url',
        target: '',
        aliases: '',
    });
    const [shortcutFormError, setShortcutFormError] = useState<string>('');

    const directJumpSeqRef = useRef<number>(1);

    const persistShortcuts = useCallback(
        (
            _nextBangs: SearchBang[],
            _nextJumps: DirectJump[],
            _nextSearchSettings?: DashboardSettings['search'],
        ) => {
            // Persisted reactively via App-level backend state sync
        },
        [],
    );

    const addSearchBang = (e: React.FormEvent) => {
        e.preventDefault();
        setShortcutFormError('');
        const prefix = normalizeBangPrefix(newBangForm.prefix);
        const name = newBangForm.name.trim();
        let urlTemplate = newBangForm.urlTemplate.trim();
        const hint = newBangForm.hint.trim() || t('searchSettings.defaultHint');
        const aliases = parseAliasesInput(newBangForm.aliases);
        let baseUrl = newBangForm.baseUrl.trim();

        if (!prefix || !name || !urlTemplate) {
            setShortcutFormError(t('searchSettings.bangFillRequired'));
            return;
        }
        if (!/^https?:\/\//i.test(urlTemplate)) {
            urlTemplate = `https://${urlTemplate}`;
        }
        if (!urlTemplate.includes('{query}')) {
            urlTemplate += urlTemplate.includes('?') ? '&q={query}' : '?q={query}';
        }
        if (baseUrl && !/^https?:\/\//i.test(baseUrl)) {
            baseUrl = `https://${baseUrl}`;
        }
        if (searchBangs.some((b) => b.prefix === prefix)) {
            setShortcutFormError(t('searchSettings.bangExists', { prefix }));
            return;
        }

        const next: SearchBang[] = [
            ...searchBangs,
            {
                prefix,
                name,
                icon: 'ph ph-magnifying-glass',
                urlTemplate,
                hint,
                ...(aliases.length > 0 ? { aliases } : {}),
                ...(baseUrl ? { baseUrl } : {}),
            },
        ];
        setSearchBangs(next);
        setNewBangForm({
            prefix: '',
            name: '',
            urlTemplate: '',
            hint: '',
            aliases: '',
            baseUrl: '',
        });
        persistShortcuts(next, directJumps);
    };

    const removeSearchBang = (prefix: string) => {
        const next = searchBangs.filter((b) => b.prefix !== prefix);
        setSearchBangs(next);
        persistShortcuts(next, directJumps);
    };

    const resetSearchBangs = () => {
        setShortcutFormError('');
        const next = SEARCH_BANGS.map((b) => ({
            ...b,
            aliases: b.aliases ? [...b.aliases] : undefined,
        }));
        setSearchBangs(next);
        persistShortcuts(next, directJumps);
    };

    const addDirectJump = (e: React.FormEvent) => {
        e.preventDefault();
        setShortcutFormError('');
        const prefix = normalizeDirectJumpPrefix(newJumpForm.prefix);
        const title = newJumpForm.title.trim();
        const targetType = newJumpForm.targetType;
        let target = newJumpForm.target.trim();
        const aliases = parseAliasesInput(newJumpForm.aliases);

        if (!prefix || !title || !target) {
            setShortcutFormError(t('searchSettings.jumpFillRequired'));
            return;
        }
        if (targetType === 'url' && !/^https?:\/\//i.test(target)) {
            target = `https://${target}`;
        }
        if (directJumps.some((index) => index.prefix === prefix)) {
            setShortcutFormError(t('searchSettings.jumpExists', { prefix }));
            return;
        }

        const next: DirectJump[] = [
            ...directJumps,
            {
                id: `dj-${Date.now()}-${directJumpSeqRef.current++}`,
                prefix,
                title,
                targetType,
                target,
                ...(aliases.length > 0 ? { aliases } : {}),
            },
        ];
        setDirectJumps(next);
        setNewJumpForm({ prefix: '', title: '', targetType: 'url', target: '', aliases: '' });
        persistShortcuts(searchBangs, next);
    };

    const removeDirectJump = (id: string) => {
        const next = directJumps.filter((index) => index.id !== id);
        setDirectJumps(next);
        persistShortcuts(searchBangs, next);
    };

    const resetDirectJumps = () => {
        setShortcutFormError('');
        const next = DEFAULT_DIRECT_JUMPS.map((index) => ({
            ...index,
            aliases: index.aliases ? [...index.aliases] : undefined,
        }));
        setDirectJumps(next);
        persistShortcuts(searchBangs, next);
    };

    return {
        searchBangs,
        setSearchBangs,
        directJumps,
        setDirectJumps,
        searchSettingsTab,
        setSearchSettingsTab,
        newBangForm,
        setNewBangForm,
        newJumpForm,
        setNewJumpForm,
        shortcutFormError,
        setShortcutFormError,
        persistShortcuts,
        addSearchBang,
        removeSearchBang,
        resetSearchBangs,
        addDirectJump,
        removeDirectJump,
        resetDirectJumps,
    };
}
