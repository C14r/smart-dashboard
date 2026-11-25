import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { CorePackageSettings } from '@/packages/core/PackageSettings';
import { Back } from '@/packages/core/widgets/Back/Back';
import { Bookmark } from '@/packages/core/widgets/Bookmark/Bookmark';
import { BookmarkSettings } from '@/packages/core/widgets/Bookmark/BookmarkSettings';
import { Clock } from '@/packages/core/widgets/Clock/Clock';
import { ClockSettings } from '@/packages/core/widgets/Clock/ClockSettings';
import { Countdown } from '@/packages/core/widgets/Countdown/Countdown';
import { CountdownSettings } from '@/packages/core/widgets/Countdown/CountdownSettings';
import { DailyVerse } from '@/packages/core/widgets/DailyVerse/DailyVerse';
import { DashboardLink } from '@/packages/core/widgets/DashboardLink/DashboardLink';
import { DashboardLinkSettings } from '@/packages/core/widgets/DashboardLink/DashboardLinkSettings';
import { Empty } from '@/packages/core/widgets/Empty/Empty';
import { Notes } from '@/packages/core/widgets/Notes/Notes';
import { NotesSettings } from '@/packages/core/widgets/Notes/NotesSettings';
import { Recessed } from '@/packages/core/widgets/Recessed/Recessed';
import { SectionHeading } from '@/packages/core/widgets/SectionHeading/SectionHeading';
import { SettingsTile } from '@/packages/core/widgets/SettingsTile/SettingsTile';
import { Stopwatch } from '@/packages/core/widgets/Stopwatch/Stopwatch';
import { StopwatchSettings } from '@/packages/core/widgets/Stopwatch/StopwatchSettings';
import { ThemeTile } from '@/packages/core/widgets/ThemeTile/ThemeTile';
import { ThemeTileSettings } from '@/packages/core/widgets/ThemeTile/ThemeTileSettings';
import { Todo } from '@/packages/core/widgets/Todo/Todo';
import { TodoSettings } from '@/packages/core/widgets/Todo/TodoSettings';

export const corePackageManifest: DashboardPackageManifest = {
    slug: 'core',
    name: 'Kern',
    icon: 'ph ph-package',
    description: 'Basis-Paket für Uhr & Timer, To-Do-Liste & Notizen, Navigation und System-Kacheln.',
    defaultSettings: {
        clock: {
            showSeconds: true,
            format24h: true,
            defaultCountdownMin: 5,
            locale: 'de-DE',
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'core'),
    PackageSettings: CorePackageSettings,
    widgetComponents: {
        clock: Clock,
        bookmark: Bookmark,
        stopwatch: Stopwatch,
        countdown: Countdown,
        todo: Todo,
        notes: Notes,
        'daily-verse': DailyVerse,
        back: Back,
        dashboard: DashboardLink,
        settings: SettingsTile,
        theme: ThemeTile,
        empty: Empty,
        recessed: Recessed,
        section: SectionHeading,
    },
    widgetSettingsComponents: {
        clock: ClockSettings,
        bookmark: BookmarkSettings,
        stopwatch: StopwatchSettings,
        countdown: CountdownSettings,
        todo: TodoSettings,
        notes: NotesSettings,
        dashboard: DashboardLinkSettings,
        theme: ThemeTileSettings,
    },
};
