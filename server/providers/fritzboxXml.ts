export function escapeXmlText(rawValue: string): string {
    return rawValue
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

export function decodeXmlEntities(rawValue: string): string {
    return rawValue
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&#(\d+);/g, (_match, decimalDigits: string) => {
            const codePoint = Number.parseInt(decimalDigits, 10);
            return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
        })
        .replace(/&#x([0-9a-fA-F]+);/g, (_match, hexDigits: string) => {
            const codePoint = Number.parseInt(hexDigits, 16);
            return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
        })
        .replace(/&amp;/g, '&');
}

function escapeRegExp(literal: string): string {
    return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractXmlTagText(xml: string, tagName: string): string | null {
    const escapedTagName = escapeRegExp(tagName);
    const pattern = new RegExp(
        `<(?:[a-zA-Z0-9_-]+:)?${escapedTagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${escapedTagName}>`,
        'i',
    );
    const match = pattern.exec(xml);
    if (!match) {
        return null;
    }
    const rawContent = match[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1').trim();
    return decodeXmlEntities(rawContent);
}

export function extractXmlTagBlocks(xml: string, tagName: string): string[] {
    const escapedTagName = escapeRegExp(tagName);
    const pattern = new RegExp(
        `<(?:[a-zA-Z0-9_-]+:)?${escapedTagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${escapedTagName}>`,
        'gi',
    );
    const blocks: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(xml)) !== null) {
        blocks.push(match[0]);
    }
    return blocks;
}

export function extractXmlAttribute(xmlElement: string, attributeName: string): string | null {
    const escapedAttribute = escapeRegExp(attributeName);
    const pattern = new RegExp(
        `\\b${escapedAttribute}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
        'i',
    );
    const match = pattern.exec(xmlElement);
    if (!match) {
        return null;
    }
    const rawValue = match[1] ?? match[2] ?? '';
    return decodeXmlEntities(rawValue.trim());
}

export interface SoapFaultDetails {
    faultCode?: string;
    faultString?: string;
    errorCode?: number;
    errorDescription?: string;
}

export function extractSoapFault(xml: string): SoapFaultDetails | null {
    if (!/<(?:[a-zA-Z0-9_-]+:)?Fault\b/i.test(xml)) {
        return null;
    }
    const faultCode = extractXmlTagText(xml, 'faultcode') ?? undefined;
    const faultString = extractXmlTagText(xml, 'faultstring') ?? undefined;
    const rawErrorCode = extractXmlTagText(xml, 'errorCode');
    const errorCode =
        rawErrorCode !== null && /^\d+$/.test(rawErrorCode)
            ? Number.parseInt(rawErrorCode, 10)
            : undefined;
    const errorDescription = extractXmlTagText(xml, 'errorDescription') ?? undefined;
    return {
        faultCode,
        faultString,
        errorCode,
        errorDescription,
    };
}
