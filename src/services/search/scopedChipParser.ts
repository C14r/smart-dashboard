import type { ParsedScopedChip } from '@/services/search/suggestionTypes';
import type { DirectJump, SearchBang } from '@/types/dashboard';

export function bangMatchesToken(bang: SearchBang, rawToken: string): boolean {
    const clean = rawToken
        .trim()
        .toLowerCase()
        .replace(/^[?!]+/, '');
    if (!clean) {
        return false;
    }
    const primary = bang.prefix.toLowerCase().replace(/^[?!]+/, '');
    if (primary === clean) {
        return true;
    }
    return (bang.aliases || []).some(
        (alias) =>
            alias
                .trim()
                .toLowerCase()
                .replace(/^[?!]+/, '') === clean,
    );
}

export function jumpMatchesToken(jump: DirectJump, rawToken: string): boolean {
    const clean = rawToken
        .trim()
        .toLowerCase()
        .replace(/^[?!]+/, '');
    if (!clean) {
        return false;
    }
    const primary = jump.prefix.toLowerCase().replace(/^[?!]+/, '');
    if (primary === clean) {
        return true;
    }
    return (jump.aliases || []).some(
        (alias) =>
            alias
                .trim()
                .toLowerCase()
                .replace(/^[?!]+/, '') === clean,
    );
}

/**
 * Parses "?yt test" or "? yt test" or "?youtube test" into an active scoped chip + remainder.
 */
export function parseScopedChipInput(
    rawValue: string,
    searchBangs: SearchBang[],
    enableBangs: boolean,
): ParsedScopedChip | null {
    if (!enableBangs) {
        return null;
    }
    const match = rawValue.match(/^\?\s*([^\s]+)\s+(.*)$/);
    if (!match) {
        return null;
    }
    const token = match[1];
    const remainingQuery = match[2];
    const matchedBang = searchBangs.find((bang) => bangMatchesToken(bang, token));
    if (!matchedBang) {
        return null;
    }
    return {
        bang: matchedBang,
        matchedToken: token,
        remainingQuery,
    };
}
