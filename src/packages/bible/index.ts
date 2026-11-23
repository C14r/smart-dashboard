import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { BiblePackageSettings } from '@/packages/bible/PackageSettings';
import { BibleBook } from '@/packages/bible/widgets/BibleBook/BibleBook';
import { BibleBookSettings } from '@/packages/bible/widgets/BibleBook/BibleBookSettings';
import { BibleDaily } from '@/packages/bible/widgets/BibleDaily/BibleDaily';
import { BibleDailySettings } from '@/packages/bible/widgets/BibleDaily/BibleDailySettings';
import { BibleFilter } from '@/packages/bible/widgets/BibleFilter/BibleFilter';
import { BibleFilterSettings } from '@/packages/bible/widgets/BibleFilter/BibleFilterSettings';
import { BibleVersePreview } from '@/packages/bible/widgets/BibleVerse/BibleVersePreview';
import { BibleVersePreviewSettings } from '@/packages/bible/widgets/BibleVerse/BibleVersePreviewSettings';

export const biblePackageManifest: DashboardPackageManifest = {
    slug: 'bible',
    name: 'Bibel',
    icon: 'ph ph-book-open',
    description: 'Tagesvers, Testament-Filter, Versvorschau und Bibelbücher.',
    defaultSettings: {
        bible: {
            defaultTranslation: 'Luther 2017',
            defaultTestament: 'all',
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'bible'),
    PackageSettings: BiblePackageSettings,
    widgetComponents: {
        'bible:daily': BibleDaily,
        'bible:filter': BibleFilter,
        'bible:verse': BibleVersePreview,
        'bible:book': BibleBook,
    },
    widgetSettingsComponents: {
        'bible:daily': BibleDailySettings,
        'bible:filter': BibleFilterSettings,
        'bible:verse': BibleVersePreviewSettings,
        'bible:book': BibleBookSettings,
    },
};
