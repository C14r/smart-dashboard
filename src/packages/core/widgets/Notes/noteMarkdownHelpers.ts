const EXPLICIT_SAFE_PROTOCOL_PATTERN = /^(https?:\/\/|mailto:)/i;
const LOCALHOST_OR_IPV4_HOST_PATTERN =
    /^(?:localhost|(?:\d{1,3}\.){3}\d{1,3})(?::\d{1,5})?(?:[/?#][^\s]*)?$/i;
const DOMAIN_HOST_PATTERN = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d{1,5})?(?:[/?#][^\s]*)?$/i;
const LOCAL_DOMAIN_TLD_PATTERN = /\.(?:local|arpa|home|lan|internal|box|localhost)(?::|\/|\?|#|$)/i;

function hasControlCharacter(value: string): boolean {
    for (let index = 0; index < value.length; index += 1) {
        const code = value.charCodeAt(index);
        if (code <= 0x1f || code === 0x7f) {
            return true;
        }
    }
    return false;
}

export function stripMarkdownPreview(raw: string): string {
    return raw
        .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[^\n]*\n?|```/g, ' '))
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^(\s*)(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s*/gm, (_, indent: string, state: string) => {
            return `${indent}${state.toLowerCase() === 'x' ? '☑' : '☐'} `;
        })
        .replace(/^\s{0,3}(?:#{1,6}|>)\s+/gm, '')
        .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
        .replace(/(\*\*|__|~~|`|\*|_)/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export function resolveSafeNoteHref(href?: string): string | null {
    const raw = (href || '').trim();
    if (!raw || hasControlCharacter(raw)) {
        return null;
    }
    if (raw.startsWith('#')) {
        return raw;
    }
    if (raw.startsWith('/') && !raw.startsWith('//')) {
        return raw;
    }
    if (EXPLICIT_SAFE_PROTOCOL_PATTERN.test(raw)) {
        return raw;
    }
    if (LOCALHOST_OR_IPV4_HOST_PATTERN.test(raw)) {
        return `http://${raw}`;
    }
    if (DOMAIN_HOST_PATTERN.test(raw)) {
        const protocol = LOCAL_DOMAIN_TLD_PATTERN.test(raw) ? 'http://' : 'https://';
        return `${protocol}${raw}`;
    }
    return null;
}

export function isExternalNoteHref(href: string): boolean {
    return EXPLICIT_SAFE_PROTOCOL_PATTERN.test(href);
}

export function transformNoteUrl(url: string): string {
    return resolveSafeNoteHref(url) ?? '';
}

export function toggleTaskCheckboxAtLine(content: string, lineNumber?: number): string | null {
    if (!lineNumber || lineNumber < 1) {
        return null;
    }
    const lines = content.split(/\r?\n/);
    const index = lineNumber - 1;
    if (index < 0 || index >= lines.length) {
        return null;
    }
    const line = lines[index];
    const match = line.match(/^((?:\s*>\s*)*\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\].*)$/);
    if (!match) {
        return null;
    }
    const nextState = match[2] === ' ' ? 'x' : ' ';
    lines[index] = `${match[1]}${nextState}${match[3]}`;
    const lineBreak = content.includes('\r\n') ? '\r\n' : '\n';
    return lines.join(lineBreak);
}
