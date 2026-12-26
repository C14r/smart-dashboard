import React, { useEffect, useMemo, useRef, useState } from 'react';
import { WidgetCardShell } from '@/components/widgets';
import { resolveWidgetText, useI18n } from '@/i18n';
import { resolveHouseholdAccentPresentation } from '@/packages/household/householdColors';
import {
    TIMETABLE_MAX_NOTE_LENGTH,
    TIMETABLE_MAX_ROOM_LENGTH,
    TIMETABLE_MAX_SUBJECT_LENGTH,
    TIMETABLE_MAX_TEACHER_LENGTH,
    TIMETABLE_WEEKDAYS,
    TIMETABLE_WEEKDAY_META,
    buildDayTimelineForChild,
    createSampleTimetableData,
    findLesson,
    getWeekdayFromDate,
    normalizeTimetableData,
    removeTimetableLesson,
    resolveChildLiveStatus,
    upsertTimetableLesson,
    type ChildLiveStatusState,
} from '@/packages/household/timetableHelpers';
import { getMockModeState } from '@/services/widgetClient';
import type {
    TimetableData,
    TimetableLesson,
    TimetableWeekday,
    WidgetProps,
} from '@/types/dashboard';

function stopPointerPropagationWhenInteractive(
    event: React.PointerEvent<HTMLElement>,
    arrangeMode: boolean,
): void {
    if (!arrangeMode) {
        event.stopPropagation();
    }
}

const LIVE_STATUS_LABEL_KEYS: Record<ChildLiveStatusState, string> = {
    in_lesson: 'packages.household.timetableStatusInLesson',
    in_break: 'packages.household.timetableStatusInBreak',
    before_school: 'packages.household.timetableStatusBeforeSchool',
    between_slots: 'packages.household.timetableStatusBetweenSlots',
    after_school: 'packages.household.timetableStatusAfterSchool',
    no_school: 'packages.household.timetableStatusNoSchool',
};

interface LessonEditorState {
    childId: string;
    day: TimetableWeekday;
    periodId: string;
    periodLabel: string;
    periodTime: string;
    lessonId?: string;
    subject: string;
    room: string;
    teacher: string;
    note: string;
}

export const HouseholdTimetable: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    settings,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onUpdateWidget,
}) => {
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);

    const demoModeEnabled = getMockModeState(settings.mockMode).enabled;
    const hasCustomData = widget.timetableData !== undefined;

    const data = useMemo<TimetableData>(() => {
        if (hasCustomData) {
            return normalizeTimetableData(widget.timetableData);
        }
        return demoModeEnabled
            ? createSampleTimetableData()
            : { children: [], periods: [], lessons: [] };
    }, [demoModeEnabled, hasCustomData, widget.timetableData]);

    const [now, setNow] = useState<Date>(() => new Date());
    const [selectedTab, setSelectedTab] = useState<string>('all-today');
    const [selectedDay, setSelectedDay] = useState<TimetableWeekday>(
        () => getWeekdayFromDate(new Date()) ?? 'mon',
    );
    const [editor, setEditor] = useState<LessonEditorState | null>(null);
    const [confirmDeleteLesson, setConfirmDeleteLesson] = useState(false);

    const subjectInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const timer = window.setInterval(() => {
            setNow(new Date());
        }, 60_000);
        return () => window.clearInterval(timer);
    }, []);

    const editorSlotKey = editor ? `${editor.childId}::${editor.day}::${editor.periodId}` : null;
    useEffect(() => {
        if (editorSlotKey) {
            subjectInputRef.current?.focus();
        }
    }, [editorSlotKey]);

    const todayWeekday = useMemo(() => getWeekdayFromDate(now), [now]);

    const childLiveStatuses = useMemo(() => {
        const map = new Map<string, ReturnType<typeof resolveChildLiveStatus>>();
        for (const child of data.children) {
            map.set(
                child.id,
                resolveChildLiveStatus({
                    child,
                    periods: data.periods,
                    lessons: data.lessons,
                    now,
                }),
            );
        }
        return map;
    }, [data.children, data.lessons, data.periods, now]);

    const activeChild = useMemo(() => {
        if (selectedTab === 'all-today') {
            return null;
        }
        return data.children.find((child) => child.id === selectedTab) ?? null;
    }, [data.children, selectedTab]);

    const effectiveTab = activeChild ? activeChild.id : 'all-today';

    const activeChildTimeline = useMemo(
        () =>
            activeChild ? buildDayTimelineForChild(data.periods, activeChild.breaks) : [],
        [activeChild, data.periods],
    );

    if (!widget.visible) {
        return null;
    }

    const isWide =
        tileSize.startsWith('3x') || tileSize.startsWith('4x') || tileSize.startsWith('5x');
    const isVeryWide = tileSize.startsWith('4x') || tileSize.startsWith('5x');
    const isTall = tileSize.endsWith('x3') || tileSize.endsWith('x4');
    const accentPresentation = widget.accent
        ? resolveHouseholdAccentPresentation(widget.accent)
        : null;

    const commitData = (nextData: TimetableData) => {
        onUpdateWidget?.(widget.id, { timetableData: nextData });
    };

    const openLessonEditor = (
        childId: string,
        day: TimetableWeekday,
        periodId: string,
        periodLabel: string,
        periodTime: string,
    ) => {
        if (arrangeMode) {
            return;
        }
        const existing = findLesson(data.lessons, childId, day, periodId);
        setConfirmDeleteLesson(false);
        setEditor({
            childId,
            day,
            periodId,
            periodLabel,
            periodTime,
            lessonId: existing?.id,
            subject: existing?.subject ?? '',
            room: existing?.room ?? '',
            teacher: existing?.teacher ?? '',
            note: existing?.note ?? '',
        });
    };

    const closeEditor = () => {
        setEditor(null);
        setConfirmDeleteLesson(false);
    };

    const handleSaveEditor = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editor || !editor.subject.trim()) {
            return;
        }
        const nextLessons = upsertTimetableLesson(data.lessons, {
            childId: editor.childId,
            day: editor.day,
            periodId: editor.periodId,
            subject: editor.subject,
            room: editor.room,
            teacher: editor.teacher,
            note: editor.note,
        });
        commitData({ ...data, lessons: nextLessons });
        closeEditor();
    };

    const handleDeleteLesson = () => {
        if (!editor?.lessonId) {
            return;
        }
        if (!confirmDeleteLesson) {
            setConfirmDeleteLesson(true);
            return;
        }
        commitData({
            ...data,
            lessons: removeTimetableLesson(data.lessons, editor.lessonId),
        });
        closeEditor();
    };

    const formatLessonTooltip = (lesson: TimetableLesson): string => {
        const parts = [lesson.subject];
        if (lesson.room) {
            parts.push(lesson.room);
        }
        if (lesson.teacher) {
            parts.push(lesson.teacher);
        }
        if (lesson.note) {
            parts.push(lesson.note);
        }
        return parts.join(' · ');
    };

    const todayGridCols =
        isVeryWide && data.children.length >= 3
            ? 'grid-cols-1 sm:grid-cols-3'
            : isWide && data.children.length >= 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1';

    const editorChildName = editor
        ? (data.children.find((child) => child.id === editor.childId)?.name ?? '')
        : '';

    const activeChildStatus = activeChild ? childLiveStatuses.get(activeChild.id) : undefined;

    return (
        <WidgetCardShell
            widget={widget}
            screen={screen}
            tileSize={tileSize}
            spanClass={spanClass}
            dragClass={dragClass}
            order={order}
            arrangeMode={arrangeMode}
            onPointerDown={onPointerDown}
            onResizePointerDown={onResizePointerDown}
            onEdit={onEdit}
            onDelete={onDelete}
        >
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <i
                        className={`${widget.icon || 'ph-duotone ph-graduation-cap'} ${
                            accentPresentation
                                ? accentPresentation.textClassName
                                : widget.iconColor || 'text-emerald-600 dark:text-emerald-400'
                        } text-lg shrink-0`}
                    ></i>
                    <h2
                        title={widgetTitle}
                        className={`text-sm font-semibold truncate ${
                            accentPresentation ? accentPresentation.textClassName : ''
                        }`}
                    >
                        {widgetTitle}
                    </h2>
                </div>
                {todayWeekday && (
                    <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        {t(TIMETABLE_WEEKDAY_META[todayWeekday].shortLabelKey)} ·{' '}
                        {`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`}
                    </span>
                )}
            </div>

            {/* Child / All-today interactive tabs */}
            {data.children.length > 0 && !editor && (
                <div
                    role="tablist"
                    aria-label={t('packages.household.timetableTabsAria')}
                    className="flex items-center gap-1 py-1.5 border-b border-slate-100 dark:border-slate-800 overflow-x-auto custom-scrollbar shrink-0"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={effectiveTab === 'all-today'}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => setSelectedTab('all-today')}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                            effectiveTab === 'all-today'
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        {t('packages.household.timetableAllTodayTab')}
                    </button>
                    {data.children.map((child) => {
                        const childAccent = resolveHouseholdAccentPresentation(child.color);
                        const isSelected = effectiveTab === child.id;
                        return (
                            <button
                                key={child.id}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onClick={() => setSelectedTab(child.id)}
                                className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                                    isSelected
                                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                            >
                                <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${childAccent.dotClassName}`}
                                    aria-hidden="true"
                                ></span>
                                <span>{child.name}</span>
                                {isWide && child.className && (
                                    <span className="opacity-65 text-[10px] font-normal">
                                        {child.className}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Main content */}
            {data.children.length === 0 ? (
                <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-3 gap-2.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t('packages.household.timetableEmptyState')}
                    </p>
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => onEdit(screen, widget.id)}
                        className="text-xs font-medium text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                    >
                        {t('packages.household.timetableOpenSettingsBtn')}
                    </button>
                </div>
            ) : editor ? (
                <form
                    onSubmit={handleSaveEditor}
                    className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pt-2 space-y-2 pr-0.5"
                >
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                            {editorChildName} · {t(TIMETABLE_WEEKDAY_META[editor.day].shortLabelKey)}{' '}
                            · <span className="tabular-nums">{editor.periodLabel}</span>{' '}
                            <span className="font-normal text-slate-400 dark:text-slate-500 tabular-nums">
                                ({editor.periodTime})
                            </span>
                        </span>
                        <button
                            type="button"
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onClick={closeEditor}
                            aria-label={t('common.cancel')}
                            className="w-5 h-5 flex items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                        >
                            <i className="ph ph-x text-xs"></i>
                        </button>
                    </div>

                    <input
                        ref={subjectInputRef}
                        type="text"
                        required
                        maxLength={TIMETABLE_MAX_SUBJECT_LENGTH}
                        value={editor.subject}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onChange={(event) =>
                            setEditor((prev) =>
                                prev ? { ...prev, subject: event.target.value } : null,
                            )
                        }
                        placeholder={t('packages.household.timetableSubjectPlaceholder')}
                        aria-label={t('packages.household.timetableSubjectLabel')}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                    />

                    <div className="grid grid-cols-2 gap-1.5">
                        <input
                            type="text"
                            maxLength={TIMETABLE_MAX_ROOM_LENGTH}
                            value={editor.room}
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onChange={(event) =>
                                setEditor((prev) =>
                                    prev ? { ...prev, room: event.target.value } : null,
                                )
                            }
                            placeholder={t('packages.household.timetableRoomPlaceholder')}
                            aria-label={t('packages.household.timetableRoomLabel')}
                            className="w-full px-2 py-1 text-[11px] rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                        />
                        <input
                            type="text"
                            maxLength={TIMETABLE_MAX_TEACHER_LENGTH}
                            value={editor.teacher}
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onChange={(event) =>
                                setEditor((prev) =>
                                    prev ? { ...prev, teacher: event.target.value } : null,
                                )
                            }
                            placeholder={t('packages.household.timetableTeacherPlaceholder')}
                            aria-label={t('packages.household.timetableTeacherLabel')}
                            className="w-full px-2 py-1 text-[11px] rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                        />
                    </div>

                    <input
                        type="text"
                        maxLength={TIMETABLE_MAX_NOTE_LENGTH}
                        value={editor.note}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onChange={(event) =>
                            setEditor((prev) =>
                                prev ? { ...prev, note: event.target.value } : null,
                            )
                        }
                        placeholder={t('packages.household.timetableNotePlaceholder')}
                        aria-label={t('packages.household.timetableNoteLabel')}
                        className="w-full px-2 py-1 text-[11px] rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                        <div className="flex items-center gap-1.5">
                            <button
                                type="submit"
                                disabled={!editor.subject.trim()}
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-accent-500 text-accent-contrast hover:opacity-90 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                            >
                                {t('common.save')}
                            </button>
                            <button
                                type="button"
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onClick={closeEditor}
                                className="px-2 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                            >
                                {t('common.cancel')}
                            </button>
                        </div>
                        {editor.lessonId && (
                            <button
                                type="button"
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onClick={handleDeleteLesson}
                                onBlur={() => setConfirmDeleteLesson(false)}
                                className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer whitespace-nowrap"
                            >
                                {confirmDeleteLesson ? t('common.confirmDelete') : t('common.delete')}
                            </button>
                        )}
                    </div>
                </form>
            ) : !activeChild ? (
                /* "Alle heute" overview */
                <div
                    className={`flex-1 min-h-0 overflow-y-auto custom-scrollbar pt-2 grid ${todayGridCols} gap-2 content-start pr-0.5`}
                >
                    {data.children.map((child) => {
                        const childAccent = resolveHouseholdAccentPresentation(child.color);
                        const status = childLiveStatuses.get(child.id) ?? {
                            state: 'no_school' as const,
                            weekday: todayWeekday,
                        };
                        const statusLabel = t(LIVE_STATUS_LABEL_KEYS[status.state]);

                        const isActiveNow =
                            status.state === 'in_lesson' || status.state === 'in_break';

                        const todayLessonsCount = todayWeekday
                            ? data.lessons.filter(
                                  (lesson) =>
                                      lesson.childId === child.id && lesson.day === todayWeekday,
                              ).length
                            : 0;

                        return (
                            <button
                                key={child.id}
                                type="button"
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onClick={() => setSelectedTab(child.id)}
                                className={`text-left rounded-lg p-2.5 transition-colors cursor-pointer space-y-1.5 ${
                                    isActiveNow
                                        ? 'bg-accent-500/[0.07] dark:bg-accent-500/[0.13] hover:bg-accent-500/[0.11] dark:hover:bg-accent-500/[0.18]'
                                        : 'bg-slate-50/80 dark:bg-slate-800/45 hover:bg-slate-100/90 dark:hover:bg-slate-800/70'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2 min-w-0">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span
                                            className={`w-2 h-2 rounded-full shrink-0 ${childAccent.dotClassName}`}
                                            aria-hidden="true"
                                        ></span>
                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                            {child.name}
                                        </span>
                                        {child.className && (
                                            <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0">
                                                · {child.className}
                                            </span>
                                        )}
                                    </div>
                                    <span
                                        className={`text-[10px] font-medium shrink-0 ${
                                            status.state === 'in_lesson'
                                                ? childAccent.textClassName
                                                : status.state === 'in_break'
                                                  ? 'text-amber-700 dark:text-amber-300'
                                                  : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                    >
                                        {statusLabel}
                                    </span>
                                </div>

                                {status.state === 'in_lesson' &&
                                    status.currentLesson &&
                                    status.currentPeriod && (
                                        <div className="space-y-0.5">
                                            <div className="flex items-baseline justify-between gap-2 min-w-0">
                                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                                                    {status.currentLesson.subject}
                                                </span>
                                                <span className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                                    {status.currentPeriod.startTime}–
                                                    {status.currentPeriod.endTime}
                                                </span>
                                            </div>
                                            {(status.currentLesson.room ||
                                                status.currentLesson.teacher) && (
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                    {[
                                                        status.currentLesson.room,
                                                        status.currentLesson.teacher,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </div>
                                            )}
                                            {status.currentLesson.note && (
                                                <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                                    <i className="ph ph-note text-[11px] shrink-0"></i>
                                                    <span className="truncate">
                                                        {status.currentLesson.note}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                {status.state === 'in_break' && status.currentBreak && (
                                    <div className="flex items-baseline justify-between gap-2 min-w-0">
                                        <span className="text-sm font-semibold text-amber-800 dark:text-amber-200 truncate">
                                            {status.currentBreak.label}
                                        </span>
                                        <span className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                            {status.currentBreak.startTime}–
                                            {status.currentBreak.endTime}
                                        </span>
                                    </div>
                                )}

                                {(status.state === 'before_school' ||
                                    status.state === 'between_slots') &&
                                    status.nextLesson &&
                                    status.nextPeriod && (
                                        <div className="flex items-baseline justify-between gap-2 min-w-0">
                                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                                                {status.nextLesson.subject}
                                            </span>
                                            <span className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                                {status.nextPeriod.startTime}–
                                                {status.nextPeriod.endTime}
                                            </span>
                                        </div>
                                    )}

                                {status.state === 'after_school' && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {t('packages.household.timetableDoneForToday', {
                                            count: todayLessonsCount,
                                        })}
                                    </p>
                                )}

                                {status.state === 'no_school' && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {todayWeekday
                                            ? t('packages.household.timetableNoLessonsToday')
                                            : t('packages.household.timetableWeekendHint')}
                                    </p>
                                )}

                                {/* Secondary next lesson line when currently in lesson or break */}
                                {(status.state === 'in_lesson' || status.state === 'in_break') &&
                                    status.nextLesson &&
                                    status.nextPeriod && (
                                        <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/60 flex items-baseline justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400 min-w-0">
                                            <span className="truncate">
                                                {t('packages.household.timetableNextLabel')}:{' '}
                                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                                    {status.nextLesson.subject}
                                                </span>
                                                {status.nextLesson.room
                                                    ? ` · ${status.nextLesson.room}`
                                                    : ''}
                                            </span>
                                            <span className="tabular-nums shrink-0">
                                                {status.nextPeriod.startTime}
                                            </span>
                                        </div>
                                    )}
                            </button>
                        );
                    })}
                </div>
            ) : data.periods.length === 0 ? (
                <div className="flex-1 min-h-0 flex items-center justify-center text-center px-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t('packages.household.timetableNoPeriodsHint')}
                    </p>
                </div>
            ) : isWide ? (
                /* Wide 5-day week grid for selected child */
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pt-1 pr-0.5">
                    <div className="flex items-center gap-1.5 pb-1 border-b border-slate-100 dark:border-slate-800/80">
                        <div className="w-[54px] shrink-0 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                            {t('packages.household.timetableTimeColumn')}
                        </div>
                        <div className="flex-1 min-w-0 grid grid-cols-5 gap-1">
                            {TIMETABLE_WEEKDAYS.map((day) => {
                                const isToday = todayWeekday === day;
                                return (
                                    <div
                                        key={day}
                                        className={`text-[10px] font-semibold truncate px-1 ${
                                            isToday
                                                ? resolveHouseholdAccentPresentation(
                                                      activeChild.color,
                                                  ).textClassName
                                                : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                    >
                                        {t(TIMETABLE_WEEKDAY_META[day].shortLabelKey)}
                                        {isToday && (
                                            <span className="ml-0.5 font-normal opacity-80">
                                                · {t('packages.household.mealTodayLabel')}
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {activeChildTimeline.map((item) => {
                            if (item.kind === 'break') {
                                const isBreakNow = activeChildStatus?.activeSlotKey === item.key;
                                return (
                                    <div
                                        key={item.key}
                                        className={`flex items-center gap-1.5 px-1 py-1 text-[10px] ${
                                            isBreakNow
                                                ? 'bg-amber-500/12 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 font-medium'
                                                : 'bg-slate-50/75 dark:bg-slate-800/35 text-slate-500 dark:text-slate-400'
                                        }`}
                                    >
                                        <span className="w-[54px] shrink-0 tabular-nums text-[9px] leading-tight">
                                            {item.breakItem.startTime}–{item.breakItem.endTime}
                                        </span>
                                        <div className="flex-1 min-w-0 flex items-center gap-1 truncate px-1">
                                            <i className="ph ph-coffee text-[11px] shrink-0"></i>
                                            <span className="truncate">{item.breakItem.label}</span>
                                            {isBreakNow && (
                                                <span className="shrink-0 font-semibold">
                                                    · {t('packages.household.timetableNowTag')}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            }

                            const { period } = item;
                            const isRowActive = activeChildStatus?.activeSlotKey === item.key;
                            const childAccent = resolveHouseholdAccentPresentation(
                                activeChild.color,
                            );

                            return (
                                <div
                                    key={item.key}
                                    className={`flex items-stretch gap-1.5 py-1 transition-colors ${
                                        isRowActive
                                            ? 'bg-accent-500/[0.04] dark:bg-accent-500/[0.08]'
                                            : ''
                                    }`}
                                >
                                    <div className="w-[54px] shrink-0 flex flex-col justify-center leading-tight pl-1">
                                        <span className="text-[10px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                                            {period.label}
                                        </span>
                                        <span className="text-[9px] tabular-nums text-slate-400 dark:text-slate-500">
                                            {period.startTime}
                                        </span>
                                    </div>
                                    <div className="flex-1 min-w-0 grid grid-cols-5 gap-1">
                                        {TIMETABLE_WEEKDAYS.map((day) => {
                                            const lesson = findLesson(
                                                data.lessons,
                                                activeChild.id,
                                                day,
                                                period.id,
                                            );
                                            const isTodayCol = todayWeekday === day;
                                            const isCellNow = isTodayCol && isRowActive && Boolean(lesson);
                                            const isCellNext =
                                                isTodayCol &&
                                                activeChildStatus?.nextSlotKey === item.key &&
                                                Boolean(lesson);

                                            return (
                                                <button
                                                    key={day}
                                                    type="button"
                                                    onPointerDown={(event) =>
                                                        stopPointerPropagationWhenInteractive(
                                                            event,
                                                            arrangeMode,
                                                        )
                                                    }
                                                    onClick={() =>
                                                        openLessonEditor(
                                                            activeChild.id,
                                                            day,
                                                            period.id,
                                                            period.label,
                                                            `${period.startTime}–${period.endTime}`,
                                                        )
                                                    }
                                                    title={
                                                        lesson
                                                            ? formatLessonTooltip(lesson)
                                                            : t(
                                                                  'packages.household.timetableAddLessonAria',
                                                                  {
                                                                      period: period.label,
                                                                      day: t(
                                                                          TIMETABLE_WEEKDAY_META[
                                                                              day
                                                                          ].labelKey,
                                                                      ),
                                                                  },
                                                              )
                                                    }
                                                    className={`min-w-0 text-left rounded-md px-1.5 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${
                                                        isCellNow
                                                            ? 'bg-accent-500/15 dark:bg-accent-500/25'
                                                            : isCellNext
                                                              ? 'bg-slate-200/70 dark:bg-slate-700/60'
                                                              : 'hover:bg-slate-100/90 dark:hover:bg-slate-800/70'
                                                    }`}
                                                >
                                                    {lesson ? (
                                                        <div className="min-w-0 leading-tight">
                                                            <div className="flex items-center justify-between gap-0.5 min-w-0">
                                                                <span
                                                                    className={`text-[11px] font-medium truncate ${
                                                                        isCellNow
                                                                            ? childAccent.textClassName
                                                                            : 'text-slate-800 dark:text-slate-100'
                                                                    }`}
                                                                >
                                                                    {lesson.subject}
                                                                </span>
                                                                {lesson.note && (
                                                                    <i
                                                                        className="ph ph-note text-[10px] text-slate-400 dark:text-slate-500 shrink-0"
                                                                        aria-hidden="true"
                                                                    ></i>
                                                                )}
                                                            </div>
                                                            {(lesson.room ||
                                                                isCellNow ||
                                                                isCellNext) && (
                                                                <div className="text-[9px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                                                                    {isCellNow && (
                                                                        <span
                                                                            className={`font-semibold ${childAccent.textClassName}`}
                                                                        >
                                                                            {t(
                                                                                'packages.household.timetableNowTag',
                                                                            )}
                                                                            {lesson.room
                                                                                ? ' · '
                                                                                : ''}
                                                                        </span>
                                                                    )}
                                                                    {!isCellNow && isCellNext && (
                                                                        <span className="font-medium text-slate-600 dark:text-slate-300">
                                                                            {t(
                                                                                'packages.household.timetableNextLabel',
                                                                            )}
                                                                            {lesson.room
                                                                                ? ' · '
                                                                                : ''}
                                                                        </span>
                                                                    )}
                                                                    {lesson.room}
                                                                    {isTall &&
                                                                        isVeryWide &&
                                                                        lesson.teacher &&
                                                                        ` · ${lesson.teacher}`}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-[10px] text-slate-300 dark:text-slate-600">
                                                            +
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : (
                /* Compact single-day vertical timeline for selected child */
                <div className="flex-1 min-h-0 flex flex-col pt-1">
                    <div className="grid grid-cols-5 gap-1 pb-1.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
                        {TIMETABLE_WEEKDAYS.map((day) => {
                            const isDaySelected = selectedDay === day;
                            const isToday = todayWeekday === day;
                            return (
                                <button
                                    key={day}
                                    type="button"
                                    onPointerDown={(event) =>
                                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                                    }
                                    onClick={() => setSelectedDay(day)}
                                    className={`py-1 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                                        isDaySelected
                                            ? 'bg-slate-200/90 dark:bg-slate-700 text-slate-900 dark:text-white font-semibold'
                                            : isToday
                                              ? resolveHouseholdAccentPresentation(
                                                    activeChild.color,
                                                ).textClassName
                                              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                                >
                                    {t(TIMETABLE_WEEKDAY_META[day].shortLabelKey)}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800/70 pr-0.5">
                        {activeChildTimeline.map((item) => {
                            const isTodayCol = todayWeekday === selectedDay;
                            if (item.kind === 'break') {
                                const isBreakNow =
                                    isTodayCol && activeChildStatus?.activeSlotKey === item.key;
                                return (
                                    <div
                                        key={item.key}
                                        className={`flex items-center justify-between gap-2 px-1.5 py-1 text-[10px] ${
                                            isBreakNow
                                                ? 'bg-amber-500/12 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 font-medium'
                                                : 'bg-slate-50/75 dark:bg-slate-800/35 text-slate-500 dark:text-slate-400'
                                        }`}
                                    >
                                        <span className="flex items-center gap-1 truncate min-w-0">
                                            <i className="ph ph-coffee text-[11px] shrink-0"></i>
                                            <span className="truncate">{item.breakItem.label}</span>
                                            {isBreakNow && (
                                                <span className="font-semibold shrink-0">
                                                    · {t('packages.household.timetableNowTag')}
                                                </span>
                                            )}
                                        </span>
                                        <span className="tabular-nums text-[9px] shrink-0">
                                            {item.breakItem.startTime}–{item.breakItem.endTime}
                                        </span>
                                    </div>
                                );
                            }

                            const { period } = item;
                            const lesson = findLesson(
                                data.lessons,
                                activeChild.id,
                                selectedDay,
                                period.id,
                            );
                            const isCellNow =
                                isTodayCol &&
                                activeChildStatus?.activeSlotKey === item.key &&
                                Boolean(lesson);
                            const isCellNext =
                                isTodayCol &&
                                activeChildStatus?.nextSlotKey === item.key &&
                                Boolean(lesson);
                            const childAccent = resolveHouseholdAccentPresentation(
                                activeChild.color,
                            );

                            return (
                                <button
                                    key={item.key}
                                    type="button"
                                    onPointerDown={(event) =>
                                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                                    }
                                    onClick={() =>
                                        openLessonEditor(
                                            activeChild.id,
                                            selectedDay,
                                            period.id,
                                            period.label,
                                            `${period.startTime}–${period.endTime}`,
                                        )
                                    }
                                    className={`w-full flex items-start gap-2 px-1.5 py-1.5 text-left transition-colors cursor-pointer ${
                                        isCellNow
                                            ? 'bg-accent-500/12 dark:bg-accent-500/20'
                                            : isCellNext
                                              ? 'bg-slate-100/90 dark:bg-slate-800/70'
                                              : 'hover:bg-slate-100/75 dark:hover:bg-slate-800/60'
                                    }`}
                                >
                                    <div className="w-[44px] shrink-0 leading-tight">
                                        <div className="text-[10px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                                            {period.label}
                                        </div>
                                        <div className="text-[9px] tabular-nums text-slate-400 dark:text-slate-500">
                                            {period.startTime}
                                        </div>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        {lesson ? (
                                            <>
                                                <div className="flex items-center justify-between gap-1 min-w-0">
                                                    <span
                                                        className={`text-xs font-medium truncate ${
                                                            isCellNow
                                                                ? childAccent.textClassName
                                                                : 'text-slate-800 dark:text-slate-100'
                                                        }`}
                                                    >
                                                        {lesson.subject}
                                                    </span>
                                                    {isCellNow && (
                                                        <span
                                                            className={`text-[9px] font-semibold shrink-0 ${childAccent.textClassName}`}
                                                        >
                                                            {t(
                                                                'packages.household.timetableNowTag',
                                                            )}
                                                        </span>
                                                    )}
                                                    {!isCellNow && isCellNext && (
                                                        <span className="text-[9px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                                                            {t(
                                                                'packages.household.timetableNextLabel',
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                                {(lesson.room || lesson.teacher || lesson.note) && (
                                                    <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                                                        {[lesson.room, lesson.teacher, lesson.note]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <span className="text-[11px] text-slate-400 dark:text-slate-600">
                                                + {t('packages.household.timetableEmptySlot')}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </WidgetCardShell>
    );
};
