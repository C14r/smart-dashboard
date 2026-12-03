import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';
import {
    isExternalNoteHref,
    resolveSafeNoteHref,
    stripMarkdownPreview,
    toggleTaskCheckboxAtLine,
    transformNoteUrl,
} from './noteMarkdownHelpers';

const TaskLineContext = React.createContext<number | undefined>(undefined);

const MarkdownTaskCheckbox: React.FC<{
    checked: boolean;
    disabled: boolean;
    onToggle: (lineNumber?: number) => void;
}> = ({ checked, disabled, onToggle }) => {
    const lineNumber = React.useContext(TaskLineContext);
    return (
        <input
            type="checkbox"
            checked={checked}
            disabled={disabled}
            onPointerDown={(event) => {
                if (!disabled) {
                    event.stopPropagation();
                }
            }}
            onClick={(event) => {
                if (!disabled) {
                    event.stopPropagation();
                }
            }}
            onFocus={(event) => {
                if (!disabled) {
                    event.stopPropagation();
                }
            }}
            onDoubleClick={(event) => event.stopPropagation()}
            onChange={() => {
                if (!disabled) {
                    onToggle(lineNumber);
                }
            }}
            className="absolute left-0 top-[3px] h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-600 accent-accent-600 cursor-pointer"
        />
    );
};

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
    const suppressFocusEditRef = React.useRef(false);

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
            const element = textareaRef.current;
            if (element) {
                element.focus();
                const length_ = element.value.length;
                element.setSelectionRange(length_, length_);
            }
        }
    }, [isEditing]);

    const markPointerInteractionInPreview = React.useCallback(() => {
        suppressFocusEditRef.current = true;
        const clearSuppression = () => {
            window.setTimeout(() => {
                suppressFocusEditRef.current = false;
            }, 50);
        };
        window.addEventListener('pointerup', clearSuppression, { once: true });
        window.addEventListener('pointercancel', clearSuppression, { once: true });
    }, []);

    const handleToggleCheckbox = React.useCallback(
        (lineNumber?: number) => {
            if (arrangeMode) {
                return;
            }
            const updated = toggleTaskCheckboxAtLine(noteContent, lineNumber);
            if (updated !== null) {
                onUpdateWidget?.(widget.id, { noteContent: updated });
            }
        },
        [arrangeMode, noteContent, onUpdateWidget, widget.id],
    );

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
            ol: ({ className, children }) => {
                const isTaskList = Boolean(className?.includes('contains-task-list'));
                return (
                    <ol
                        className={`${
                            isTaskList ? 'list-none pl-0' : 'list-decimal pl-4'
                        } text-xs leading-relaxed text-slate-700 dark:text-slate-200 space-y-0.5 mb-1.5 last:mb-0`}
                    >
                        {children}
                    </ol>
                );
            },
            li: ({ node, className, children }) => {
                const isTaskItem = Boolean(className?.includes('task-list-item'));
                const lineNumber = node?.position?.start?.line;
                return (
                    <TaskLineContext.Provider value={lineNumber}>
                        <li
                            className={
                                isTaskItem
                                    ? 'relative pl-5 leading-relaxed break-words'
                                    : 'leading-relaxed break-words'
                            }
                        >
                            {children}
                        </li>
                    </TaskLineContext.Provider>
                );
            },
            input: ({ type, checked }) => {
                if (type !== 'checkbox') {
                    return null;
                }
                return (
                    <MarkdownTaskCheckbox
                        checked={Boolean(checked)}
                        disabled={arrangeMode}
                        onToggle={handleToggleCheckbox}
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
                const isExternal = isExternalNoteHref(safeHref);
                return (
                    <a
                        href={safeHref}
                        target={isExternal ? '_blank' : undefined}
                        rel={isExternal ? 'noopener noreferrer' : undefined}
                        draggable={false}
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                markPointerInteractionInPreview();
                                event.stopPropagation();
                            }
                        }}
                        onClick={(event) => {
                            if (arrangeMode) {
                                event.preventDefault();
                                return;
                            }
                            if (safeHref === '#') {
                                event.preventDefault();
                            }
                            event.stopPropagation();
                        }}
                        onFocus={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onDoubleClick={(event) => event.stopPropagation()}
                        className="text-accent-600 dark:text-accent-400 underline decoration-accent-500/60 underline-offset-2 hover:decoration-accent-600 dark:hover:decoration-accent-400 font-medium cursor-pointer break-words [overflow-wrap:anywhere]"
                    >
                        {children}
                    </a>
                );
            },
        }),
        [arrangeMode, handleToggleCheckbox, markPointerInteractionInPreview],
    );

    if (!widget.visible) {
        return null;
    }

    const resolved = resolveWidgetText(widget, lang);
    const lineCount = trimmed ? trimmed.split(/\r?\n/).length : 0;
    const compactPreview = markdownEnabled ? stripMarkdownPreview(trimmed) : trimmed;
    const showPreview = markdownEnabled && !isEditing && trimmed.length > 0 && !arrangeMode;

    const enterEditMode = () => {
        if (arrangeMode) {
            return;
        }
        shouldFocusRef.current = true;
        setIsEditing(true);
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between text-left`.trim()}
        >
            {tileSize === '1x1' ? (
                <button
                    type="button"
                    onPointerDown={(event) => {
                        if (!arrangeMode) {
                            event.stopPropagation();
                        }
                    }}
                    onClick={() => {
                        if (arrangeMode) {
                            return;
                        }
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
                            {noteContent.length > 0 && (
                                <button
                                    type="button"
                                    onPointerDown={(event) => {
                                        if (!arrangeMode) {
                                            event.stopPropagation();
                                        }
                                    }}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        if (arrangeMode) {
                                            return;
                                        }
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
                            tabIndex={!arrangeMode ? 0 : undefined}
                            onPointerDownCapture={() => {
                                if (!arrangeMode) {
                                    markPointerInteractionInPreview();
                                }
                            }}
                            onPointerDown={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onClick={(event) => {
                                if (arrangeMode) {
                                    return;
                                }
                                const target = event.target as HTMLElement | null;
                                if (target?.closest('input[type="checkbox"], a, button, label')) {
                                    return;
                                }
                                const selection = window.getSelection();
                                if (
                                    selection &&
                                    !selection.isCollapsed &&
                                    selection.toString().length > 0 &&
                                    event.currentTarget.contains(selection.anchorNode)
                                ) {
                                    return;
                                }
                                event.stopPropagation();
                                enterEditMode();
                            }}
                            onFocus={(event) => {
                                if (arrangeMode || suppressFocusEditRef.current) {
                                    return;
                                }
                                if (event.target !== event.currentTarget) {
                                    return;
                                }
                                enterEditMode();
                            }}
                            onKeyDown={(event) => {
                                if (arrangeMode) {
                                    return;
                                }
                                if (event.target !== event.currentTarget) {
                                    return;
                                }
                                if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    enterEditMode();
                                }
                            }}
                            title={!arrangeMode ? t('packages.core.notesPreviewHint') : undefined}
                            className="flex-1 min-h-0 w-full overflow-y-auto custom-scrollbar rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2 cursor-text focus:outline-none focus:border-accent-500 dark:focus:border-accent-400"
                        >
                            <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                urlTransform={transformNoteUrl}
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
                            onPointerDown={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onClick={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onBlur={() => {
                                if (markdownEnabled && trimmed.length > 0) {
                                    setIsEditing(false);
                                }
                            }}
                            onKeyDown={(event) => {
                                if (
                                    markdownEnabled &&
                                    trimmed.length > 0 &&
                                    (event.key === 'Escape' ||
                                        ((event.metaKey || event.ctrlKey) && event.key === 'Enter'))
                                ) {
                                    event.preventDefault();
                                    event.currentTarget.blur();
                                }
                            }}
                            onChange={(event) => {
                                if (arrangeMode) {
                                    return;
                                }
                                onUpdateWidget?.(widget.id, { noteContent: event.target.value });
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
