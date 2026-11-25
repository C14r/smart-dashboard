import React, { useCallback, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import {
    DEFAULT_DIRECT_JUMPS,
    SEARCH_BANGS,
    normalizeBangPrefix,
    normalizeDirectJumpPrefix,
} from '@/services/api';
import type { DashboardSettings, DirectJump, SearchBang } from '@/types/dashboard';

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

interface UseDashboardSearchParams {
    initialBangs: SearchBang[];
    initialJumps: DirectJump[];
    searchSettings: DashboardSettings['search'];
}

export function useDashboardSearch({
    initialBangs,
    initialJumps,
    searchSettings,
}: UseDashboardSearchParams) {
    const { t } = useI18n();
    const [searchBangs, setSearchBangs] = useState<SearchBang[]>(initialBangs);
    const [directJumps, setDirectJumps] = useState<DirectJump[]>(initialJumps);
    const [searchSettingsTab, setSearchSettingsTab] = useState<'general' | 'bangs' | 'jumps'>(
        'general',
    );
    const [newBangForm, setNewBangForm] = useState({
        prefix: '',
        name: '',
        urlTemplate: '',
        hint: '',
    });
    const [newJumpForm, setNewJumpForm] = useState<{
        prefix: string;
        title: string;
        targetType: 'url' | 'dashboard';
        target: string;
    }>({
        prefix: '',
        title: '',
        targetType: 'url',
        target: '',
    });
    const [shortcutFormError, setShortcutFormError] = useState<string>('');

    const directJumpSeqRef = useRef<number>(1);

    const persistShortcuts = useCallback(
        (
            _nextBangs: SearchBang[],
            _nextJumps: DirectJump[],
            _nextSearchSettings = searchSettings,
        ) => {
            // Persisted reactively via App-level backend state sync
        },
        [searchSettings],
    );

    const addSearchBang = (e: React.FormEvent) => {
        e.preventDefault();
        setShortcutFormError('');
        const prefix = normalizeBangPrefix(newBangForm.prefix);
        const name = newBangForm.name.trim();
        let urlTemplate = newBangForm.urlTemplate.trim();
        const hint = newBangForm.hint.trim() || t('searchSettings.defaultHint');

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
        if (searchBangs.some((b) => b.prefix === prefix)) {
            setShortcutFormError(t('searchSettings.bangExists', { prefix }));
            return;
        }

        const next = [
            ...searchBangs,
            { prefix, name, icon: 'ph ph-magnifying-glass', urlTemplate, hint },
        ];
        setSearchBangs(next);
        setNewBangForm({ prefix: '', name: '', urlTemplate: '', hint: '' });
        persistShortcuts(next, directJumps);
    };

    const removeSearchBang = (prefix: string) => {
        const next = searchBangs.filter((b) => b.prefix !== prefix);
        setSearchBangs(next);
        persistShortcuts(next, directJumps);
    };

    const resetSearchBangs = () => {
        setShortcutFormError('');
        const next = SEARCH_BANGS.map((b) => ({ ...b }));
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

        if (!prefix || !title || !target) {
            setShortcutFormError(t('searchSettings.jumpFillRequired'));
            return;
        }
        if (targetType === 'url' && !/^https?:\/\//i.test(target)) {
            target = `https://${target}`;
        }
        if (directJumps.some((j) => j.prefix === prefix)) {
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
            },
        ];
        setDirectJumps(next);
        setNewJumpForm({ prefix: '', title: '', targetType: 'url', target: '' });
        persistShortcuts(searchBangs, next);
    };

    const removeDirectJump = (id: string) => {
        const next = directJumps.filter((j) => j.id !== id);
        setDirectJumps(next);
        persistShortcuts(searchBangs, next);
    };

    const resetDirectJumps = () => {
        setShortcutFormError('');
        const next = DEFAULT_DIRECT_JUMPS.map((j) => ({ ...j }));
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
