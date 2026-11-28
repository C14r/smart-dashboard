import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

function stripMarkdownPreview(raw: string): string {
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

function resolveSafeNoteHref(href?: string): string | null {
    const raw = (href || '').trim();
    if (!raw) return null;
    if (/^(https?:\/\/|mailto:)/i.test(raw)) return raw;
    if (/^www\.[^\s/$.?#].[^\s]*$/i.test(raw)) return `https://${raw}`;
    return null;
}

function toggleTaskCheckboxAtLine(content: string, lineNumber?: number): string | null {
    if (!lineNumber || lineNumber < 1) return null;
    const lines = content.split(/\r?\n/);
    const idx = lineNumber - 1;
    if (idx < 0 || idx >= lines.length) return null;
    const line = lines[idx];
    const match = line.match(/^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\].*)$/);
    if (!match) return null;
    const nextState = match[2] === ' ' ? 'x' : ' ';
    lines[idx] = `${match[1]}${nextState}${match[3]}`;
    const lineBreak = content.includes('\r\n') ? '\r\n' : '\n';
    return lines.join(lineBreak);
}

export const Notes: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onUpdateWidget,
}) => {
    const { lang, t } = useI18n();
    const markdownEnabled = widget.config?.markdown !== false;
    const noteContent = widget.noteContent ?? '';
    const trimmed = noteContent.trim();

    const [isEditing, setIsEditing] = React.useState<boolean>(
        () => !markdownEnabled || trimmed.length === 0,
    );
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);
    const shouldFocusRef = React.useRef(false);

    React.useEffect(() => {
        if (!markdownEnabled) {
            setIsEditing(true);
            return;
        }
        if (arrangeMode) {
            setIsEditing(false);
            return;
        }
        if (trimmed.length === 0) {
            setIsEditing(true);
        } else if (document.activeElement !== textareaRef.current) {
            setIsEditing(false);
        }
    }, [markdownEnabled, arrangeMode, trimmed.length]);

    React.useEffect(() => {
        if (isEditing && shouldFocusRef.current) {
            shouldFocusRef.current = false;
            const el = textareaRef.current;
            if (el) {
                el.focus();
                const len = el.value.length;
                el.setSelectionRange(len, len);
            }
        }
    }, [isEditing]);

    const markdownComponents = React.useMemo<Components>(
        () => ({
            h1: ({ children }) => (
                <h1 className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mt-1 first:mt-0 mb-1 leading-snug">
                    {children}
                </h1>
            ),
            h2: ({ children }) => (
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-1 first:mt-0 mb-1 leading-snug">
                    {children}
                </h2>
            ),
            h3: ({ children }) => (
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1 first:mt-0 mb-0.5 leading-snug">
                    {children}
                </h3>
            ),
            p: ({ children }) => (
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 mb-1.5 last:mb-0 break-words">
                    {children}
                </p>
            ),
            ul: ({ className, children }) => {
                const isTaskList = Boolean(className?.includes('contains-task-list'));
                return (
                    <ul
                        className={`${
                            isTaskList ? 'list-none pl-0' : 'list-disc pl-4'
                        } text-xs leading-relaxed text-slate-700 dark:text-slate-200 space-y-0.5 mb-1.5 last:mb-0`}
                    >
                        {children}
                    </ul>
                );
            },
            ol: ({ children }) => (
                <ol className="list-decimal pl-4 text-xs leading-relaxed text-slate-700 dark:text-slate-200 space-y-0.5 mb-1.5 last:mb-0">
                    {children}
                </ol>
            ),
            li: ({ className, children }) => {
                const isTaskItem = Boolean(className?.includes('task-list-item'));
                return (
                    <li
                        className={
                            isTaskItem
                                ? 'flex items-start gap-1.5 leading-relaxed'
                                : 'leading-relaxed break-words'
                        }
                    >
                        {children}
                    </li>
                );
            },
            input: ({ node, type, checked }) => {
                if (type !== 'checkbox') return null;
                const isChecked = Boolean(checked);
                const lineNum = node?.position?.start?.line;
                return (
                    <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={arrangeMode}
                        onPointerDown={(e) => {
                            if (!arrangeMode) e.stopPropagation();
                        }}
                        onClick={(e) => {
                            if (!arrangeMode) e.stopPropagation();
                        }}
                        onDoubleClick={(e) => e.stopPropagation()}
                        onChange={() => {
                            if (arrangeMode) return;
                            const updated = toggleTaskCheckboxAtLine(noteContent, lineNum);
                            if (updated !== null) {
                                onUpdateWidget?.(widget.id, { noteContent: updated });
                            }
                        }}
                        className="mt-1 h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-600 accent-accent-600 cursor-pointer shrink-0"
                    />
                );
            },
            strong: ({ children }) => (
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    {children}
                </strong>
            ),
            em: ({ children }) => <em className="italic">{children}</em>,
            del: ({ children }) => (
                <del className="line-through text-slate-400 dark:text-slate-500">{children}</del>
            ),
            blockquote: ({ children }) => (
                <blockquote className="border-l-2 border-accent-400/70 pl-2.5 text-xs italic text-slate-600 dark:text-slate-300 my-1.5">
                    {children}
                </blockquote>
            ),
            hr: () => <hr className="border-slate-200 dark:border-slate-700 my-2" />,
            code: ({ className, children }) => {
                const isBlock = Boolean(className);
                if (isBlock) {
                    return <code className="font-mono text-[11px] text-slate-100">{children}</code>;
                }
                return (
                    <code className="px-1 py-0.5 rounded bg-slate-200/75 dark:bg-slate-700/75 font-mono text-[11px] text-slate-800 dark:text-slate-100">
                        {children}
                    </code>
                );
            },
            pre: ({ children }) => (
                <pre className="rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 p-2 overflow-x-auto custom-scrollbar my-1.5">
                    {children}
                </pre>
            ),
            table: ({ children }) => (
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 my-1.5">
                    <table className="w-full text-left border-collapse text-[11px]">{children}</table>
                </div>
            ),
            thead: ({ children }) => (
                <thead className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                    {children}
                </thead>
            ),
            tbody: ({ children }) => (
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                    {children}
                </tbody>
            ),
            th: ({ children }) => <th className="px-2 py-1 font-semibold">{children}</th>,
            td: ({ children }) => <td className="px-2 py-1 align-top">{children}</td>,
            a: ({ href, children }) => {
                const safeHref = resolveSafeNoteHref(href);
                if (!safeHref) {
                    return <span>{children}</span>;
                }
                return (
                    <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onPointerDown={(e) => {
                            if (!arrangeMode) e.stopPropagation();
                        }}
                        onClick={(e) => {
                            if (!arrangeMode) e.stopPropagation();
                        }}
                        onDoubleClick={(e) => e.stopPropagation()}
                        className="text-accent-600 dark:text-accent-400 hover:underline font-medium break-all"
                    >
                        {children}
                    </a>
                );
            },
        }),
        [arrangeMode, noteContent, onUpdateWidget, widget.id],
    );

    if (!widget.visible) return null;

    const resolved = resolveWidgetText(widget, lang);
    const lineCount = trimmed ? trimmed.split(/\r?\n/).length : 0;
    const compactPreview = markdownEnabled ? stripMarkdownPreview(trimmed) : trimmed;
    const showPreview = markdownEnabled && !isEditing && trimmed.length > 0 && !arrangeMode;

    const enterEditMode = () => {
        if (arrangeMode) return;
        shouldFocusRef.current = true;
        setIsEditing(true);
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between text-left`.trim()}
        >
            {tileSize === '1x1' ? (
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) e.stopPropagation();
                    }}
                    onClick={() => {
                        if (arrangeMode) return;
                        onEdit(screen, widget.id);
                    }}
                    className="flex flex-col justify-between w-full h-full text-left cursor-pointer"
                >
                    <div className="flex items-center justify-between w-full gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {resolved.title}
                        </span>
                        <i className={`${widget.icon || 'ph-duotone ph-note-pencil'} text-base ${widget.iconColor || 'text-accent-500'} shrink-0`}></i>
                    </div>
                    <div className="min-w-0">
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                            {compactPreview || t('packages.core.notesAddPlaceholder')}
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums mt-1">
                            {trimmed
                                ? lineCount === 1
                                    ? t('packages.core.notesLinesSingular')
                                    : t('packages.core.notesLinesPlural', { count: lineCount })
                                : t('packages.core.notesEmptyBadge')}
                        </div>
                    </div>
                </button>
            ) : (
                <div className="flex flex-col h-full min-h-0 gap-2">
                    <div className="flex items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <i className={`${widget.icon || 'ph-duotone ph-note-pencil'} text-base ${widget.iconColor || 'text-accent-500'} shrink-0`}></i>
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {resolved.title}
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            {markdownEnabled && trimmed.length > 0 && !arrangeMode && (
                                <button
                                    type="button"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (isEditing) {
                                            setIsEditing(false);
                                        } else {
                                            enterEditMode();
                                        }
                                    }}
                                    title={
                                        isEditing
                                            ? t('packages.core.notesPreviewAria')
                                            : t('packages.core.notesEditAria')
                                    }
                                    aria-label={
                                        isEditing
                                            ? t('packages.core.notesPreviewAria')
                                            : t('packages.core.notesEditAria')
                                    }
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                                >
                                    <i
                                        className={`ph-bold ${
                                            isEditing ? 'ph-eye' : 'ph-pencil-simple'
                                        } text-[11px]`}
                                    ></i>
                                    <span>
                                        {isEditing
                                            ? t('packages.core.notesPreviewBtn')
                                            : t('packages.core.notesEditBtn')}
                                    </span>
                                </button>
                            )}
                            {noteContent.length > 0 && (
                                <button
                                    type="button"
                                    onPointerDown={(e) => {
                                        if (!arrangeMode) e.stopPropagation();
                                    }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (arrangeMode) return;
                                        onUpdateWidget?.(widget.id, { noteContent: '' });
                                    }}
                                    title={t('packages.core.notesClearTitle')}
                                    className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer px-1"
                                >
                                    {t('packages.core.notesClearBtn')}
                                </button>
                            )}
                            <span className="text-[11px] tabular-nums text-slate-400">
                                {noteContent.length}
                            </span>
                        </div>
                    </div>

                    {showPreview || (markdownEnabled && arrangeMode && trimmed.length > 0) ? (
                        <div
                            onPointerDown={(e) => {
                                if (!arrangeMode) e.stopPropagation();
                            }}
                            onDoubleClick={(e) => {
                                if (arrangeMode) return;
                                e.stopPropagation();
                                enterEditMode();
                            }}
                            title={!arrangeMode ? t('packages.core.notesPreviewHint') : undefined}
                            className="flex-1 min-h-0 w-full overflow-y-auto custom-scrollbar rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2"
                        >
                            <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={markdownComponents}
                            >
                                {noteContent}
                            </ReactMarkdown>
                        </div>
                    ) : (
                        <textarea
                            ref={textareaRef}
                            value={noteContent}
                            maxLength={4000}
                            readOnly={arrangeMode}
                            onPointerDown={(e) => {
                                if (!arrangeMode) e.stopPropagation();
                            }}
                            onClick={(e) => {
                                if (!arrangeMode) e.stopPropagation();
                            }}
                            onKeyDown={(e) => {
                                if (
                                    markdownEnabled &&
                                    trimmed.length > 0 &&
                                    (e.key === 'Escape' ||
                                        ((e.metaKey || e.ctrlKey) && e.key === 'Enter'))
                                ) {
                                    e.preventDefault();
                                    setIsEditing(false);
                                }
                            }}
                            onChange={(e) => {
                                if (arrangeMode) return;
                                onUpdateWidget?.(widget.id, { noteContent: e.target.value });
                            }}
                            placeholder={
                                markdownEnabled
                                    ? t('packages.core.notesFullPlaceholder')
                                    : t('packages.core.notesPlainPlaceholder')
                            }
                            aria-label={t('packages.core.notesTextAreaAria', { title: resolved.title })}
                            className="flex-1 min-h-0 w-full resize-none rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 px-2.5 py-2 text-xs leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500 dark:focus:border-accent-400 custom-scrollbar"
                        />
                    )}
                </div>
            )}

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </div>
    );
};

