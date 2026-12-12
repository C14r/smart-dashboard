import { serverCache, type CacheLoadResult } from '../cache.ts';
import {
    fetchOpenMeteoForecast,
    fetchOpenMeteoPlace,
    type OpenMeteoForecastResponse,
    type OpenMeteoPlace,
} from '../providers/weather.ts';
import { resolveGeoIp } from './geoipService.ts';

const GEOCODE_TTL_MS = 6 * 60 * 60 * 1000;
const FORECAST_TTL_MS = 10 * 60 * 1000;

export interface WeatherForecastPayload {
    city: string;
    locationSource: 'auto-ip' | 'manual';
    current: {
        condition: string;
        icon: string;
        iconColorClass: string;
        tempC: number;
        feelsLikeC: number;
        minC: number;
        maxC: number;
        windKmh: number;
        humidityPct: number;
        rainPct: number;
        uvIndex: number;
        sunrise: string;
        sunset: string;
    };
    forecast: Array<{
        day: string;
        icon: string;
        iconColorClass: string;
        minC: number;
        maxC: number;
        rainPct: number;
    }>;
}

function mapWmoCode(code: number): {
    condition: string;
    icon: string;
    iconColorClass: string;
} {
    if (code === 0) {
        return { condition: 'Sonnig', icon: 'ph-sun', iconColorClass: 'text-amber-500' };
    }
    if (code === 1 || code === 2) {
        return {
            condition: 'Leicht bewölkt',
            icon: 'ph-cloud-sun',
            iconColorClass: 'text-amber-500',
        };
    }
    if (code === 3) {
        return {
            condition: 'Bewölkt',
            icon: 'ph-cloud',
            iconColorClass: 'text-slate-400',
        };
    }
    if (code === 45 || code === 48) {
        return {
            condition: 'Neblig',
            icon: 'ph-cloud-fog',
            iconColorClass: 'text-slate-400',
        };
    }
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
        return {
            condition: 'Regen',
            icon: 'ph-cloud-rain',
            iconColorClass: 'text-sky-500',
        };
    }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
        return {
            condition: 'Schnee',
            icon: 'ph-cloud-snow',
            iconColorClass: 'text-sky-400',
        };
    }
    if (code >= 95) {
        return {
            condition: 'Gewitter',
            icon: 'ph-cloud-lightning',
            iconColorClass: 'text-amber-500',
        };
    }
    return {
        condition: 'Wechselhaft',
        icon: 'ph-cloud-sun',
        iconColorClass: 'text-sky-500',
    };
}

function formatGermanWeekday(isoDate: string): string {
    const date = new Date(`${isoDate}T12:00:00Z`);
    if (Number.isNaN(date.getTime())) {
        return isoDate;
    }
    return date.toLocaleDateString('de-DE', { weekday: 'long' });
}

function extractClockHm(isoDateTime?: string): string {
    if (!isoDateTime) {
        return '--:--';
    }
    const match = /T(\d{2}:\d{2})/.exec(isoDateTime);
    return match ? match[1] : '--:--';
}

function normalizeForecastResponse(weatherJson: OpenMeteoForecastResponse) {
    const currentCode = weatherJson.current?.weather_code ?? 2;
    const currentMeta = mapWmoCode(currentCode);
    const dailyTimes = weatherJson.daily?.time ?? [];
    const dailyCodes = weatherJson.daily?.weather_code ?? [];
    const dailyMax = weatherJson.daily?.temperature_2m_max ?? [];
    const dailyMin = weatherJson.daily?.temperature_2m_min ?? [];
    const dailyRain = weatherJson.daily?.precipitation_probability_max ?? [];
    const dailyUv = weatherJson.daily?.uv_index_max ?? [];
    const dailySunrise = weatherJson.daily?.sunrise ?? [];
    const dailySunset = weatherJson.daily?.sunset ?? [];

    const forecast = [1, 2, 3]
        .filter((index) => dailyTimes[index] !== undefined)
        .map((index) => {
            const meta = mapWmoCode(dailyCodes[index] ?? 2);
            return {
                day: formatGermanWeekday(dailyTimes[index]),
                icon: meta.icon,
                iconColorClass: meta.iconColorClass,
                minC: Math.round(dailyMin[index] ?? 0),
                maxC: Math.round(dailyMax[index] ?? 0),
                rainPct: Math.round(dailyRain[index] ?? 0),
            };
        });

    const temporaryC = Math.round(weatherJson.current?.temperature_2m ?? 0);
    const feelsLikeC = Math.round(
        weatherJson.current?.apparent_temperature ?? weatherJson.current?.temperature_2m ?? 0,
    );
    const rawUv = dailyUv[0] ?? 0;

    return {
        current: {
            condition: currentMeta.condition,
            icon: currentMeta.icon,
            iconColorClass: currentMeta.iconColorClass,
            tempC: temporaryC,
            feelsLikeC,
            minC: Math.round(dailyMin[0] ?? weatherJson.current?.temperature_2m ?? 0),
            maxC: Math.round(dailyMax[0] ?? weatherJson.current?.temperature_2m ?? 0),
            windKmh: Math.round(weatherJson.current?.wind_speed_10m ?? 0),
            humidityPct: Math.round(weatherJson.current?.relative_humidity_2m ?? 0),
            rainPct: Math.round(dailyRain[0] ?? 0),
            uvIndex: Math.round(rawUv * 10) / 10,
            sunrise: extractClockHm(dailySunrise[0]),
            sunset: extractClockHm(dailySunset[0]),
        },
        forecast,
    };
}

export async function getWeatherForecast(parameters: {
    mode: 'auto' | 'manual';
    city: string;
    clientPublicIp: string | null;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<WeatherForecastPayload>> {
    let resolvedCity = parameters.city.trim().slice(0, 80) || 'Münster';
    let latitude: number | null = null;
    let longitude: number | null = null;
    let locationSource: 'auto-ip' | 'manual' = 'manual';

    if (parameters.mode === 'auto') {
        const { data: geo } = await resolveGeoIp(parameters.clientPublicIp, {
            forceRefresh: parameters.forceRefresh,
        });
        if (geo.latitude !== null && geo.longitude !== null) {
            latitude = geo.latitude;
            longitude = geo.longitude;
            resolvedCity = geo.city && geo.city !== 'Unbekannt' ? geo.city : resolvedCity;
            locationSource = 'auto-ip';
        } else if (geo.city && geo.city !== 'Unbekannt') {
            resolvedCity = geo.city;
            locationSource = 'auto-ip';
        }
    }

    if (latitude === null || longitude === null) {
        const placeKey = `weather:place:${resolvedCity.toLowerCase()}`;
        const { data: place } = await serverCache.getOrLoad<OpenMeteoPlace>(
            placeKey,
            {
                ttlMs: GEOCODE_TTL_MS,
                forceRefresh: parameters.forceRefresh,
            },
            () => fetchOpenMeteoPlace(resolvedCity),
        );
        latitude = place.latitude;
        longitude = place.longitude;
        resolvedCity = place.name;
    }

    const coordKey = `weather:forecast:${latitude.toFixed(2)},${longitude.toFixed(2)}`;
    const { data: normalized, hit } = await serverCache.getOrLoad(
        coordKey,
        {
            ttlMs: FORECAST_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            const raw = await fetchOpenMeteoForecast(latitude, longitude);
            return normalizeForecastResponse(raw);
        },
    );

    return {
        hit,
        data: {
            city: resolvedCity,
            locationSource,
            current: normalized.current,
            forecast: normalized.forecast,
        },
    };
}
