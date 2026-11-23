import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { WeatherPackageSettings } from '@/packages/weather/PackageSettings';
import { WeatherForecast } from '@/packages/weather/widgets/WeatherForecast/WeatherForecast';
import { WeatherForecastSettings } from '@/packages/weather/widgets/WeatherForecast/WeatherForecastSettings';

export const weatherPackageManifest: DashboardPackageManifest = {
    slug: 'weather',
    name: 'Wetter',
    icon: 'ph ph-cloud-sun',
    description: 'Aktuelle Temperatur, Wetterlage, Wind, Feuchte und 3-Tage-Vorschau.',
    defaultSettings: {
        weather: {
            provider: 'Open-Meteo',
            locationMode: 'auto',
            city: 'Münster',
            unit: 'C',
            pollMin: 15,
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'weather'),
    PackageSettings: WeatherPackageSettings,
    widgetComponents: {
        'weather:forecast': WeatherForecast,
    },
    widgetSettingsComponents: {
        'weather:forecast': WeatherForecastSettings,
    },
};
