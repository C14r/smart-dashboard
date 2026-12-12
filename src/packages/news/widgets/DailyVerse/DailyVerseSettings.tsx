import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const BIBLE_TRANSLATION_OPTIONS = [
    { value: 'LUT', label: 'Luther (1912)' },
    { value: 'HFA', label: 'Hoffnung für Alle (2015)' },
    { value: 'S00', label: 'Schlachter (2000)' },
    { value: 'SCH', label: 'Schlachter (1951)' },
    { value: 'ELB', label: 'Elberfelder (1871)' },
    { value: 'NeU', label: 'Neue evangelistische Übersetzung (NeÜ)' },
    { value: 'MB', label: 'Menge-Bibel' },
    { value: 'ESV', label: 'English Standard Version (ESV)' },
    { value: 'KJV', label: 'King James Version (KJV)' },
    { value: 'NKJV', label: 'New King James Version (NKJV)' },
    { value: 'WEB', label: 'World English Bible (WEB)' },
    { value: 'NIV', label: 'New International Version (NIV)' },
] as const;

export function normalizeBibleTranslationCode(raw?: string): string {
    const clean = (raw || '').trim();
    if (!clean || /luther|^lut/i.test(clean)) {
        return 'LUT';
    }
    if (/elberfeld|^elb/i.test(clean)) {
        return 'ELB';
    }
    if (/schlachter.*2000|^s00/i.test(clean)) {
        return 'S00';
    }
    if (/schlachter|^sch/i.test(clean)) {
        return 'SCH';
    }
    if (/hoffnung|^hfa/i.test(clean)) {
        return 'HFA';
    }
    if (/neue?\s*evang|^neu\b/i.test(clean)) {
        return 'NeU';
    }
    if (/menge|^mb\b/i.test(clean)) {
        return 'MB';
    }
    if (/^niv$/i.test(clean)) {
        return 'NIV';
    }
    if (/\besv\b/i.test(clean)) {
        return 'ESV';
    }
    if (/\bnkjv\b/i.test(clean)) {
        return 'NKJV';
    }
    if (/\bkjv\b|king\s*james/i.test(clean)) {
        return 'KJV';
    }
    if (/\bweb\b|world\s*english/i.test(clean)) {
        return 'WEB';
    }
    const match = BIBLE_TRANSLATION_OPTIONS.find(
        (opt) => opt.value.toLowerCase() === clean.toLowerCase(),
    );
    return match ? match.value : 'LUT';
}

export const DailyVerseSettings: React.FC<WidgetSettingsProps> = ({ widget, onUpdateWidget }) => {
    const { t } = useI18n();
    const title = t('packages.news.bibleTranslationTitle');
    const selectedCode = normalizeBibleTranslationCode(widget.detailValue);

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">{title}</div>
                    <div className="text-xs text-slate-500">
                        {t('packages.news.bibleTranslationDesc')}
                    </div>
                </div>
                <select
                    value={selectedCode}
                    onChange={(e) =>
                        onUpdateWidget({
                            detailLabel: title,
                            detailValue: e.target.value,
                        })
                    }
                    aria-label={t('packages.news.selectBibleTranslationAria')}
                    className="w-full sm:w-auto sm:max-w-[260px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-accent-500 cursor-pointer"
                >
                    {BIBLE_TRANSLATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                            {opt.label}
                        </option>
                    ))}
                </select>
            </div>
            <div className="py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                {t('packages.news.bibleTranslationSourceHint')}
            </div>
        </div>
    );
};
