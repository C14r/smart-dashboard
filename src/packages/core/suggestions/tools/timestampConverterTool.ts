import { getIntlLocale, translate } from '@/i18n';
import type { LiveToolResult } from '@/packages/core/suggestions/tools/types';
import type { AppLanguage } from '@/types/dashboard';

export function tryConvertTimestamp(rawInput: string, lang: AppLanguage): LiveToolResult | null {
    const trimmed = rawInput.trim();
    const locale = getIntlLocale(lang);
    const unixLabel = translate(lang, 'search.liveTools.unixTimestamp');
    const converterLabel = translate(lang, 'search.types.converter');

    if (trimmed.toLowerCase() === 'now') {
        const nowSeconds = Math.floor(Date.now() / 1000);
        const readable = new Date(nowSeconds * 1000).toLocaleString(locale, {
            dateStyle: 'medium',
            timeStyle: 'medium',
        });
        return {
            id: 'conv-unix-now',
            kind: 'converter',
            title: String(nowSeconds),
            meta: `${readable} · ${unixLabel}`,
            typeLabel: converterLabel,
            originLabel: unixLabel,
            copyValue: String(nowSeconds),
            icon: 'ph-duotone ph-clock-countdown',
            iconColor: 'text-violet-600 dark:text-violet-400',
        };
    }

    if (/^\d{10}$/.test(trimmed) || /^\d{13}$/.test(trimmed)) {
        const numericValue = Number(trimmed);
        const milliseconds = trimmed.length === 10 ? numericValue * 1000 : numericValue;
        const date = new Date(milliseconds);
        if (Number.isNaN(date.getTime())) {
            return null;
        }
        const readable = date.toLocaleString(locale, {
            weekday: 'short',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
        const unitLabel = translate(
            lang,
            trimmed.length === 10
                ? 'search.liveTools.unixSeconds'
                : 'search.liveTools.unixMilliseconds',
        );
        return {
            id: 'conv-unix-epoch',
            kind: 'converter',
            title: readable,
            meta: `${date.toISOString()} (${unitLabel})`,
            typeLabel: converterLabel,
            originLabel: unixLabel,
            copyValue: readable,
            icon: 'ph-duotone ph-calendar-check',
            iconColor: 'text-violet-600 dark:text-violet-400',
        };
    }

    return null;
}
