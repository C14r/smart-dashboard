import { getIntlLocale } from '@/i18n';
import type { AppLanguage } from '@/types/dashboard';

export function formatNumberLocale(value: number, lang: AppLanguage, maxDecimals = 6): string {
    if (!Number.isFinite(value)) {
        return '';
    }
    const rounded = Math.abs(value) < 1e-12 ? 0 : Number(value.toPrecision(12));
    return new Intl.NumberFormat(getIntlLocale(lang), {
        maximumFractionDigits: maxDecimals,
    }).format(rounded);
}

export function parseLocaleNumber(rawInput: string): number | null {
    const clean = rawInput.trim().replace(/\s+/g, '');
    if (!clean) {
        return null;
    }
    let normalized: string;
    if (/^\d{1,3}(\.\d{3})+,\d+$/.test(clean)) {
        normalized = clean.replace(/\./g, '').replace(',', '.');
    } else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(clean)) {
        normalized = clean.replace(/,/g, '');
    } else {
        normalized = clean.replace(',', '.');
    }
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(normalized)) {
        return null;
    }
    const parsedNumber = Number(normalized);
    return Number.isFinite(parsedNumber) ? parsedNumber : null;
}
