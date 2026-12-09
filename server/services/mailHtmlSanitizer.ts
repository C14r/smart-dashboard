import { decodeHtmlEntities } from '../security.ts';

export type SafeMailTag =
    | 'p'
    | 'br'
    | 'strong'
    | 'em'
    | 'u'
    | 's'
    | 'code'
    | 'pre'
    | 'blockquote'
    | 'ul'
    | 'ol'
    | 'li'
    | 'h1'
    | 'h2'
    | 'h3'
    | 'a'
    | 'img'
    | 'hr'
    | 'div'
    | 'table'
    | 'thead'
    | 'tbody'
    | 'tr'
    | 'th'
    | 'td';

export interface SafeMailNode {
    type: 'text' | 'element';
    text?: string;
    tag?: SafeMailTag;
    href?: string;
    src?: string;
    isRemoteImage?: boolean;
    alt?: string;
    children?: SafeMailNode[];
}

export interface SanitizedMailHtmlResult {
    contentNodes: SafeMailNode[];
    hasRemoteImages: boolean;
    plainTextExcerpt: string;
}

const IGNORED_SUBTREE_TAGS = new Set([
    'script',
    'style',
    'noscript',
    'iframe',
    'object',
    'embed',
    'applet',
    'form',
    'input',
    'button',
    'textarea',
    'select',
    'meta',
    'link',
    'base',
    'svg',
    'head',
    'title',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img', 'meta', 'link', 'base', 'input', 'area', 'col', 'source']);

const ALLOWED_ELEMENT_TAGS = new Map<string, SafeMailTag>([
    ['p', 'p'],
    ['br', 'br'],
    ['b', 'strong'],
    ['strong', 'strong'],
    ['i', 'em'],
    ['em', 'em'],
    ['u', 'u'],
    ['s', 's'],
    ['strike', 's'],
    ['del', 's'],
    ['code', 'code'],
    ['pre', 'pre'],
    ['blockquote', 'blockquote'],
    ['ul', 'ul'],
    ['ol', 'ol'],
    ['li', 'li'],
    ['h1', 'h1'],
    ['h2', 'h2'],
    ['h3', 'h3'],
    ['h4', 'h3'],
    ['h5', 'h3'],
    ['h6', 'h3'],
    ['a', 'a'],
    ['img', 'img'],
    ['hr', 'hr'],
    ['div', 'div'],
    ['section', 'div'],
    ['article', 'div'],
    ['header', 'div'],
    ['footer', 'div'],
    ['table', 'table'],
    ['thead', 'thead'],
    ['tbody', 'tbody'],
    ['tr', 'tr'],
    ['th', 'th'],
    ['td', 'td'],
]);

const INLINE_IMAGE_DATA_PATTERN =
    /^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i;

const MAX_AST_NODES = 1200;
const MAX_AST_DEPTH = 24;

export function sanitizeMailLinkHref(rawHref: string): string | undefined {
    const decoded = decodeHtmlEntities(rawHref).trim();
    if (!decoded) {
        return undefined;
    }
    const compact = Array.from(decoded)
        .filter((character) => character.charCodeAt(0) > 0x20)
        .join('');
    if (compact.toLowerCase().startsWith('mailto:')) {
        const target = decoded.slice(7).trim();
        if (target && !/[\r\n]/.test(target)) {
            return `mailto:${target.slice(0, 320)}`;
        }
        return undefined;
    }
    try {
        const parsed = new URL(decoded);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.toString().slice(0, 1500);
        }
    } catch {
        return undefined;
    }
    return undefined;
}

export function sanitizeMailImageSource(rawSource: string): {
    src?: string;
    isRemoteImage: boolean;
} {
    const decoded = decodeHtmlEntities(rawSource).trim();
    if (!decoded) {
        return { isRemoteImage: false };
    }
    if (INLINE_IMAGE_DATA_PATTERN.test(decoded)) {
        if (decoded.length > 260_000) {
            return { isRemoteImage: false };
        }
        return { src: decoded, isRemoteImage: false };
    }
    try {
        const parsed = new URL(decoded);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return {
                src: parsed.toString().slice(0, 1500),
                isRemoteImage: true,
            };
        }
    } catch {
        return { isRemoteImage: false };
    }
    return { isRemoteImage: false };
}

function parseAttributes(rawAttributes: string): Map<string, string> {
    const attributes = new Map<string, string>();
    const attributePattern =
        /([a-zA-Z0-9:-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let match: RegExpExecArray | null;
    while ((match = attributePattern.exec(rawAttributes)) !== null) {
        const name = match[1].toLowerCase();
        const value = match[2] ?? match[3] ?? match[4] ?? '';
        if (!attributes.has(name)) {
            attributes.set(name, value);
        }
    }
    return attributes;
}

function stripDangerousSubtrees(rawHtml: string): string {
    let cleaned = rawHtml.replace(/<!--[\s\S]*?-->/g, '');
    for (const tagName of IGNORED_SUBTREE_TAGS) {
        const blockPattern = new RegExp(
            `<${tagName}\\b[^>]*>[\\s\\S]*?<\\/${tagName}>`,
            'gi',
        );
        cleaned = cleaned.replace(blockPattern, '');
        const selfClosingPattern = new RegExp(`<${tagName}\\b[^>]*\\/?>`, 'gi');
        cleaned = cleaned.replace(selfClosingPattern, '');
    }
    return cleaned;
}

function collectPlainText(nodes: SafeMailNode[], parts: string[]): void {
    for (const node of nodes) {
        if (node.type === 'text' && node.text) {
            parts.push(node.text);
        } else if (node.type === 'element') {
            if (node.tag === 'br' || node.tag === 'hr') {
                parts.push(' ');
            } else if (node.children && node.children.length > 0) {
                collectPlainText(node.children, parts);
                if (
                    node.tag === 'p' ||
                    node.tag === 'div' ||
                    node.tag === 'li' ||
                    node.tag === 'tr' ||
                    node.tag === 'h1' ||
                    node.tag === 'h2' ||
                    node.tag === 'h3'
                ) {
                    parts.push(' ');
                }
            }
        }
    }
}

export function sanitizeEmailHtmlToNodes(rawHtml: string): SanitizedMailHtmlResult {
    if (!rawHtml || !rawHtml.trim()) {
        return { contentNodes: [], hasRemoteImages: false, plainTextExcerpt: '' };
    }

    const strippedHtml = stripDangerousSubtrees(rawHtml.slice(0, 512 * 1024));
    const rootChildren: SafeMailNode[] = [];
    const stack: Array<{ rawTag: string; node: SafeMailNode | null }> = [
        { rawTag: '__root__', node: { type: 'element', tag: 'div', children: rootChildren } },
    ];

    let nodeCount = 0;
    let hasRemoteImages = false;

    const pushNode = (node: SafeMailNode): void => {
        if (nodeCount >= MAX_AST_NODES) {
            return;
        }
        for (let index = stack.length - 1; index >= 0; index -= 1) {
            const parent = stack[index].node;
            if (parent) {
                if (!parent.children) {
                    parent.children = [];
                }
                parent.children.push(node);
                nodeCount += 1;
                return;
            }
        }
    };

    const tokenPattern = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>|([^<]+)/g;
    let match: RegExpExecArray | null;

    while ((match = tokenPattern.exec(strippedHtml)) !== null) {
        if (nodeCount >= MAX_AST_NODES) {
            break;
        }

        const isClosing = match[1] === '/';
        const rawTagName = match[2]?.toLowerCase();
        const rawAttributes = match[3] || '';
        const textSegment = match[4];

        if (textSegment !== undefined) {
            const decodedText = decodeHtmlEntities(textSegment).replace(/\s+/g, ' ');
            if (decodedText.trim()) {
                pushNode({ type: 'text', text: decodedText });
            }
            continue;
        }

        if (!rawTagName) {
            continue;
        }

        if (isClosing) {
            for (let index = stack.length - 1; index >= 1; index -= 1) {
                if (stack[index].rawTag === rawTagName) {
                    stack.length = index;
                    break;
                }
            }
            continue;
        }

        const isSelfClosing = rawAttributes.trim().endsWith('/') || VOID_TAGS.has(rawTagName);
        const mappedTag = ALLOWED_ELEMENT_TAGS.get(rawTagName);

        if (!mappedTag) {
            if (!isSelfClosing && stack.length < MAX_AST_DEPTH) {
                stack.push({ rawTag: rawTagName, node: null });
            }
            continue;
        }

        const attributes = parseAttributes(rawAttributes);

        if (mappedTag === 'br' || mappedTag === 'hr') {
            pushNode({ type: 'element', tag: mappedTag });
            continue;
        }

        if (mappedTag === 'img') {
            const rawSource = attributes.get('src') || '';
            const sanitizedImage = sanitizeMailImageSource(rawSource);
            if (!sanitizedImage.src) {
                continue;
            }
            if (sanitizedImage.isRemoteImage) {
                hasRemoteImages = true;
            }
            const altText = decodeHtmlEntities(attributes.get('alt') || '').trim().slice(0, 160);
            pushNode({
                type: 'element',
                tag: 'img',
                src: sanitizedImage.src,
                isRemoteImage: sanitizedImage.isRemoteImage,
                ...(altText ? { alt: altText } : {}),
            });
            continue;
        }

        const elementNode: SafeMailNode = {
            type: 'element',
            tag: mappedTag,
            children: [],
        };

        if (mappedTag === 'a') {
            const safeHref = sanitizeMailLinkHref(attributes.get('href') || '');
            if (safeHref) {
                elementNode.href = safeHref;
            }
        }

        pushNode(elementNode);

        if (!isSelfClosing && stack.length < MAX_AST_DEPTH) {
            stack.push({ rawTag: rawTagName, node: elementNode });
        }
    }

    const plainTextParts: string[] = [];
    collectPlainText(rootChildren, plainTextParts);
    const plainTextExcerpt = plainTextParts
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 200);

    return {
        contentNodes: rootChildren,
        hasRemoteImages,
        plainTextExcerpt,
    };
}
