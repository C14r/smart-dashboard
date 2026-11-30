import { MOCK_WEATHER_DATA, type WeatherForecastDay } from '@/packages/weather/mock';
import { requestWidgetEndpoint } from '@/services/widgetClient';

export interface WeatherForecastPayload {
    city: string;
    locationSource?: 'auto-ip' | 'manual';
    current: {
        condition: string;
        icon?: string;
        iconColorClass?: string;
        tempC: number;
        feelsLikeC?: number;
        minC: number;
        maxC: number;
        windKmh: number;
        humidityPct: number;
        rainPct: number;
        uvIndex?: number;
        sunrise?: string;
        sunset?: string;
    };
    forecast: WeatherForecastDay[];
}

export function fetchWeatherForecast(
    params: { mode: 'auto' | 'manual'; city: string; provider: string },
    signal?: AbortSignal,
): Promise<WeatherForecastPayload> {
    return requestWidgetEndpoint<WeatherForecastPayload>({
        endpoint: '/api/weather/forecast',
        query: {
            mode: params.mode,
            city: params.city,
            provider: params.provider,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => ({
            city: params.city,
            locationSource: params.mode === 'auto' ? 'auto-ip' : 'manual',
            current: { ...MOCK_WEATHER_DATA.current },
            forecast: MOCK_WEATHER_DATA.forecast.map((d) => ({ ...d })),
        }),
    });
}
