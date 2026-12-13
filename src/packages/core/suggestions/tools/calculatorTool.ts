import { translate } from '@/i18n';
import {
    formatNumberLocale,
    parseLocaleNumber,
} from '@/packages/core/suggestions/tools/numberFormat';
import type { LiveToolResult } from '@/packages/core/suggestions/tools/types';
import type { AppLanguage } from '@/types/dashboard';

type MathToken =
    | { type: 'num'; value: number; hasPercent: boolean }
    | { type: 'op'; value: '+' | '-' | '*' | '/' }
    | { type: 'paren'; value: '(' | ')' };

function tokenizeMath(input: string): MathToken[] | null {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 120) {
        return null;
    }
    if (!/[+\-*/%]/.test(trimmed)) {
        return null;
    }
    if (/https?:|^\d{4}-\d{2}-\d{2}$|^\d+\.\d+\.\d+/i.test(trimmed)) {
        return null;
    }

    const tokens: MathToken[] = [];
    let index = 0;

    while (index < trimmed.length) {
        const character = trimmed[index];
        if (/\s/.test(character)) {
            index++;
            continue;
        }
        if (character === '(' || character === ')') {
            tokens.push({ type: 'paren', value: character });
            index++;
            continue;
        }
        if (character === '+' || character === '-' || character === '*' || character === '/') {
            const previous = tokens[tokens.length - 1];
            const canBeUnary =
                (character === '+' || character === '-') &&
                (!previous ||
                    (previous.type === 'paren' && previous.value === '(') ||
                    previous.type === 'op');
            if (canBeUnary) {
                let lookaheadIndex = index + 1;
                while (lookaheadIndex < trimmed.length && /\s/.test(trimmed[lookaheadIndex])) {
                    lookaheadIndex++;
                }
                if (lookaheadIndex < trimmed.length && /[\d.,]/.test(trimmed[lookaheadIndex])) {
                    const numberMatch = trimmed
                        .slice(index)
                        .match(/^[+-]\s*(\d+(?:[.,]\d+)?|\.\d+)(\s*%)?/);
                    if (numberMatch) {
                        const rawNumber = numberMatch[1].replace(',', '.');
                        const value = Number(`${character === '-' ? '-' : ''}${rawNumber}`);
                        if (!Number.isFinite(value)) {
                            return null;
                        }
                        tokens.push({
                            type: 'num',
                            value,
                            hasPercent: Boolean(numberMatch[2]),
                        });
                        index += numberMatch[0].length;
                        continue;
                    }
                }
            }
            tokens.push({ type: 'op', value: character });
            index++;
            continue;
        }
        if (/\d/.test(character) || character === '.' || character === ',') {
            const match = trimmed.slice(index).match(/^(\d+(?:[.,]\d+)?|[.,]\d+)(\s*%)?/);
            if (!match) {
                return null;
            }
            const rawNumber = match[1].replace(',', '.');
            const value = Number(rawNumber);
            if (!Number.isFinite(value)) {
                return null;
            }
            tokens.push({ type: 'num', value, hasPercent: Boolean(match[2]) });
            index += match[0].length;
            continue;
        }
        return null;
    }

    if (tokens.length === 0) {
        return null;
    }
    const hasOperator = tokens.some((token) => token.type === 'op');
    const hasPercent = tokens.some((token) => token.type === 'num' && token.hasPercent);
    if (!hasOperator && !hasPercent) {
        return null;
    }
    return tokens;
}

function evaluateMathTokens(tokens: MathToken[]): number | null {
    let position = 0;

    const peek = (): MathToken | undefined => tokens[position];
    const consume = (): MathToken | undefined => tokens[position++];

    const parsePrimary = (): { value: number; isPercent: boolean } | null => {
        const token = peek();
        if (!token) {
            return null;
        }
        if (token.type === 'num') {
            consume();
            return { value: token.value, isPercent: token.hasPercent };
        }
        if (token.type === 'paren' && token.value === '(') {
            consume();
            const inner = parseAddSub();
            if (inner === null) {
                return null;
            }
            const close = consume();
            if (!close || close.type !== 'paren' || close.value !== ')') {
                return null;
            }
            return { value: inner, isPercent: false };
        }
        return null;
    };

    const parseMulDiv = (): { value: number; isPercent: boolean } | null => {
        const left = parsePrimary();
        if (!left) {
            return null;
        }
        let accumulator = left.isPercent ? left.value / 100 : left.value;
        let singlePercent = left.isPercent;

        while (true) {
            const operator = peek();
            if (
                !operator ||
                operator.type !== 'op' ||
                (operator.value !== '*' && operator.value !== '/')
            ) {
                break;
            }
            consume();
            singlePercent = false;
            const right = parsePrimary();
            if (!right) {
                return null;
            }
            const rightValue = right.isPercent ? right.value / 100 : right.value;
            if (operator.value === '*') {
                accumulator = accumulator * rightValue;
            } else {
                if (rightValue === 0) {
                    return null;
                }
                accumulator = accumulator / rightValue;
            }
        }
        return { value: accumulator, isPercent: singlePercent };
    };

    const parseAddSub = (): number | null => {
        const left = parseMulDiv();
        if (!left) {
            return null;
        }
        let accumulator = left.value;

        while (true) {
            const operator = peek();
            if (
                !operator ||
                operator.type !== 'op' ||
                (operator.value !== '+' && operator.value !== '-')
            ) {
                break;
            }
            consume();
            const right = parseMulDiv();
            if (!right) {
                return null;
            }
            const delta = right.isPercent ? accumulator * right.value : right.value;
            accumulator = operator.value === '+' ? accumulator + delta : accumulator - delta;
        }
        return accumulator;
    };

    const result = parseAddSub();
    if (result === null || position !== tokens.length || !Number.isFinite(result)) {
        return null;
    }
    return result;
}

function tryEvaluatePercentagePhrase(cleaned: string, lang: AppLanguage): LiveToolResult | null {
    const partOfMatch = cleaned.match(
        /^([+-]?(?:\d+(?:[.,]\d+)?|\.\d+))\s*%\s+(?:von|of)\s+([+-]?(?:\d+(?:[.,]\d+)?|\.\d+))$/i,
    );
    if (partOfMatch) {
        const percent = parseLocaleNumber(partOfMatch[1]);
        const base = parseLocaleNumber(partOfMatch[2]);
        if (percent === null || base === null) {
            return null;
        }
        const value = (percent / 100) * base;
        const formatted = formatNumberLocale(value, lang, 6);
        if (!formatted) {
            return null;
        }
        return {
            id: 'calc-result',
            kind: 'calculator',
            title: `= ${formatted}`,
            meta: `${cleaned} · ${translate(lang, 'search.liveTools.percentage')}`,
            typeLabel: translate(lang, 'search.types.calculator'),
            originLabel: translate(lang, 'search.liveTools.clickToCopy'),
            copyValue: formatted,
            icon: 'ph-duotone ph-percent',
            iconColor: 'text-emerald-600 dark:text-emerald-400',
        };
    }

    const addPercentMatch = cleaned.match(
        /^([+-]?(?:\d+(?:[.,]\d+)?|\.\d+))\s*%\s+(?:auf|on)\s+([+-]?(?:\d+(?:[.,]\d+)?|\.\d+))$/i,
    );
    if (addPercentMatch) {
        const percent = parseLocaleNumber(addPercentMatch[1]);
        const base = parseLocaleNumber(addPercentMatch[2]);
        if (percent === null || base === null) {
            return null;
        }
        const delta = (percent / 100) * base;
        const total = base + delta;
        const formattedTotal = formatNumberLocale(total, lang, 6);
        const formattedDelta = formatNumberLocale(delta, lang, 6);
        if (!formattedTotal) {
            return null;
        }
        return {
            id: 'calc-result',
            kind: 'calculator',
            title: `= ${formattedTotal}`,
            meta: `${formatNumberLocale(base, lang, 6)} + ${formattedDelta} · ${translate(lang, 'search.liveTools.percentage')}`,
            typeLabel: translate(lang, 'search.types.calculator'),
            originLabel: translate(lang, 'search.liveTools.clickToCopy'),
            copyValue: formattedTotal,
            icon: 'ph-duotone ph-percent',
            iconColor: 'text-emerald-600 dark:text-emerald-400',
        };
    }

    const ratioMatch = cleaned.match(
        /^([+-]?(?:\d+(?:[.,]\d+)?|\.\d+))\s+(?:von|of|\/)\s+([+-]?(?:\d+(?:[.,]\d+)?|\.\d+))\s+(?:in|to|nach|->)\s+%$/i,
    );
    if (ratioMatch) {
        const part = parseLocaleNumber(ratioMatch[1]);
        const base = parseLocaleNumber(ratioMatch[2]);
        if (part === null || base === null || base === 0) {
            return null;
        }
        const percentage = (part / base) * 100;
        const formatted = formatNumberLocale(percentage, lang, 4);
        if (!formatted) {
            return null;
        }
        return {
            id: 'calc-result',
            kind: 'calculator',
            title: `= ${formatted} %`,
            meta: `${part} / ${base} · ${translate(lang, 'search.liveTools.percentage')}`,
            typeLabel: translate(lang, 'search.types.calculator'),
            originLabel: translate(lang, 'search.liveTools.clickToCopy'),
            copyValue: `${formatted}%`,
            icon: 'ph-duotone ph-percent',
            iconColor: 'text-emerald-600 dark:text-emerald-400',
        };
    }

    return null;
}

export function tryEvaluateMath(rawInput: string, lang: AppLanguage): LiveToolResult | null {
    const cleaned = rawInput.trim().replace(/^=\s*/, '');
    if (!cleaned) {
        return null;
    }

    const phraseResult = tryEvaluatePercentagePhrase(cleaned, lang);
    if (phraseResult) {
        return phraseResult;
    }

    const tokens = tokenizeMath(cleaned);
    if (!tokens) {
        return null;
    }
    const result = evaluateMathTokens(tokens);
    if (result === null) {
        return null;
    }

    const formatted = formatNumberLocale(result, lang, 6);
    if (!formatted) {
        return null;
    }

    return {
        id: 'calc-result',
        kind: 'calculator',
        title: `= ${formatted}`,
        meta: cleaned,
        typeLabel: translate(lang, 'search.types.calculator'),
        originLabel: translate(lang, 'search.liveTools.clickToCopy'),
        copyValue: formatted,
        icon: 'ph-duotone ph-calculator',
        iconColor: 'text-emerald-600 dark:text-emerald-400',
    };
}
