import { describe, expect, it } from 'vitest';
import {
    sanitizeEmailHtmlToNodes,
    sanitizeMailImageSource,
    sanitizeMailLinkHref,
} from '../server/services/mailHtmlSanitizer.ts';

describe('server/services/mailHtmlSanitizer', () => {
    it('allows https, http, and mailto links while blocking javascript and data URLs', () => {
        expect(sanitizeMailLinkHref('https://example.org/invoice?id=42')).toBe(
            'https://example.org/invoice?id=42',
        );
        expect(sanitizeMailLinkHref('mailto:support@example.org')).toBe(
            'mailto:support@example.org',
        );
        expect(sanitizeMailLinkHref('javascript:alert(1)')).toBeUndefined();
        expect(sanitizeMailLinkHref('  java\nscript:alert(1)')).toBeUndefined();
        expect(sanitizeMailLinkHref('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    });

    it('distinguishes inline base64 images from remote tracking images', () => {
        expect(
            sanitizeMailImageSource('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='),
        ).toEqual({
            src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
            isRemoteImage: false,
        });

        expect(sanitizeMailImageSource('https://cdn.example.org/pixel.png')).toEqual({
            src: 'https://cdn.example.org/pixel.png',
            isRemoteImage: true,
        });

        expect(sanitizeMailImageSource('javascript:alert(1)')).toEqual({
            isRemoteImage: false,
        });
    });

    it('strips scripts, iframes, svgs, and unsafe links while building safe AST nodes', () => {
        const html = [
            '<p>Hallo <strong>Max</strong>,</p>',
            '<script>window.alert("xss")</script>',
            '<iframe src="https://evil.example"></iframe>',
            '<svg onload="alert(1)"><circle /></svg>',
            '<p><a href="https://example.org/doc" onclick="steal()">Dokument</a></p>',
            '<p><a href="javascript:alert(1)">Verdächtig</a></p>',
            '<img src="https://tracker.example/open.gif" alt="Tracker" />',
        ].join('');

        const result = sanitizeEmailHtmlToNodes(html);

        expect(result.hasRemoteImages).toBe(true);
        expect(result.plainTextExcerpt).toContain('Hallo Max');
        expect(result.plainTextExcerpt).not.toContain('alert');

        const serialized = JSON.stringify(result.contentNodes);
        expect(serialized).not.toContain('script');
        expect(serialized).not.toContain('iframe');
        expect(serialized).not.toContain('javascript:');
        expect(serialized).not.toContain('onclick');
        expect(serialized).toContain('https://example.org/doc');
        expect(serialized).toContain('"isRemoteImage":true');
    });
});
