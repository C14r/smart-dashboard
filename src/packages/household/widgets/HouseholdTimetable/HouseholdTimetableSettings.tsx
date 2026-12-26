import React, { useMemo, useState } from 'react';
import { useI18n } from '@/i18n';
import { resolveHouseholdAccentPresentation } from '@/packages/household/householdColors';
import {
    TIMETABLE_CHILD_COLOR_CYCLE,
    TIMETABLE_MAX_BREAKS_PER_CHILD,
    TIMETABLE_MAX_CHILDREN,
    TIMETABLE_MAX_CLASS_LENGTH,
    TIMETABLE_MAX_LABEL_LENGTH,
    TIMETABLE_MAX_NAME_LENGTH,
    TIMETABLE_MAX_PERIODS,
    addTimetableBreak,
    addTimetableChild,
    addTimetablePeriod,
    createSampleTimetableData,
    isValidTimeRange,
    normalizeTimetableData,
    removeTimetableBreak,
    removeTimetableChild,
    removeTimetablePeriod,
    updateTimetableBreak,
    updateTimetableChild,
    updateTimetablePeriod,
} from '@/packages/household/timetableHelpers';
import type { TimetableData, WidgetSettingsProps } from '@/types/dashboard';

export const HouseholdTimetableSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const data = useMemo<TimetableData>(
        () => normalizeTimetableData(widget.timetableData),
        [widget.timetableData],
    );

    // Child add/edit
    const [newChildName, setNewChildName] = useState('');
    const [newChildClass, setNewChildClass] = useState('');
    const [newChildColor, setNewChildColor] = useState<string>(
        TIMETABLE_CHILD_COLOR_CYCLE[data.children.length % TIMETABLE_CHILD_COLOR_CYCLE.length],
    );
    const [editingChildId, setEditingChildId] = useState<string | null>(null);
    const [editChildName, setEditChildName] = useState('');
    const [editChildClass, setEditChildClass] = useState('');
    const [confirmDeleteChildId, setConfirmDeleteChildId] = useState<string | null>(null);

    // Shared period add/edit
    const [newPeriodLabel, setNewPeriodLabel] = useState('');
    const [newPeriodStart, setNewPeriodStart] = useState('13:15');
    const [newPeriodEnd, setNewPeriodEnd] = useState('14:00');
    const [periodError, setPeriodError] = useState(false);
    const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
    const [editPeriodLabel, setEditPeriodLabel] = useState('');
    const [editPeriodStart, setEditPeriodStart] = useState('');
    const [editPeriodEnd, setEditPeriodEnd] = useState('');
    const [editPeriodError, setEditPeriodError] = useState(false);

    // Individual breaks per child add/edit
    const [selectedBreakChildId, setSelectedBreakChildId] = useState<string>(
        data.children[0]?.id ?? '',
    );
    const [newBreakLabel, setNewBreakLabel] = useState('');
    const [newBreakStart, setNewBreakStart] = useState('11:20');
    const [newBreakEnd, setNewBreakEnd] = useState('11:35');
    const [breakError, setBreakError] = useState(false);
    const [editingBreakId, setEditingBreakId] = useState<string | null>(null);
    const [editBreakLabel, setEditBreakLabel] = useState('');
    const [editBreakStart, setEditBreakStart] = useState('');
    const [editBreakEnd, setEditBreakEnd] = useState('');
    const [editBreakError, setEditBreakError] = useState(false);

    // Sample / clear confirmation
    const [confirmLoadSample, setConfirmLoadSample] = useState(false);
    const [confirmClearAll, setConfirmClearAll] = useState(false);

    const activeBreakChild = useMemo(
        () =>
            data.children.find((child) => child.id === selectedBreakChildId) ??
            data.children[0] ??
            null,
        [data.children, selectedBreakChildId],
    );

    const commitData = (nextData: TimetableData) => {
        onUpdateWidget({ timetableData: nextData });
    };

    const handleAddChild = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!newChildName.trim()) {
            return;
        }
        const nextData = addTimetableChild(data, {
            name: newChildName,
            className: newChildClass,
            color: newChildColor,
        });
        commitData(nextData);
        setNewChildName('');
        setNewChildClass('');
        setNewChildColor(
            TIMETABLE_CHILD_COLOR_CYCLE[
                nextData.children.length % TIMETABLE_CHILD_COLOR_CYCLE.length
            ],
        );
        if (!selectedBreakChildId && nextData.children.length > 0) {
            setSelectedBreakChildId(nextData.children[0].id);
        }
    };

    const startEditChild = (id: string, name: string, className?: string) => {
        setEditingChildId(id);
        setEditChildName(name);
        setEditChildClass(className ?? '');
    };

    const handleSaveEditChild = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editingChildId || !editChildName.trim()) {
            return;
        }
        commitData(
            updateTimetableChild(data, editingChildId, {
                name: editChildName,
                className: editChildClass,
            }),
        );
        setEditingChildId(null);
    };

    const handleDeleteChild = (childId: string) => {
        if (confirmDeleteChildId !== childId) {
            setConfirmDeleteChildId(childId);
            return;
        }
        commitData(removeTimetableChild(data, childId));
        setConfirmDeleteChildId(null);
        if (editingChildId === childId) {
            setEditingChildId(null);
        }
    };

    const handleAddPeriod = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!newPeriodLabel.trim() || !isValidTimeRange(newPeriodStart, newPeriodEnd)) {
            setPeriodError(true);
            return;
        }
        setPeriodError(false);
        commitData(
            addTimetablePeriod(data, {
                label: newPeriodLabel,
                startTime: newPeriodStart,
                endTime: newPeriodEnd,
            }),
        );
        setNewPeriodLabel('');
    };

    const startEditPeriod = (id: string, label: string, startTime: string, endTime: string) => {
        setEditingPeriodId(id);
        setEditPeriodLabel(label);
        setEditPeriodStart(startTime);
        setEditPeriodEnd(endTime);
        setEditPeriodError(false);
    };

    const handleSaveEditPeriod = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (
            !editingPeriodId ||
            !editPeriodLabel.trim() ||
            !isValidTimeRange(editPeriodStart, editPeriodEnd)
        ) {
            setEditPeriodError(true);
            return;
        }
        commitData(
            updateTimetablePeriod(data, editingPeriodId, {
                label: editPeriodLabel,
                startTime: editPeriodStart,
                endTime: editPeriodEnd,
            }),
        );
        setEditingPeriodId(null);
        setEditPeriodError(false);
    };

    const handleAddBreak = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!activeBreakChild) {
            return;
        }
        if (!newBreakLabel.trim() || !isValidTimeRange(newBreakStart, newBreakEnd)) {
            setBreakError(true);
            return;
        }
        setBreakError(false);
        commitData(
            addTimetableBreak(data, activeBreakChild.id, {
                label: newBreakLabel,
                startTime: newBreakStart,
                endTime: newBreakEnd,
            }),
        );
        setNewBreakLabel('');
    };

    const startEditBreak = (id: string, label: string, startTime: string, endTime: string) => {
        setEditingBreakId(id);
        setEditBreakLabel(label);
        setEditBreakStart(startTime);
        setEditBreakEnd(endTime);
        setEditBreakError(false);
    };

    const handleSaveEditBreak = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (
            !activeBreakChild ||
            !editingBreakId ||
            !editBreakLabel.trim() ||
            !isValidTimeRange(editBreakStart, editBreakEnd)
        ) {
            setEditBreakError(true);
            return;
        }
        commitData(
            updateTimetableBreak(data, activeBreakChild.id, editingBreakId, {
                label: editBreakLabel,
                startTime: editBreakStart,
                endTime: editBreakEnd,
            }),
        );
        setEditingBreakId(null);
        setEditBreakError(false);
    };

    const handleLoadSample = () => {
        const hasExisting =
            data.children.length > 0 || data.periods.length > 0 || data.lessons.length > 0;
        if (hasExisting && !confirmLoadSample) {
            setConfirmLoadSample(true);
            return;
        }
        const sample = createSampleTimetableData();
        commitData(sample);
        setSelectedBreakChildId(sample.children[0]?.id ?? '');
        setConfirmLoadSample(false);
        setEditingChildId(null);
        setEditingPeriodId(null);
        setEditingBreakId(null);
    };

    const handleClearAll = () => {
        if (!confirmClearAll) {
            setConfirmClearAll(true);
            return;
        }
        commitData({ children: [], periods: [], lessons: [] });
        setSelectedBreakChildId('');
        setConfirmClearAll(false);
        setEditingChildId(null);
        setEditingPeriodId(null);
        setEditingBreakId(null);
    };

    return (
        <div className="space-y-4">
            {/* Children */}
            <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {t('packages.household.timetableChildrenLabel')}
                    </label>
                    <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                        {data.children.length}/{TIMETABLE_MAX_CHILDREN}
                    </span>
                </div>

                {data.children.length > 0 && (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                        {data.children.map((child) => {
                            const accent = resolveHouseholdAccentPresentation(child.color);
                            const isConfirming = confirmDeleteChildId === child.id;
                            const isEditing = editingChildId === child.id;

                            if (isEditing) {
                                return (
                                    <form
                                        key={child.id}
                                        onSubmit={handleSaveEditChild}
                                        className="grid grid-cols-12 gap-1.5 py-1.5"
                                    >
                                        <input
                                            type="text"
                                            required
                                            maxLength={TIMETABLE_MAX_NAME_LENGTH}
                                            value={editChildName}
                                            onChange={(event) =>
                                                setEditChildName(event.target.value)
                                            }
                                            aria-label={t(
                                                'packages.household.timetableChildNamePlaceholder',
                                            )}
                                            className="col-span-5 px-2 py-1 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800 focus:outline-none"
                                        />
                                        <input
                                            type="text"
                                            maxLength={TIMETABLE_MAX_CLASS_LENGTH}
                                            value={editChildClass}
                                            onChange={(event) =>
                                                setEditChildClass(event.target.value)
                                            }
                                            placeholder={t(
                                                'packages.household.timetableChildClassPlaceholder',
                                            )}
                                            aria-label={t(
                                                'packages.household.timetableChildClassPlaceholder',
                                            )}
                                            className="col-span-3 px-2 py-1 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800 focus:outline-none"
                                        />
                                        <button
                                            type="submit"
                                            disabled={!editChildName.trim()}
                                            className="col-span-2 px-1.5 py-1 text-[11px] font-medium rounded bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 disabled:opacity-40 cursor-pointer"
                                        >
                                            {t('common.save')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setEditingChildId(null)}
                                            className="col-span-2 px-1.5 py-1 text-[11px] rounded border border-neutral-300 dark:border-neutral-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                                        >
                                            {t('common.cancel')}
                                        </button>
                                    </form>
                                );
                            }

                            return (
                                <div
                                    key={child.id}
                                    className="flex items-center justify-between gap-2 py-1.5"
                                >
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                        <span
                                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${accent.dotClassName}`}
                                            aria-hidden="true"
                                        ></span>
                                        <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                                            {child.name}
                                        </span>
                                        {child.className && (
                                            <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                                                · {child.className}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <select
                                            value={child.color ?? 'sky'}
                                            onChange={(event) =>
                                                commitData(
                                                    updateTimetableChild(data, child.id, {
                                                        color: event.target.value,
                                                    }),
                                                )
                                            }
                                            aria-label={t(
                                                'packages.household.timetableChildColorAria',
                                                { name: child.name },
                                            )}
                                            className="px-1.5 py-0.5 text-[10px] rounded border border-neutral-300 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none"
                                        >
                                            {TIMETABLE_CHILD_COLOR_CYCLE.map((family) => (
                                                <option key={family} value={family}>
                                                    {family}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                startEditChild(
                                                    child.id,
                                                    child.name,
                                                    child.className,
                                                )
                                            }
                                            aria-label={t(
                                                'packages.household.timetableEditChildAria',
                                                { name: child.name },
                                            )}
                                            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer px-0.5"
                                        >
                                            <i className="ph ph-pencil-simple text-xs"></i>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteChild(child.id)}
                                            onBlur={() => setConfirmDeleteChildId(null)}
                                            className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer whitespace-nowrap"
                                        >
                                            {isConfirming
                                                ? t('common.confirmDelete')
                                                : t('common.delete')}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {data.children.length < TIMETABLE_MAX_CHILDREN && (
                    <form onSubmit={handleAddChild} className="grid grid-cols-12 gap-1.5">
                        <input
                            type="text"
                            maxLength={TIMETABLE_MAX_NAME_LENGTH}
                            value={newChildName}
                            onChange={(event) => setNewChildName(event.target.value)}
                            placeholder={t('packages.household.timetableChildNamePlaceholder')}
                            aria-label={t('packages.household.timetableChildNamePlaceholder')}
                            className="col-span-5 px-2.5 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                        <input
                            type="text"
                            maxLength={TIMETABLE_MAX_CLASS_LENGTH}
                            value={newChildClass}
                            onChange={(event) => setNewChildClass(event.target.value)}
                            placeholder={t('packages.household.timetableChildClassPlaceholder')}
                            aria-label={t('packages.household.timetableChildClassPlaceholder')}
                            className="col-span-3 px-2 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                        <select
                            value={newChildColor}
                            onChange={(event) => setNewChildColor(event.target.value)}
                            aria-label={t('packages.household.timetableNewChildColorAria')}
                            className="col-span-2 px-1.5 py-1.5 text-[11px] rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none"
                        >
                            {TIMETABLE_CHILD_COLOR_CYCLE.map((family) => (
                                <option key={family} value={family}>
                                    {family}
                                </option>
                            ))}
                        </select>
                        <button
                            type="submit"
                            disabled={!newChildName.trim()}
                            className="col-span-2 px-2 py-1.5 text-xs font-medium rounded-md bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 disabled:opacity-40 cursor-pointer"
                        >
                            {t('common.add')}
                        </button>
                    </form>
                )}
            </div>

            {/* Shared Period Grid */}
            <div className="space-y-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {t('packages.household.timetablePeriodsLabel')}
                    </label>
                    <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                        {data.periods.length}/{TIMETABLE_MAX_PERIODS}
                    </span>
                </div>

                {data.periods.length > 0 && (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                        {data.periods.map((period) => {
                            if (editingPeriodId === period.id) {
                                return (
                                    <form
                                        key={period.id}
                                        onSubmit={handleSaveEditPeriod}
                                        className="py-1.5 space-y-1"
                                    >
                                        <div className="grid grid-cols-12 gap-1">
                                            <input
                                                type="text"
                                                required
                                                maxLength={TIMETABLE_MAX_LABEL_LENGTH}
                                                value={editPeriodLabel}
                                                onChange={(event) => {
                                                    setEditPeriodError(false);
                                                    setEditPeriodLabel(event.target.value);
                                                }}
                                                aria-label={t(
                                                    'packages.household.timetablePeriodLabelPlaceholder',
                                                )}
                                                className="col-span-3 px-1.5 py-1 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800 focus:outline-none"
                                            />
                                            <input
                                                type="time"
                                                value={editPeriodStart}
                                                onChange={(event) => {
                                                    setEditPeriodError(false);
                                                    setEditPeriodStart(event.target.value);
                                                }}
                                                aria-label={t(
                                                    'packages.household.timetableStartTimeAria',
                                                )}
                                                className="col-span-3 px-1 py-1 text-[11px] tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800 focus:outline-none"
                                            />
                                            <input
                                                type="time"
                                                value={editPeriodEnd}
                                                onChange={(event) => {
                                                    setEditPeriodError(false);
                                                    setEditPeriodEnd(event.target.value);
                                                }}
                                                aria-label={t(
                                                    'packages.household.timetableEndTimeAria',
                                                )}
                                                className="col-span-3 px-1 py-1 text-[11px] tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800 focus:outline-none"
                                            />
                                            <button
                                                type="submit"
                                                className="col-span-2 px-1 py-1 text-[11px] font-medium rounded bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 cursor-pointer"
                                            >
                                                {t('common.save')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditingPeriodId(null)}
                                                aria-label={t('common.cancel')}
                                                className="col-span-1 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                            >
                                                <i className="ph ph-x text-xs"></i>
                                            </button>
                                        </div>
                                        {editPeriodError && (
                                            <p className="text-[11px] text-red-600 dark:text-red-400">
                                                {t('packages.household.timetableTimeRangeError')}
                                            </p>
                                        )}
                                    </form>
                                );
                            }

                            return (
                                <div
                                    key={period.id}
                                    className="flex items-center justify-between gap-2 py-1 text-xs"
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                                            {period.label}
                                        </span>
                                        <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                            {period.startTime}–{period.endTime}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                startEditPeriod(
                                                    period.id,
                                                    period.label,
                                                    period.startTime,
                                                    period.endTime,
                                                )
                                            }
                                            aria-label={t(
                                                'packages.household.timetableEditPeriodAria',
                                                { label: period.label },
                                            )}
                                            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer px-1"
                                        >
                                            <i className="ph ph-pencil-simple text-xs"></i>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                commitData(removeTimetablePeriod(data, period.id))
                                            }
                                            aria-label={t('common.delete')}
                                            className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer px-1"
                                        >
                                            <i className="ph ph-trash text-xs"></i>
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {data.periods.length < TIMETABLE_MAX_PERIODS && (
                    <form onSubmit={handleAddPeriod} className="space-y-1">
                        <div className="grid grid-cols-12 gap-1.5">
                            <input
                                type="text"
                                maxLength={TIMETABLE_MAX_LABEL_LENGTH}
                                value={newPeriodLabel}
                                onChange={(event) => {
                                    setPeriodError(false);
                                    setNewPeriodLabel(event.target.value);
                                }}
                                placeholder={t('packages.household.timetablePeriodLabelPlaceholder')}
                                aria-label={t('packages.household.timetablePeriodLabelPlaceholder')}
                                className="col-span-4 px-2 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none"
                            />
                            <input
                                type="time"
                                value={newPeriodStart}
                                onChange={(event) => {
                                    setPeriodError(false);
                                    setNewPeriodStart(event.target.value);
                                }}
                                aria-label={t('packages.household.timetableStartTimeAria')}
                                className="col-span-3 px-1.5 py-1.5 text-xs tabular-nums rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none"
                            />
                            <input
                                type="time"
                                value={newPeriodEnd}
                                onChange={(event) => {
                                    setPeriodError(false);
                                    setNewPeriodEnd(event.target.value);
                                }}
                                aria-label={t('packages.household.timetableEndTimeAria')}
                                className="col-span-3 px-1.5 py-1.5 text-xs tabular-nums rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={!newPeriodLabel.trim()}
                                className="col-span-2 px-2 py-1.5 text-xs font-medium rounded-md bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 disabled:opacity-40 cursor-pointer"
                            >
                                {t('common.add')}
                            </button>
                        </div>
                        {periodError && (
                            <p className="text-[11px] text-red-600 dark:text-red-400">
                                {t('packages.household.timetableTimeRangeError')}
                            </p>
                        )}
                    </form>
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('packages.household.timetablePeriodsDesc')}
                </p>
            </div>

            {/* Individual Breaks per Child */}
            {data.children.length > 0 && activeBreakChild && (
                <div className="space-y-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                            {t('packages.household.timetableBreaksLabel')}
                        </label>
                        <select
                            value={activeBreakChild.id}
                            onChange={(event) => {
                                setBreakError(false);
                                setEditingBreakId(null);
                                setSelectedBreakChildId(event.target.value);
                            }}
                            aria-label={t('packages.household.timetableBreakChildSelectAria')}
                            className="px-2 py-1 text-xs rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none"
                        >
                            {data.children.map((child) => (
                                <option key={child.id} value={child.id}>
                                    {child.name}
                                    {child.className ? ` (${child.className})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>

                    {activeBreakChild.breaks.length > 0 ? (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            {activeBreakChild.breaks.map((brk) => {
                                if (editingBreakId === brk.id) {
                                    return (
                                        <form
                                            key={brk.id}
                                            onSubmit={handleSaveEditBreak}
                                            className="py-1.5 space-y-1"
                                        >
                                            <div className="grid grid-cols-12 gap-1">
                                                <input
                                                    type="text"
                                                    required
                                                    maxLength={TIMETABLE_MAX_LABEL_LENGTH}
                                                    value={editBreakLabel}
                                                    onChange={(event) => {
                                                        setEditBreakError(false);
                                                        setEditBreakLabel(event.target.value);
                                                    }}
                                                    aria-label={t(
                                                        'packages.household.timetableBreakLabelPlaceholder',
                                                    )}
                                                    className="col-span-3 px-1.5 py-1 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800 focus:outline-none"
                                                />
                                                <input
                                                    type="time"
                                                    value={editBreakStart}
                                                    onChange={(event) => {
                                                        setEditBreakError(false);
                                                        setEditBreakStart(event.target.value);
                                                    }}
                                                    aria-label={t(
                                                        'packages.household.timetableStartTimeAria',
                                                    )}
                                                    className="col-span-3 px-1 py-1 text-[11px] tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800 focus:outline-none"
                                                />
                                                <input
                                                    type="time"
                                                    value={editBreakEnd}
                                                    onChange={(event) => {
                                                        setEditBreakError(false);
                                                        setEditBreakEnd(event.target.value);
                                                    }}
                                                    aria-label={t(
                                                        'packages.household.timetableEndTimeAria',
                                                    )}
                                                    className="col-span-3 px-1 py-1 text-[11px] tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800 focus:outline-none"
                                                />
                                                <button
                                                    type="submit"
                                                    className="col-span-2 px-1 py-1 text-[11px] font-medium rounded bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 cursor-pointer"
                                                >
                                                    {t('common.save')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingBreakId(null)}
                                                    aria-label={t('common.cancel')}
                                                    className="col-span-1 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                                >
                                                    <i className="ph ph-x text-xs"></i>
                                                </button>
                                            </div>
                                            {editBreakError && (
                                                <p className="text-[11px] text-red-600 dark:text-red-400">
                                                    {t('packages.household.timetableTimeRangeError')}
                                                </p>
                                            )}
                                        </form>
                                    );
                                }

                                return (
                                    <div
                                        key={brk.id}
                                        className="flex items-center justify-between gap-2 py-1 text-xs"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <i className="ph ph-coffee text-xs text-slate-400 shrink-0"></i>
                                            <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                                                {brk.label}
                                            </span>
                                            <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                                {brk.startTime}–{brk.endTime}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    startEditBreak(
                                                        brk.id,
                                                        brk.label,
                                                        brk.startTime,
                                                        brk.endTime,
                                                    )
                                                }
                                                aria-label={t(
                                                    'packages.household.timetableEditBreakAria',
                                                    { label: brk.label },
                                                )}
                                                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer px-1"
                                            >
                                                <i className="ph ph-pencil-simple text-xs"></i>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    commitData(
                                                        removeTimetableBreak(
                                                            data,
                                                            activeBreakChild.id,
                                                            brk.id,
                                                        ),
                                                    )
                                                }
                                                aria-label={t('common.delete')}
                                                className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer px-1"
                                            >
                                                <i className="ph ph-trash text-xs"></i>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('packages.household.timetableNoBreaksHint')}
                        </p>
                    )}

                    {activeBreakChild.breaks.length < TIMETABLE_MAX_BREAKS_PER_CHILD && (
                        <form onSubmit={handleAddBreak} className="space-y-1">
                            <div className="grid grid-cols-12 gap-1.5">
                                <input
                                    type="text"
                                    maxLength={TIMETABLE_MAX_LABEL_LENGTH}
                                    value={newBreakLabel}
                                    onChange={(event) => {
                                        setBreakError(false);
                                        setNewBreakLabel(event.target.value);
                                    }}
                                    placeholder={t(
                                        'packages.household.timetableBreakLabelPlaceholder',
                                    )}
                                    aria-label={t(
                                        'packages.household.timetableBreakLabelPlaceholder',
                                    )}
                                    className="col-span-4 px-2 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none"
                                />
                                <input
                                    type="time"
                                    value={newBreakStart}
                                    onChange={(event) => {
                                        setBreakError(false);
                                        setNewBreakStart(event.target.value);
                                    }}
                                    aria-label={t('packages.household.timetableStartTimeAria')}
                                    className="col-span-3 px-1.5 py-1.5 text-xs tabular-nums rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none"
                                />
                                <input
                                    type="time"
                                    value={newBreakEnd}
                                    onChange={(event) => {
                                        setBreakError(false);
                                        setNewBreakEnd(event.target.value);
                                    }}
                                    aria-label={t('packages.household.timetableEndTimeAria')}
                                    className="col-span-3 px-1.5 py-1.5 text-xs tabular-nums rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 focus:outline-none"
                                />
                                <button
                                    type="submit"
                                    disabled={!newBreakLabel.trim()}
                                    className="col-span-2 px-2 py-1.5 text-xs font-medium rounded-md bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 disabled:opacity-40 cursor-pointer"
                                >
                                    {t('common.add')}
                                </button>
                            </div>
                            {breakError && (
                                <p className="text-[11px] text-red-600 dark:text-red-400">
                                    {t('packages.household.timetableTimeRangeError')}
                                </p>
                            )}
                        </form>
                    )}
                </div>
            )}

            {/* Footer stats + sample / clear actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {t('packages.household.timetableSettingsStats', {
                        children: data.children.length,
                        periods: data.periods.length,
                        lessons: data.lessons.length,
                    })}
                </span>
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={handleLoadSample}
                        onBlur={() => setConfirmLoadSample(false)}
                        className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                        {confirmLoadSample
                            ? t('packages.household.timetableConfirmLoadSample')
                            : t('packages.household.timetableLoadSampleBtn')}
                    </button>
                    {(data.children.length > 0 ||
                        data.periods.length > 0 ||
                        data.lessons.length > 0) && (
                        <button
                            type="button"
                            onClick={handleClearAll}
                            onBlur={() => setConfirmClearAll(false)}
                            className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                            {confirmClearAll
                                ? t('common.confirmDelete')
                                : t('packages.household.wasteDeleteAllLink')}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
