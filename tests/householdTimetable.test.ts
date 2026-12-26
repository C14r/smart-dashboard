import { describe, expect, it } from 'vitest';
import {
    buildHouseholdSchoolSuggestions,
    parseHouseholdCommandInput,
} from '../src/packages/household/commands.ts';
import { householdSearchProvider } from '../src/packages/household/searchProvider.ts';
import {
    addTimetableBreak,
    addTimetableChild,
    addTimetablePeriod,
    buildDayTimelineForChild,
    createSampleTimetableData,
    isValidTimeRange,
    isValidTimeString,
    removeTimetableChild,
    removeTimetablePeriod,
    resolveChildLiveStatus,
    upsertTimetableLesson,
} from '../src/packages/household/timetableHelpers.ts';
import type { CommandActionContext, WidgetInstanceConfig } from '../src/types/dashboard.ts';

function makeTimetableWidget(
    overrides?: Partial<WidgetInstanceConfig>,
): WidgetInstanceConfig {
    return {
        id: 'w-timetable-1',
        type: 'household:timetable',
        screen: 'main',
        title: 'Stundenplan',
        icon: 'ph-duotone ph-graduation-cap',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '3x2',
        availableSizes: ['2x2', '3x2', '2x3', '3x3', '4x2', '5x2'],
        timetableData: createSampleTimetableData(),
        ...overrides,
    };
}

function makeCommandContext(widgetInstances: WidgetInstanceConfig[]): CommandActionContext {
    return {
        lang: 'de',
        activeScreen: 'main',
        screenOrder: ['main'],
        screensConfig: {
            main: {
                key: 'main',
                title: 'Start',
                icon: 'ph-house',
                description: '',
                tileSize: 120,
                gridGap: 14,
            },
        },
        darkMode: false,
        arrangeMode: false,
        widgetInstances,
        onSelectScreen: () => undefined,
        onOpenSettings: () => undefined,
        onOpenHistoryModal: () => undefined,
        onClearHistory: async () => undefined,
        onToggleDarkMode: () => undefined,
        onToggleArrangeMode: () => undefined,
        onToggleFullscreen: () => undefined,
        onRefreshDashboard: () => undefined,
        onFocusSearch: () => undefined,
    };
}

describe('household:timetable helpers & integrations', () => {
    it('validates HH:MM time strings and start < end ranges strictly', () => {
        expect(isValidTimeString('08:00')).toBe(true);
        expect(isValidTimeString('23:59')).toBe(true);
        expect(isValidTimeString('24:00')).toBe(false);
        expect(isValidTimeString('8:00')).toBe(false);
        expect(isValidTimeString('12:60')).toBe(false);

        expect(isValidTimeRange('08:00', '08:45')).toBe(true);
        expect(isValidTimeRange('09:00', '09:00')).toBe(false);
        expect(isValidTimeRange('10:00', '09:30')).toBe(false);
    });

    it('merges shared periods with different individual breaks per child in chronological order', () => {
        const sample = createSampleTimetableData();
        const lina = sample.children[0];
        const finn = sample.children[1];

        const linaTimeline = buildDayTimelineForChild(sample.periods, lina.breaks);
        const finnTimeline = buildDayTimelineForChild(sample.periods, finn.breaks);

        const linaBreaks = linaTimeline.filter((item) => item.kind === 'break');
        const finnBreaks = finnTimeline.filter((item) => item.kind === 'break');

        expect(linaBreaks.map((item) => item.breakItem.label)).toEqual([
            '1. Große Pause',
            '2. Große Pause',
        ]);
        expect(finnBreaks.map((item) => item.breakItem.label)).toEqual([
            'Frühstückspause',
            'Hofpause',
            'Mittagspause',
        ]);

        // Finn's Hofpause (10:35–10:50) appears right before period 4 (10:35–11:20)
        const finnHofpauseIndex = finnTimeline.findIndex(
            (item) => item.kind === 'break' && item.breakItem.label === 'Hofpause',
        );
        expect(finnHofpauseIndex).toBeGreaterThan(0);
        const nextItem = finnTimeline[finnHofpauseIndex + 1];
        expect(nextItem?.kind).toBe('period');
        if (nextItem?.kind === 'period') {
            expect(nextItem.period.id).toBe('p-4');
        }
    });

    it('resolves live status transitions (before, in_lesson, in_break, after, weekend)', () => {
        const sample = createSampleTimetableData();
        const lina = sample.children[0];
        const finn = sample.children[1];

        // Monday 2026-12-21
        const beforeSchool = new Date(2026, 11, 21, 7, 30);
        const linaBefore = resolveChildLiveStatus({
            child: lina,
            periods: sample.periods,
            lessons: sample.lessons,
            now: beforeSchool,
        });
        expect(linaBefore.state).toBe('before_school');
        expect(linaBefore.nextLesson?.subject).toBe('Mathe');

        const inLesson = new Date(2026, 11, 21, 8, 15);
        const linaActive = resolveChildLiveStatus({
            child: lina,
            periods: sample.periods,
            lessons: sample.lessons,
            now: inLesson,
        });
        expect(linaActive.state).toBe('in_lesson');
        expect(linaActive.currentLesson?.subject).toBe('Mathe');
        expect(linaActive.nextPeriod?.id).toBe('p-2');

        // At 10:40 on Monday: Lina is in period 4 (Deutsch), Finn is in his individual Hofpause!
        const staggeredTime = new Date(2026, 11, 21, 10, 40);
        const linaStatus = resolveChildLiveStatus({
            child: lina,
            periods: sample.periods,
            lessons: sample.lessons,
            now: staggeredTime,
        });
        const finnStatus = resolveChildLiveStatus({
            child: finn,
            periods: sample.periods,
            lessons: sample.lessons,
            now: staggeredTime,
        });
        expect(linaStatus.state).toBe('in_lesson');
        expect(linaStatus.currentLesson?.subject).toBe('Deutsch');
        expect(finnStatus.state).toBe('in_break');
        expect(finnStatus.currentBreak?.label).toBe('Hofpause');
        expect(finnStatus.nextLesson?.subject).toBe('Musik');

        // Monday after school
        const afterSchool = new Date(2026, 11, 21, 15, 0);
        expect(
            resolveChildLiveStatus({
                child: lina,
                periods: sample.periods,
                lessons: sample.lessons,
                now: afterSchool,
            }).state,
        ).toBe('after_school');

        // Saturday 2026-12-26
        const weekend = new Date(2026, 11, 26, 10, 0);
        expect(
            resolveChildLiveStatus({
                child: lina,
                periods: sample.periods,
                lessons: sample.lessons,
                now: weekend,
            }).state,
        ).toBe('no_school');
    });

    it('supports child, period, break, and lesson CRUD with cascading cleanup', () => {
        let data = addTimetableChild(
            { children: [], periods: [], lessons: [] },
            { name: 'Mira', className: '3c', color: 'violet' },
        );
        const childId = data.children[0].id;
        data = addTimetablePeriod(data, { label: '1.', startTime: '08:00', endTime: '08:45' });
        data = addTimetablePeriod(data, { label: '2.', startTime: '08:45', endTime: '09:30' });
        const period1Id = data.periods[0].id;
        const period2Id = data.periods[1].id;

        data = addTimetableBreak(data, childId, {
            label: 'Kurze Pause',
            startTime: '09:30',
            endTime: '09:45',
        });
        expect(data.children[0].breaks).toHaveLength(1);

        const lessons = upsertTimetableLesson(data.lessons, {
            childId,
            day: 'mon',
            periodId: period1Id,
            subject: 'Musik',
            room: 'M1',
            teacher: 'Fr. Lang',
            note: 'Heft mitbringen',
        });
        const lessonsWithSecond = upsertTimetableLesson(lessons, {
            childId,
            day: 'mon',
            periodId: period2Id,
            subject: 'Sport',
        });
        expect(lessonsWithSecond).toHaveLength(2);

        const afterRemovePeriod = removeTimetablePeriod(
            { ...data, lessons: lessonsWithSecond },
            period1Id,
        );
        expect(afterRemovePeriod.lessons).toHaveLength(1);
        expect(afterRemovePeriod.lessons[0].subject).toBe('Sport');

        const afterRemoveChild = removeTimetableChild(afterRemovePeriod, childId);
        expect(afterRemoveChild.children).toHaveLength(0);
        expect(afterRemoveChild.lessons).toHaveLength(0);
    });

    it('supports /household:school command suggestions and global search indexing', () => {
        const widget = makeTimetableWidget();
        const context = makeCommandContext([widget]);

        expect(parseHouseholdCommandInput('/household:school lina')).toEqual({
            kind: 'command',
            trigger: 'household:school',
            args: 'lina',
        });

        const mondayLessonTime = new Date(2026, 11, 21, 10, 40);
        const suggestions = buildHouseholdSchoolSuggestions({
            rawQuery: '/household:school',
            lang: 'de',
            commandContext: context,
            referenceDate: mondayLessonTime,
        });
        expect(suggestions).toHaveLength(2);
        expect(suggestions[0].title).toContain('Lina');
        expect(suggestions[0].meta).toContain('Deutsch');
        expect(suggestions[1].title).toContain('Finn');
        expect(suggestions[1].meta).toContain('Hofpause');

        const filteredSuggestions = buildHouseholdSchoolSuggestions({
            rawQuery: '/household:school finn',
            lang: 'de',
            commandContext: context,
            referenceDate: mondayLessonTime,
        });
        expect(filteredSuggestions).toHaveLength(1);
        expect(filteredSuggestions[0].title).toContain('Finn');

        const searchEntries = householdSearchProvider({
            lang: 'de',
            widgets: [widget],
            screensConfig: context.screensConfig,
            todos: [],
        });
        expect(searchEntries).toHaveLength(1);
        expect(searchEntries[0].widgetType).toBe('household:timetable');
        expect(searchEntries[0].searchText).toContain('lina');
        expect(searchEntries[0].searchText).toContain('mathe');
        expect(searchEntries[0].searchText).toContain('r204');
        expect(searchEntries[0].searchText).toContain('becker');
    });
});
