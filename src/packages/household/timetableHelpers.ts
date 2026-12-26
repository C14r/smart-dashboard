import type {
    TimetableBreak,
    TimetableChild,
    TimetableData,
    TimetableLesson,
    TimetablePeriod,
    TimetableWeekday,
} from '@/types/dashboard';

export const TIMETABLE_WEEKDAYS: readonly TimetableWeekday[] = [
    'mon',
    'tue',
    'wed',
    'thu',
    'fri',
] as const;

export const TIMETABLE_WEEKDAY_META: Record<
    TimetableWeekday,
    { labelKey: string; shortLabelKey: string }
> = {
    mon: {
        labelKey: 'packages.household.timetableWeekdays.mon',
        shortLabelKey: 'packages.household.timetableWeekdaysShort.mon',
    },
    tue: {
        labelKey: 'packages.household.timetableWeekdays.tue',
        shortLabelKey: 'packages.household.timetableWeekdaysShort.tue',
    },
    wed: {
        labelKey: 'packages.household.timetableWeekdays.wed',
        shortLabelKey: 'packages.household.timetableWeekdaysShort.wed',
    },
    thu: {
        labelKey: 'packages.household.timetableWeekdays.thu',
        shortLabelKey: 'packages.household.timetableWeekdaysShort.thu',
    },
    fri: {
        labelKey: 'packages.household.timetableWeekdays.fri',
        shortLabelKey: 'packages.household.timetableWeekdaysShort.fri',
    },
};

export const TIMETABLE_MAX_CHILDREN = 10;
export const TIMETABLE_MAX_PERIODS = 14;
export const TIMETABLE_MAX_BREAKS_PER_CHILD = 8;
export const TIMETABLE_MAX_LESSONS = 500;
export const TIMETABLE_MAX_NAME_LENGTH = 60;
export const TIMETABLE_MAX_CLASS_LENGTH = 30;
export const TIMETABLE_MAX_LABEL_LENGTH = 40;
export const TIMETABLE_MAX_SUBJECT_LENGTH = 60;
export const TIMETABLE_MAX_ROOM_LENGTH = 30;
export const TIMETABLE_MAX_TEACHER_LENGTH = 60;
export const TIMETABLE_MAX_NOTE_LENGTH = 240;

export const TIMETABLE_CHILD_COLOR_CYCLE: readonly string[] = [
    'sky',
    'amber',
    'emerald',
    'rose',
    'violet',
    'orange',
    'teal',
    'indigo',
] as const;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isTimetableWeekday(value: unknown): value is TimetableWeekday {
    return typeof value === 'string' && (TIMETABLE_WEEKDAYS as readonly string[]).includes(value);
}

export function isValidTimeString(value: string): boolean {
    return TIME_PATTERN.test(value.trim());
}

export function parseTimeToMinutes(value: string): number | null {
    const match = value.trim().match(TIME_PATTERN);
    if (!match) {
        return null;
    }
    return Number(match[1]) * 60 + Number(match[2]);
}

export function isValidTimeRange(startTime: string, endTime: string): boolean {
    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);
    return startMin !== null && endMin !== null && startMin < endMin;
}

export function getWeekdayFromDate(date: Date): TimetableWeekday | null {
    switch (date.getDay()) {
        case 1:
            return 'mon';
        case 2:
            return 'tue';
        case 3:
            return 'wed';
        case 4:
            return 'thu';
        case 5:
            return 'fri';
        default:
            return null;
    }
}

export function getCurrentMinutes(date: Date): number {
    return date.getHours() * 60 + date.getMinutes();
}

function makeShortId(prefix: string): string {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function sortByStartTime<T extends { startTime: string; endTime: string }>(items: readonly T[]): T[] {
    return [...items].sort((left, right) => {
        const leftStart = parseTimeToMinutes(left.startTime) ?? 9999;
        const rightStart = parseTimeToMinutes(right.startTime) ?? 9999;
        if (leftStart !== rightStart) {
            return leftStart - rightStart;
        }
        const leftEnd = parseTimeToMinutes(left.endTime) ?? 9999;
        const rightEnd = parseTimeToMinutes(right.endTime) ?? 9999;
        return leftEnd - rightEnd;
    });
}

export function normalizeTimetableData(raw?: TimetableData | null): TimetableData {
    if (!raw || typeof raw !== 'object') {
        return {
            children: [],
            periods: [],
            lessons: [],
        };
    }

    const children: TimetableChild[] = Array.isArray(raw.children)
        ? raw.children.slice(0, TIMETABLE_MAX_CHILDREN).map((child, index) => ({
              id: child.id?.trim() || `child-${index + 1}`,
              name: (child.name ?? '').trim().slice(0, TIMETABLE_MAX_NAME_LENGTH),
              ...(child.className?.trim()
                  ? { className: child.className.trim().slice(0, TIMETABLE_MAX_CLASS_LENGTH) }
                  : {}),
              color:
                  child.color?.trim() ||
                  TIMETABLE_CHILD_COLOR_CYCLE[index % TIMETABLE_CHILD_COLOR_CYCLE.length],
              breaks: Array.isArray(child.breaks)
                  ? sortByStartTime(
                        child.breaks
                            .filter(
                                (item) =>
                                    item &&
                                    typeof item.label === 'string' &&
                                    item.label.trim().length > 0 &&
                                    isValidTimeRange(item.startTime ?? '', item.endTime ?? ''),
                            )
                            .slice(0, TIMETABLE_MAX_BREAKS_PER_CHILD)
                            .map((item, breakIndex) => ({
                                id: item.id?.trim() || `brk-${index + 1}-${breakIndex + 1}`,
                                label: item.label.trim().slice(0, TIMETABLE_MAX_LABEL_LENGTH),
                                startTime: item.startTime.trim(),
                                endTime: item.endTime.trim(),
                            })),
                    )
                  : [],
          }))
        : [];

    const childIds = new Set(children.map((child) => child.id));

    const periods: TimetablePeriod[] = Array.isArray(raw.periods)
        ? sortByStartTime(
              raw.periods
                  .filter(
                      (period) =>
                          period &&
                          typeof period.label === 'string' &&
                          period.label.trim().length > 0 &&
                          isValidTimeRange(period.startTime ?? '', period.endTime ?? ''),
                  )
                  .slice(0, TIMETABLE_MAX_PERIODS)
                  .map((period, index) => ({
                      id: period.id?.trim() || `p-${index + 1}`,
                      label: period.label.trim().slice(0, TIMETABLE_MAX_LABEL_LENGTH),
                      startTime: period.startTime.trim(),
                      endTime: period.endTime.trim(),
                  })),
          )
        : [];

    const periodIds = new Set(periods.map((period) => period.id));

    const lessons: TimetableLesson[] = Array.isArray(raw.lessons)
        ? raw.lessons
              .filter(
                  (lesson) =>
                      lesson &&
                      childIds.has(lesson.childId) &&
                      periodIds.has(lesson.periodId) &&
                      isTimetableWeekday(lesson.day) &&
                      typeof lesson.subject === 'string' &&
                      lesson.subject.trim().length > 0,
              )
              .slice(0, TIMETABLE_MAX_LESSONS)
              .map((lesson, index) => ({
                  id: lesson.id?.trim() || `lesson-${index + 1}`,
                  childId: lesson.childId,
                  day: lesson.day,
                  periodId: lesson.periodId,
                  subject: lesson.subject.trim().slice(0, TIMETABLE_MAX_SUBJECT_LENGTH),
                  ...(lesson.room?.trim()
                      ? { room: lesson.room.trim().slice(0, TIMETABLE_MAX_ROOM_LENGTH) }
                      : {}),
                  ...(lesson.teacher?.trim()
                      ? { teacher: lesson.teacher.trim().slice(0, TIMETABLE_MAX_TEACHER_LENGTH) }
                      : {}),
                  ...(lesson.note?.trim()
                      ? { note: lesson.note.trim().slice(0, TIMETABLE_MAX_NOTE_LENGTH) }
                      : {}),
              }))
        : [];

    return { children, periods, lessons };
}

export type TimetableTimelineItem =
    | {
          kind: 'period';
          key: string;
          period: TimetablePeriod;
          startMin: number;
          endMin: number;
      }
    | {
          kind: 'break';
          key: string;
          breakItem: TimetableBreak;
          startMin: number;
          endMin: number;
      };

export function buildDayTimelineForChild(
    periods: readonly TimetablePeriod[],
    breaks: readonly TimetableBreak[],
): TimetableTimelineItem[] {
    const items: TimetableTimelineItem[] = [];

    for (const period of periods) {
        const startMin = parseTimeToMinutes(period.startTime);
        const endMin = parseTimeToMinutes(period.endTime);
        if (startMin === null || endMin === null || startMin >= endMin) {
            continue;
        }
        items.push({
            kind: 'period',
            key: `period:${period.id}`,
            period,
            startMin,
            endMin,
        });
    }

    for (const breakItem of breaks) {
        const startMin = parseTimeToMinutes(breakItem.startTime);
        const endMin = parseTimeToMinutes(breakItem.endTime);
        if (startMin === null || endMin === null || startMin >= endMin) {
            continue;
        }
        items.push({
            kind: 'break',
            key: `break:${breakItem.id}`,
            breakItem,
            startMin,
            endMin,
        });
    }

    return items.sort((left, right) => {
        if (left.startMin !== right.startMin) {
            return left.startMin - right.startMin;
        }
        if (left.kind !== right.kind) {
            return left.kind === 'break' ? -1 : 1;
        }
        return left.endMin - right.endMin;
    });
}

export function findLesson(
    lessons: readonly TimetableLesson[],
    childId: string,
    day: TimetableWeekday,
    periodId: string,
): TimetableLesson | undefined {
    return lessons.find(
        (lesson) => lesson.childId === childId && lesson.day === day && lesson.periodId === periodId,
    );
}

export type ChildLiveStatusState =
    | 'in_lesson'
    | 'in_break'
    | 'before_school'
    | 'between_slots'
    | 'after_school'
    | 'no_school';

export interface ChildLiveStatus {
    state: ChildLiveStatusState;
    weekday: TimetableWeekday | null;
    currentPeriod?: TimetablePeriod;
    currentLesson?: TimetableLesson;
    currentBreak?: TimetableBreak;
    nextPeriod?: TimetablePeriod;
    nextLesson?: TimetableLesson;
    activeSlotKey?: string;
    nextSlotKey?: string;
}

export function resolveChildLiveStatus(parameters: {
    child: TimetableChild;
    periods: readonly TimetablePeriod[];
    lessons: readonly TimetableLesson[];
    now: Date;
}): ChildLiveStatus {
    const { child, periods, lessons, now } = parameters;
    const weekday = getWeekdayFromDate(now);
    if (!weekday) {
        return { state: 'no_school', weekday: null };
    }

    const nowMinutes = getCurrentMinutes(now);
    const orderedPeriods = sortByStartTime(periods)
        .map((period) => ({
            period,
            startMin: parseTimeToMinutes(period.startTime),
            endMin: parseTimeToMinutes(period.endTime),
            lesson: findLesson(lessons, child.id, weekday, period.id),
        }))
        .filter(
            (
                entry,
            ): entry is {
                period: TimetablePeriod;
                startMin: number;
                endMin: number;
                lesson: TimetableLesson | undefined;
            } => entry.startMin !== null && entry.endMin !== null && entry.startMin < entry.endMin,
        );

    const scheduledToday = orderedPeriods.filter((entry) => entry.lesson !== undefined);
    if (scheduledToday.length === 0) {
        return { state: 'no_school', weekday };
    }

    const firstStartMin = scheduledToday[0].startMin;
    const lastEndMin = scheduledToday[scheduledToday.length - 1].endMin;

    const findNextScheduled = (afterMin: number) =>
        scheduledToday.find((entry) => entry.startMin >= afterMin);

    if (nowMinutes < firstStartMin) {
        const nextEntry = scheduledToday[0];
        return {
            state: 'before_school',
            weekday,
            nextPeriod: nextEntry.period,
            nextLesson: nextEntry.lesson,
            nextSlotKey: `period:${nextEntry.period.id}`,
        };
    }

    if (nowMinutes >= lastEndMin) {
        return { state: 'after_school', weekday };
    }

    const activeBreak = sortByStartTime(child.breaks).find((item) => {
        const startMin = parseTimeToMinutes(item.startTime);
        const endMin = parseTimeToMinutes(item.endTime);
        return (
            startMin !== null &&
            endMin !== null &&
            nowMinutes >= startMin &&
            nowMinutes < endMin
        );
    });

    if (activeBreak) {
        const breakEndMin = parseTimeToMinutes(activeBreak.endTime) ?? nowMinutes;
        const nextEntry = scheduledToday.find((entry) => entry.endMin > breakEndMin);
        return {
            state: 'in_break',
            weekday,
            currentBreak: activeBreak,
            activeSlotKey: `break:${activeBreak.id}`,
            ...(nextEntry
                ? {
                      nextPeriod: nextEntry.period,
                      nextLesson: nextEntry.lesson,
                      nextSlotKey: `period:${nextEntry.period.id}`,
                  }
                : {}),
        };
    }

    const activeScheduled = scheduledToday.find(
        (entry) => nowMinutes >= entry.startMin && nowMinutes < entry.endMin,
    );

    if (activeScheduled) {
        const nextEntry = findNextScheduled(activeScheduled.endMin);
        return {
            state: 'in_lesson',
            weekday,
            currentPeriod: activeScheduled.period,
            currentLesson: activeScheduled.lesson,
            activeSlotKey: `period:${activeScheduled.period.id}`,
            ...(nextEntry
                ? {
                      nextPeriod: nextEntry.period,
                      nextLesson: nextEntry.lesson,
                      nextSlotKey: `period:${nextEntry.period.id}`,
                  }
                : {}),
        };
    }

    const nextEntry = findNextScheduled(nowMinutes);
    return {
        state: 'between_slots',
        weekday,
        ...(nextEntry
            ? {
                  nextPeriod: nextEntry.period,
                  nextLesson: nextEntry.lesson,
                  nextSlotKey: `period:${nextEntry.period.id}`,
              }
            : {}),
    };
}

export interface UpsertTimetableLessonInput {
    childId: string;
    day: TimetableWeekday;
    periodId: string;
    subject: string;
    room?: string;
    teacher?: string;
    note?: string;
}

export function upsertTimetableLesson(
    lessons: readonly TimetableLesson[],
    input: UpsertTimetableLessonInput,
): TimetableLesson[] {
    const cleanSubject = input.subject.trim().slice(0, TIMETABLE_MAX_SUBJECT_LENGTH);
    if (!cleanSubject || !isTimetableWeekday(input.day)) {
        return [...lessons];
    }

    const cleanRoom = (input.room ?? '').trim().slice(0, TIMETABLE_MAX_ROOM_LENGTH);
    const cleanTeacher = (input.teacher ?? '').trim().slice(0, TIMETABLE_MAX_TEACHER_LENGTH);
    const cleanNote = (input.note ?? '').trim().slice(0, TIMETABLE_MAX_NOTE_LENGTH);

    const existingIndex = lessons.findIndex(
        (lesson) =>
            lesson.childId === input.childId &&
            lesson.day === input.day &&
            lesson.periodId === input.periodId,
    );

    const nextLesson: TimetableLesson = {
        id:
            existingIndex >= 0
                ? lessons[existingIndex].id
                : makeShortId(`lsn-${input.day}`),
        childId: input.childId,
        day: input.day,
        periodId: input.periodId,
        subject: cleanSubject,
        ...(cleanRoom ? { room: cleanRoom } : {}),
        ...(cleanTeacher ? { teacher: cleanTeacher } : {}),
        ...(cleanNote ? { note: cleanNote } : {}),
    };

    if (existingIndex >= 0) {
        return lessons.map((lesson, index) => (index === existingIndex ? nextLesson : lesson));
    }

    return [...lessons, nextLesson].slice(0, TIMETABLE_MAX_LESSONS);
}

export function removeTimetableLesson(
    lessons: readonly TimetableLesson[],
    lessonId: string,
): TimetableLesson[] {
    return lessons.filter((lesson) => lesson.id !== lessonId);
}

export function addTimetableChild(
    data: TimetableData,
    input: { name: string; className?: string; color?: string },
): TimetableData {
    const cleanName = input.name.trim().slice(0, TIMETABLE_MAX_NAME_LENGTH);
    if (!cleanName || data.children.length >= TIMETABLE_MAX_CHILDREN) {
        return data;
    }
    const cleanClass = (input.className ?? '').trim().slice(0, TIMETABLE_MAX_CLASS_LENGTH);
    const color =
        input.color?.trim() ||
        TIMETABLE_CHILD_COLOR_CYCLE[data.children.length % TIMETABLE_CHILD_COLOR_CYCLE.length];
    const created: TimetableChild = {
        id: makeShortId('child'),
        name: cleanName,
        ...(cleanClass ? { className: cleanClass } : {}),
        color,
        breaks: [],
    };
    return {
        ...data,
        children: [...data.children, created],
    };
}

export function updateTimetableChild(
    data: TimetableData,
    childId: string,
    patch: Partial<Pick<TimetableChild, 'name' | 'className' | 'color'>>,
): TimetableData {
    return {
        ...data,
        children: data.children.map((child) => {
            if (child.id !== childId) {
                return child;
            }
            const nextName =
                patch.name !== undefined
                    ? patch.name.trim().slice(0, TIMETABLE_MAX_NAME_LENGTH) || child.name
                    : child.name;
            const nextClass =
                patch.className !== undefined
                    ? patch.className.trim().slice(0, TIMETABLE_MAX_CLASS_LENGTH)
                    : child.className;
            const nextColor = patch.color !== undefined ? patch.color.trim() || child.color : child.color;
            return {
                ...child,
                name: nextName,
                ...(nextClass ? { className: nextClass } : { className: undefined }),
                ...(nextColor ? { color: nextColor } : {}),
            };
        }),
    };
}

export function removeTimetableChild(data: TimetableData, childId: string): TimetableData {
    return {
        ...data,
        children: data.children.filter((child) => child.id !== childId),
        lessons: data.lessons.filter((lesson) => lesson.childId !== childId),
    };
}

export function addTimetablePeriod(
    data: TimetableData,
    input: { label: string; startTime: string; endTime: string },
): TimetableData {
    const cleanLabel = input.label.trim().slice(0, TIMETABLE_MAX_LABEL_LENGTH);
    if (
        !cleanLabel ||
        !isValidTimeRange(input.startTime, input.endTime) ||
        data.periods.length >= TIMETABLE_MAX_PERIODS
    ) {
        return data;
    }
    const created: TimetablePeriod = {
        id: makeShortId('period'),
        label: cleanLabel,
        startTime: input.startTime.trim(),
        endTime: input.endTime.trim(),
    };
    return {
        ...data,
        periods: sortByStartTime([...data.periods, created]),
    };
}

export function updateTimetablePeriod(
    data: TimetableData,
    periodId: string,
    patch: { label: string; startTime: string; endTime: string },
): TimetableData {
    const cleanLabel = patch.label.trim().slice(0, TIMETABLE_MAX_LABEL_LENGTH);
    if (!cleanLabel || !isValidTimeRange(patch.startTime, patch.endTime)) {
        return data;
    }
    return {
        ...data,
        periods: sortByStartTime(
            data.periods.map((period) =>
                period.id === periodId
                    ? {
                          ...period,
                          label: cleanLabel,
                          startTime: patch.startTime.trim(),
                          endTime: patch.endTime.trim(),
                      }
                    : period,
            ),
        ),
    };
}

export function removeTimetablePeriod(data: TimetableData, periodId: string): TimetableData {
    return {
        ...data,
        periods: data.periods.filter((period) => period.id !== periodId),
        lessons: data.lessons.filter((lesson) => lesson.periodId !== periodId),
    };
}

export function addTimetableBreak(
    data: TimetableData,
    childId: string,
    input: { label: string; startTime: string; endTime: string },
): TimetableData {
    const cleanLabel = input.label.trim().slice(0, TIMETABLE_MAX_LABEL_LENGTH);
    if (!cleanLabel || !isValidTimeRange(input.startTime, input.endTime)) {
        return data;
    }
    return {
        ...data,
        children: data.children.map((child) => {
            if (child.id !== childId || child.breaks.length >= TIMETABLE_MAX_BREAKS_PER_CHILD) {
                return child;
            }
            const created: TimetableBreak = {
                id: makeShortId('break'),
                label: cleanLabel,
                startTime: input.startTime.trim(),
                endTime: input.endTime.trim(),
            };
            return {
                ...child,
                breaks: sortByStartTime([...child.breaks, created]),
            };
        }),
    };
}

export function updateTimetableBreak(
    data: TimetableData,
    childId: string,
    breakId: string,
    patch: { label: string; startTime: string; endTime: string },
): TimetableData {
    const cleanLabel = patch.label.trim().slice(0, TIMETABLE_MAX_LABEL_LENGTH);
    if (!cleanLabel || !isValidTimeRange(patch.startTime, patch.endTime)) {
        return data;
    }
    return {
        ...data,
        children: data.children.map((child) => {
            if (child.id !== childId) {
                return child;
            }
            return {
                ...child,
                breaks: sortByStartTime(
                    child.breaks.map((item) =>
                        item.id === breakId
                            ? {
                                  ...item,
                                  label: cleanLabel,
                                  startTime: patch.startTime.trim(),
                                  endTime: patch.endTime.trim(),
                              }
                            : item,
                    ),
                ),
            };
        }),
    };
}

export function removeTimetableBreak(
    data: TimetableData,
    childId: string,
    breakId: string,
): TimetableData {
    return {
        ...data,
        children: data.children.map((child) =>
            child.id === childId
                ? { ...child, breaks: child.breaks.filter((item) => item.id !== breakId) }
                : child,
        ),
    };
}

export function createSampleTimetableData(): TimetableData {
    const linaId = 'child-lina';
    const finnId = 'child-finn';

    const periods: TimetablePeriod[] = [
        { id: 'p-1', label: '1.', startTime: '08:00', endTime: '08:45' },
        { id: 'p-2', label: '2.', startTime: '08:45', endTime: '09:30' },
        { id: 'p-3', label: '3.', startTime: '09:50', endTime: '10:35' },
        { id: 'p-4', label: '4.', startTime: '10:35', endTime: '11:20' },
        { id: 'p-5', label: '5.', startTime: '11:35', endTime: '12:20' },
        { id: 'p-6', label: '6.', startTime: '12:20', endTime: '13:05' },
    ];

    const children: TimetableChild[] = [
        {
            id: linaId,
            name: 'Lina',
            className: '5a',
            color: 'sky',
            breaks: [
                { id: 'brk-lina-1', label: '1. Große Pause', startTime: '09:30', endTime: '09:50' },
                { id: 'brk-lina-2', label: '2. Große Pause', startTime: '11:20', endTime: '11:35' },
            ],
        },
        {
            id: finnId,
            name: 'Finn',
            className: '2b',
            color: 'amber',
            breaks: [
                { id: 'brk-finn-1', label: 'Frühstückspause', startTime: '09:30', endTime: '09:50' },
                { id: 'brk-finn-2', label: 'Hofpause', startTime: '10:35', endTime: '10:50' },
                { id: 'brk-finn-3', label: 'Mittagspause', startTime: '12:20', endTime: '12:50' },
            ],
        },
    ];

    const lesson = (
        id: string,
        childId: string,
        day: TimetableWeekday,
        periodId: string,
        subject: string,
        room?: string,
        teacher?: string,
        note?: string,
    ): TimetableLesson => ({
        id,
        childId,
        day,
        periodId,
        subject,
        ...(room ? { room } : {}),
        ...(teacher ? { teacher } : {}),
        ...(note ? { note } : {}),
    });

    const lessons: TimetableLesson[] = [
        // Lina (5a)
        lesson('l-mon-1', linaId, 'mon', 'p-1', 'Mathe', 'R204', 'Fr. Becker'),
        lesson('l-mon-2', linaId, 'mon', 'p-2', 'Mathe', 'R204', 'Fr. Becker'),
        lesson('l-mon-3', linaId, 'mon', 'p-3', 'Englisch', 'R112', 'Hr. Weber'),
        lesson('l-mon-4', linaId, 'mon', 'p-4', 'Deutsch', 'R204', 'Fr. Klein'),
        lesson('l-mon-5', linaId, 'mon', 'p-5', 'Biologie', 'Bio 1', 'Fr. Schulz'),

        lesson('l-tue-1', linaId, 'tue', 'p-1', 'Deutsch', 'R204', 'Fr. Klein'),
        lesson('l-tue-2', linaId, 'tue', 'p-2', 'Sport', 'Halle A', 'Hr. Koch', 'Sportsachen einpacken'),
        lesson('l-tue-3', linaId, 'tue', 'p-3', 'Sport', 'Halle A', 'Hr. Koch'),
        lesson('l-tue-4', linaId, 'tue', 'p-4', 'Mathe', 'R204', 'Fr. Becker'),
        lesson('l-tue-5', linaId, 'tue', 'p-5', 'Erdkunde', 'R108', 'Hr. Braun'),
        lesson('l-tue-6', linaId, 'tue', 'p-6', 'Musik', 'Mu 2', 'Fr. Hoffmann'),

        lesson('l-wed-1', linaId, 'wed', 'p-1', 'Englisch', 'R112', 'Hr. Weber'),
        lesson('l-wed-2', linaId, 'wed', 'p-2', 'Englisch', 'R112', 'Hr. Weber'),
        lesson('l-wed-3', linaId, 'wed', 'p-3', 'Kunst', 'At 1', 'Fr. Wolf', 'Malkittel mitnehmen'),
        lesson('l-wed-4', linaId, 'wed', 'p-4', 'Kunst', 'At 1', 'Fr. Wolf'),
        lesson('l-wed-5', linaId, 'wed', 'p-5', 'Deutsch', 'R204', 'Fr. Klein'),

        lesson('l-thu-1', linaId, 'thu', 'p-1', 'Mathe', 'R204', 'Fr. Becker'),
        lesson('l-thu-2', linaId, 'thu', 'p-2', 'Biologie', 'Bio 1', 'Fr. Schulz'),
        lesson('l-thu-3', linaId, 'thu', 'p-3', 'Deutsch', 'R204', 'Fr. Klein'),
        lesson('l-thu-4', linaId, 'thu', 'p-4', 'Geschichte', 'R110', 'Hr. Braun'),
        lesson('l-thu-5', linaId, 'thu', 'p-5', 'Religion', 'R105', 'Fr. Vogel'),
        lesson('l-thu-6', linaId, 'thu', 'p-6', 'AG Chor', 'Aula', 'Fr. Hoffmann'),

        lesson('l-fri-1', linaId, 'fri', 'p-1', 'Deutsch', 'R204', 'Fr. Klein'),
        lesson('l-fri-2', linaId, 'fri', 'p-2', 'Mathe', 'R204', 'Fr. Becker'),
        lesson('l-fri-3', linaId, 'fri', 'p-3', 'Englisch', 'R112', 'Hr. Weber'),
        lesson('l-fri-4', linaId, 'fri', 'p-4', 'Informatik', 'PC 1', 'Hr. Meyer'),
        lesson('l-fri-5', linaId, 'fri', 'p-5', 'Sport', 'Halle B', 'Hr. Koch'),

        // Finn (2b)
        lesson('f-mon-1', finnId, 'mon', 'p-1', 'Deutsch', 'E02', 'Fr. Richter'),
        lesson('f-mon-2', finnId, 'mon', 'p-2', 'Mathe', 'E02', 'Fr. Richter'),
        lesson('f-mon-3', finnId, 'mon', 'p-3', 'Sachunterricht', 'E02', 'Hr. Neumann'),
        lesson('f-mon-4', finnId, 'mon', 'p-4', 'Musik', 'Mu 1', 'Fr. Graf', 'Blockflöte mitbringen'),

        lesson('f-tue-1', finnId, 'tue', 'p-1', 'Mathe', 'E02', 'Fr. Richter'),
        lesson('f-tue-2', finnId, 'tue', 'p-2', 'Deutsch', 'E02', 'Fr. Richter'),
        lesson('f-tue-3', finnId, 'tue', 'p-3', 'Sport', 'Halle B', 'Hr. Lange', 'Turnbeutel einpacken'),
        lesson('f-tue-4', finnId, 'tue', 'p-4', 'Sport', 'Halle B', 'Hr. Lange'),

        lesson('f-wed-1', finnId, 'wed', 'p-1', 'Deutsch', 'E02', 'Fr. Richter'),
        lesson('f-wed-2', finnId, 'wed', 'p-2', 'Deutsch', 'E02', 'Fr. Richter'),
        lesson('f-wed-3', finnId, 'wed', 'p-3', 'Mathe', 'E02', 'Fr. Richter'),
        lesson('f-wed-4', finnId, 'wed', 'p-4', 'Kunst', 'E04', 'Fr. Peters'),

        lesson('f-thu-1', finnId, 'thu', 'p-1', 'Sachunterricht', 'E02', 'Hr. Neumann'),
        lesson('f-thu-2', finnId, 'thu', 'p-2', 'Mathe', 'E02', 'Fr. Richter'),
        lesson('f-thu-3', finnId, 'thu', 'p-3', 'Deutsch', 'E02', 'Fr. Richter'),
        lesson('f-thu-4', finnId, 'thu', 'p-4', 'Religion', 'E01', 'Fr. Vogel'),
        lesson('f-thu-5', finnId, 'thu', 'p-5', 'Lesen', 'Bib', 'Fr. Richter'),

        lesson('f-fri-1', finnId, 'fri', 'p-1', 'Mathe', 'E02', 'Fr. Richter'),
        lesson('f-fri-2', finnId, 'fri', 'p-2', 'Deutsch', 'E02', 'Fr. Richter'),
        lesson('f-fri-3', finnId, 'fri', 'p-3', 'Sachunterricht', 'E02', 'Hr. Neumann'),
        lesson('f-fri-4', finnId, 'fri', 'p-4', 'Sport', 'Halle B', 'Hr. Lange'),
    ];

    return { children, periods, lessons };
}
