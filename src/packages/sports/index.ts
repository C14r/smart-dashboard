import { sportsSearchProvider } from '@/packages/sports/searchProvider';
import { SportsPackageSettings } from '@/packages/sports/PackageSettings';
import { SportsClub } from '@/packages/sports/widgets/SportsClub/SportsClub';
import { SportsClubSettings } from '@/packages/sports/widgets/SportsClub/SportsClubSettings';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const sportsPackageManifest: DashboardPackageManifest = {
    slug: 'sports',
    name: 'Sport & Vereine',
    icon: 'ph ph-trophy',
    description: 'Aktuelle Spielergebnisse, Tabellenstand, Formkurve und nächste Partien deines Lieblingsvereins.',
    origin: 'builtin',
    defaultSettings: {
        sports: {
            provider: 'OpenLigaDB / TheSportsDB',
            defaultClub: 'Borussia Dortmund',
            defaultLeague: 'auto',
            pollMin: 5,
            showForm: true,
        },
    },
    customDetailUiTypes: ['sports:club'],
    searchProvider: sportsSearchProvider,
    widgets: [
        {
            key: 'cat-sports-club',
            type: 'sports:club',
            pkg: 'sports',
            title: 'Lieblingsverein & Spielplan',
            description: 'Aktuelle Spielergebnisse, Live-Stand, Formkurve und nächstes Spiel',
            keywords: 'sport fussball bundesliga verein ergebnisse spielplan tabelle pokal',
            icon: 'ph-duotone ph-trophy',
            iconColor: 'text-amber-500',
            defaultSize: '2x2',
            availableSizes: ['2x1', '3x1', '2x2', '3x2', '2x3', '3x3'],
            detailLabel: 'Lieblingsverein',
            detailValue: 'Borussia Dortmund',
            sportLeague: 'auto',
            prodReady: true,
        },
    ],
    PackageSettings: SportsPackageSettings,
    widgetComponents: {
        'sports:club': SportsClub,
    },
    widgetSettingsComponents: {
        'sports:club': SportsClubSettings,
    },
};
