export interface WeatherForecastDay {
    day: string;
    icon: string;
    iconColorClass: string;
    minC: number;
    maxC: number;
}

export const MOCK_WEATHER_DATA = {
    current: {
        condition: 'Leicht bewölkt',
        icon: 'ph-cloud-sun',
        iconColorClass: 'text-amber-500',
        tempC: 11,
        minC: 6,
        maxC: 13,
        windKmh: 14,
        humidityPct: 72,
        rainPct: 15,
    },
    forecast: [
        { day: 'Mittwoch', icon: 'ph-cloud-rain', iconColorClass: 'text-sky-500', minC: 5, maxC: 10 },
        { day: 'Donnerstag', icon: 'ph-cloud-sun', iconColorClass: 'text-amber-500', minC: 4, maxC: 11 },
        { day: 'Freitag', icon: 'ph-sun', iconColorClass: 'text-amber-500', minC: 6, maxC: 14 },
    ] as WeatherForecastDay[],
};
