import { fetchJson, HttpApiError } from './http.ts';

export interface OpenMeteoPlace {
    name: string;
    latitude: number;
    longitude: number;
}

interface OpenMeteoGeoResponse {
    results?: OpenMeteoPlace[];
}

export interface OpenMeteoForecastResponse {
    current?: {
        temperature_2m?: number;
        apparent_temperature?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        wind_speed_10m?: number;
    };
    daily?: {
        time?: string[];
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_probability_max?: number[];
        uv_index_max?: number[];
        sunrise?: string[];
        sunset?: string[];
    };
}

export async function fetchOpenMeteoPlace(city: string): Promise<OpenMeteoPlace> {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        city,
    )}&count=1&language=de&format=json`;
    const geoJson = await fetchJson<OpenMeteoGeoResponse>(geoUrl, {
        timeoutMs: 7000,
        errorPrefix: 'Geocoding fehlgeschlagen',
    });
    const place = geoJson.results?.[0];
    if (!place) {
        throw new HttpApiError(404, `Standort "${city}" nicht gefunden`);
    }
    return place;
}

export async function fetchOpenMeteoForecast(
    latitude: number,
    longitude: number,
): Promise<OpenMeteoForecastResponse> {
    const forecastUrl =
        `https://api.open-meteo.com/v1/forecast` +
        `?latitude=${latitude}&longitude=${longitude}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset` +
        `&timezone=auto&forecast_days=4`;

    return fetchJson<OpenMeteoForecastResponse>(forecastUrl, {
        timeoutMs: 7000,
        errorPrefix: 'Wetter-API fehlgeschlagen',
    });
}
