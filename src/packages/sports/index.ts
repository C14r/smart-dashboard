import { DEFAULT_SETTINGS, WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { SportsPackageSettings } from '@/packages/sports/PackageSettings';
import { SportsClub } from '@/packages/sports/widgets/SportsClub/SportsClub';
import { SportsClubSettings } from '@/packages/sports/widgets/SportsClub/SportsClubSettings';

export const sportsPackageManifest: DashboardPackageManifest = {
    slug: 'sports',
    name: 'Sport & Vereine',
    icon: 'ph ph-trophy',
    description: 'Aktuelle Spielergebnisse, Tabellenstand, Formkurve und nächste Partien deines Lieblingsvereins.',
    defaultSettings: {
        sports: DEFAULT_SETTINGS.sports,
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'sports'),
    PackageSettings: SportsPackageSettings,
    widgetComponents: {
        'sports:club': SportsClub,
    },
    widgetSettingsComponents: {
        'sports:club': SportsClubSettings,
    },
};
