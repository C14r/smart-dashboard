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
        .replace(
            /^(\s*)(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s*/gm,
            (_, indent: string, state: string) => {
                return `${indent}${state.toLowerCase() === 'x' ? '☑' : '☐'} `;
            },
        )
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

export type NoteFormatAction = 'heading' | 'bold' | 'bulletList' | 'taskList' | 'link' | 'code';

export interface MarkdownTaskStats {
    total: number;
    completed: number;
}

export interface MarkdownFormatResult {
    nextContent: string;
    nextSelectionStart: number;
    nextSelectionEnd: number;
}

const MAX_NOTE_CONTENT_LENGTH = 4000;
const TASK_LINE_PATTERN = /^\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[([ xX])\]/;

export function countMarkdownTasks(content: string): MarkdownTaskStats {
    if (!content) {
        return { total: 0, completed: 0 };
    }
    let total = 0;
    let completed = 0;
    const lines = content.split(/\r?\n/);

    for (const line of lines) {
        const match = line.match(TASK_LINE_PATTERN);
        if (!match) {
            continue;
        }
        total += 1;
        if (match[1].toLowerCase() === 'x') {
            completed += 1;
        }
    }

    return { total, completed };
}

function prefixLineAtCursor(
    content: string,
    selectionStart: number,
    selectionEnd: number,
    prefix: string,
): MarkdownFormatResult {
    const safeStart = Math.max(0, Math.min(selectionStart, content.length));
    const safeEnd = Math.max(safeStart, Math.min(selectionEnd, content.length));
    const previousNewlineIndex = content.lastIndexOf('\n', Math.max(0, safeStart - 1));
    const lineStartIndex = previousNewlineIndex === -1 ? 0 : previousNewlineIndex + 1;
    const nextRawContent =
        content.slice(0, lineStartIndex) + prefix + content.slice(lineStartIndex);
    const nextContent = nextRawContent.slice(0, MAX_NOTE_CONTENT_LENGTH);
    const shiftAmount = prefix.length;

    return {
        nextContent,
        nextSelectionStart: Math.min(safeStart + shiftAmount, nextContent.length),
        nextSelectionEnd: Math.min(safeEnd + shiftAmount, nextContent.length),
    };
}

function wrapSelectionWithTokens(
    content: string,
    selectionStart: number,
    selectionEnd: number,
    openingToken: string,
    closingToken: string,
): MarkdownFormatResult {
    const safeStart = Math.max(0, Math.min(selectionStart, content.length));
    const safeEnd = Math.max(safeStart, Math.min(selectionEnd, content.length));
    const selectedText = content.slice(safeStart, safeEnd);
    const wrappedText = `${openingToken}${selectedText}${closingToken}`;
    const nextRawContent = content.slice(0, safeStart) + wrappedText + content.slice(safeEnd);
    const nextContent = nextRawContent.slice(0, MAX_NOTE_CONTENT_LENGTH);

    if (selectedText.length === 0) {
        const cursorPosition = Math.min(safeStart + openingToken.length, nextContent.length);
        return {
            nextContent,
            nextSelectionStart: cursorPosition,
            nextSelectionEnd: cursorPosition,
        };
    }

    const selectionOffsetStart = Math.min(safeStart + openingToken.length, nextContent.length);
    const selectionOffsetEnd = Math.min(
        selectionOffsetStart + selectedText.length,
        nextContent.length,
    );
    return {
        nextContent,
        nextSelectionStart: selectionOffsetStart,
        nextSelectionEnd: selectionOffsetEnd,
    };
}

export function applyMarkdownFormatAction(
    content: string,
    selectionStart: number,
    selectionEnd: number,
    action: NoteFormatAction,
): MarkdownFormatResult {
    const safeStart = Math.max(0, Math.min(selectionStart, content.length));
    const safeEnd = Math.max(safeStart, Math.min(selectionEnd, content.length));

    if (action === 'heading') {
        return prefixLineAtCursor(content, safeStart, safeEnd, '# ');
    }
    if (action === 'bulletList') {
        return prefixLineAtCursor(content, safeStart, safeEnd, '- ');
    }
    if (action === 'taskList') {
        return prefixLineAtCursor(content, safeStart, safeEnd, '- [ ] ');
    }
    if (action === 'bold') {
        return wrapSelectionWithTokens(content, safeStart, safeEnd, '**', '**');
    }
    if (action === 'code') {
        const selectedText = content.slice(safeStart, safeEnd);
        if (selectedText.includes('\n')) {
            return wrapSelectionWithTokens(content, safeStart, safeEnd, '```\n', '\n```');
        }
        return wrapSelectionWithTokens(content, safeStart, safeEnd, '`', '`');
    }

    const selectedText = content.slice(safeStart, safeEnd);
    const linkLabel = selectedText || 'Link';
    const inserted = `[${linkLabel}](https://)`;
    const nextRawContent = content.slice(0, safeStart) + inserted + content.slice(safeEnd);
    const nextContent = nextRawContent.slice(0, MAX_NOTE_CONTENT_LENGTH);
    const urlStart = Math.min(safeStart + linkLabel.length + 3, nextContent.length);
    const urlEnd = Math.min(urlStart + 'https://'.length, nextContent.length);

    return {
        nextContent,
        nextSelectionStart: urlStart,
        nextSelectionEnd: urlEnd,
    };
}
