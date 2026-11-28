import { weatherSearchProvider } from '@/packages/weather/searchProvider';
import { WeatherPackageSettings } from '@/packages/weather/PackageSettings';
import { WeatherForecast } from '@/packages/weather/widgets/WeatherForecast/WeatherForecast';
import { WeatherForecastSettings } from '@/packages/weather/widgets/WeatherForecast/WeatherForecastSettings';
import { CARD_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const weatherPackageManifest: DashboardPackageManifest = {
    slug: 'weather',
    name: 'Wetter',
    icon: 'ph ph-cloud-sun',
    description: 'Aktuelle Temperatur, Wetterlage, Wind, Feuchte und 3-Tage-Vorschau.',
    origin: 'builtin',
    defaultSettings: {
        weather: {
            provider: 'Open-Meteo',
            locationMode: 'auto',
            city: 'Münster',
            unit: 'C',
            pollMin: 15,
        },
    },
    customDetailUiTypes: ['weather:forecast'],
    searchProvider: weatherSearchProvider,
    widgets: [
        {
            key: 'cat-weather',
            type: 'weather:forecast',
            pkg: 'weather',
            title: 'Wetter & Vorhersage',
            description: 'Aktuelle Temperatur, Wetterlage und 3-Tage-Vorschau',
            keywords: 'weather wetter temperatur klima vorhersage regen sonne',
            icon: 'ph-duotone ph-cloud-sun',
            iconColor: 'text-sky-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Standort-Override',
            detailValue: '',
            prodReady: true,
        },
    ],
    PackageSettings: WeatherPackageSettings,
    widgetComponents: {
        'weather:forecast': WeatherForecast,
    },
    widgetSettingsComponents: {
        'weather:forecast': WeatherForecastSettings,
    },
};
