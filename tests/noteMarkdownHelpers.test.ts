import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { describe, expect, it } from 'vitest';
import {
    applyMarkdownFormatAction,
    countMarkdownTasks,
    resolveSafeNoteHref,
    stripMarkdownPreview,
    toggleTaskCheckboxAtLine,
    transformNoteUrl,
} from '../src/packages/core/widgets/Notes/noteMarkdownHelpers.ts';
import { DEFAULT_WIDGET_INSTANCES } from '../src/services/api.ts';

describe('noteMarkdownHelpers and default demo notes', () => {
    describe('resolveSafeNoteHref & transformNoteUrl', () => {
        it('accepts explicit http, https, and mailto URLs', () => {
            expect(resolveSafeNoteHref('https://example.com/docs')).toBe(
                'https://example.com/docs',
            );
            expect(resolveSafeNoteHref('http://192.168.1.10:8080/ui')).toBe(
                'http://192.168.1.10:8080/ui',
            );
            expect(resolveSafeNoteHref('mailto:info@example.com')).toBe('mailto:info@example.com');
        });

        it('normalizes domain, www, localhost, and IPv4 URLs without protocol', () => {
            expect(resolveSafeNoteHref('www.example.com/path')).toBe(
                'https://www.example.com/path',
            );
            expect(resolveSafeNoteHref('example.com/guide?tab=1')).toBe(
                'https://example.com/guide?tab=1',
            );
            expect(resolveSafeNoteHref('localhost:3000/api')).toBe('http://localhost:3000/api');
            expect(resolveSafeNoteHref('192.168.178.1:8080')).toBe('http://192.168.178.1:8080');
            expect(resolveSafeNoteHref('fritz.box')).toBe('http://fritz.box');
            expect(resolveSafeNoteHref('nas.local:5000')).toBe('http://nas.local:5000');
        });

        it('accepts hash anchor links and single-slash relative paths while rejecting protocol-relative URLs', () => {
            expect(resolveSafeNoteHref('#')).toBe('#');
            expect(resolveSafeNoteHref('#section-1')).toBe('#section-1');
            expect(resolveSafeNoteHref('/docs')).toBe('/docs');
            expect(resolveSafeNoteHref('//evil.example/path')).toBeNull();
        });

        it('blocks unsafe schemes and control characters', () => {
            expect(resolveSafeNoteHref('javascript:alert(1)')).toBeNull();
            expect(resolveSafeNoteHref('data:text/html,<script>alert(1)</script>')).toBeNull();
            expect(resolveSafeNoteHref('vbscript:msgbox(1)')).toBeNull();
            expect(resolveSafeNoteHref('file:///etc/passwd')).toBeNull();
            expect(resolveSafeNoteHref('https://example.com\n')).toBe('https://example.com');
            expect(resolveSafeNoteHref('https://exa\u0000mple.com')).toBeNull();
            expect(transformNoteUrl('javascript:alert(1)')).toBe('');
            expect(transformNoteUrl('localhost:3000')).toBe('http://localhost:3000');
        });
    });

    describe('ReactMarkdown link rendering with transformNoteUrl', () => {
        it('renders markdown links, bare URLs, local links, hash links, and links inside task lists as anchors', () => {
            const markdown = [
                '[Link](#)',
                '[Docs](https://example.com)',
                '[Router](fritz.box)',
                '[Local](localhost:3000)',
                'https://news.example.com',
                '- [ ] Check [Status](example.com/status)',
            ].join('\n\n');

            const html = renderToStaticMarkup(
                React.createElement(
                    ReactMarkdown,
                    {
                        remarkPlugins: [remarkGfm],
                        urlTransform: transformNoteUrl,
                        components: {
                            a: ({ href, children }) => {
                                const safeHref = resolveSafeNoteHref(href);
                                if (!safeHref) {
                                    return React.createElement('span', null, children);
                                }
                                return React.createElement(
                                    'a',
                                    {
                                        href: safeHref,
                                        target: '_blank',
                                        rel: 'noopener noreferrer',
                                    },
                                    children,
                                );
                            },
                        },
                    },
                    markdown,
                ),
            );

            expect(html).toContain('href="#"');
            expect(html).toContain('href="https://example.com"');
            expect(html).toContain('href="http://fritz.box"');
            expect(html).toContain('href="http://localhost:3000"');
            expect(html).toContain('href="https://news.example.com"');
            expect(html).toContain('href="https://example.com/status"');
        });
    });

    describe('demo note content format', () => {
        it('uses markdown hyphens instead of bullet or middot characters in default note widgets', () => {
            const noteWidgets = DEFAULT_WIDGET_INSTANCES.filter(
                (widget) => widget.type === 'notes' && (widget.noteContent ?? '').length > 0,
            );
            expect(noteWidgets.length).toBeGreaterThanOrEqual(2);

            for (const widget of noteWidgets) {
                const content = widget.noteContent ?? '';
                expect(content).not.toContain('•');
                expect(content).not.toContain('·');
                expect(content.startsWith('- ')).toBe(true);
            }
        });
    });

    describe('toggleTaskCheckboxAtLine & stripMarkdownPreview', () => {
        it('toggles a task checkbox on the requested line and strips markdown links for compact preview', () => {
            const source = '- [ ] First\n- [x] Second';
            expect(toggleTaskCheckboxAtLine(source, 1)).toBe('- [x] First\n- [x] Second');
            expect(stripMarkdownPreview('- [ ] Check [Docs](https://example.com)')).toBe(
                '☐ Check Docs',
            );
        });
    });

    describe('countMarkdownTasks & applyMarkdownFormatAction', () => {
        it('counts completed and total GFM task items accurately', () => {
            expect(countMarkdownTasks('')).toEqual({ total: 0, completed: 0 });
            expect(
                countMarkdownTasks(
                    [
                        '# Tasks',
                        '- [ ] Open item',
                        '- [x] Done item',
                        '* [X] Also done',
                        '- Normal',
                    ].join('\n'),
                ),
            ).toEqual({ total: 3, completed: 2 });
        });

        it('applies markdown formatting actions at cursor and selection without exceeding max length', () => {
            const heading = applyMarkdownFormatAction('Hello', 2, 2, 'heading');
            expect(heading.nextContent).toBe('# Hello');
            expect(heading.nextSelectionStart).toBe(4);

            const task = applyMarkdownFormatAction('Buy milk', 8, 8, 'taskList');
            expect(task.nextContent).toBe('- [ ] Buy milk');

            const boldEmpty = applyMarkdownFormatAction('ab', 1, 1, 'bold');
            expect(boldEmpty.nextContent).toBe('a****b');
            expect(boldEmpty.nextSelectionStart).toBe(3);

            const boldSelected = applyMarkdownFormatAction('hello world', 6, 11, 'bold');
            expect(boldSelected.nextContent).toBe('hello **world**');
            expect(
                boldSelected.nextContent.slice(
                    boldSelected.nextSelectionStart,
                    boldSelected.nextSelectionEnd,
                ),
            ).toBe('world');

            const linkSelected = applyMarkdownFormatAction('See Docs', 4, 8, 'link');
            expect(linkSelected.nextContent).toBe('See [Docs](https://)');
            expect(
                linkSelected.nextContent.slice(
                    linkSelected.nextSelectionStart,
                    linkSelected.nextSelectionEnd,
                ),
            ).toBe('https://');

            const codeInline = applyMarkdownFormatAction('run test', 4, 8, 'code');
            expect(codeInline.nextContent).toBe('run `test`');
        });
    });
});
