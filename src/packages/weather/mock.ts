export interface WeatherForecastDay {
    day: string;
    icon: string;
    iconColorClass: string;
    minC: number;
    maxC: number;
    rainPct: number;
}

export const MOCK_WEATHER_DATA = {
    current: {
        condition: 'Leicht bewölkt',
        icon: 'ph-cloud-sun',
        iconColorClass: 'text-amber-500',
        tempC: 11,
        feelsLikeC: 9,
        minC: 6,
        maxC: 13,
        windKmh: 14,
        humidityPct: 72,
        rainPct: 15,
        uvIndex: 2.4,
        sunrise: '08:11',
        sunset: '16:23',
    },
    forecast: [
        {
            day: 'Mittwoch',
            icon: 'ph-cloud-rain',
            iconColorClass: 'text-sky-500',
            minC: 5,
            maxC: 10,
            rainPct: 70,
        },
        {
            day: 'Donnerstag',
            icon: 'ph-cloud-sun',
            iconColorClass: 'text-amber-500',
            minC: 4,
            maxC: 11,
            rainPct: 20,
        },
        {
            day: 'Freitag',
            icon: 'ph-sun',
            iconColorClass: 'text-amber-500',
            minC: 6,
            maxC: 14,
            rainPct: 5,
        },
    ] as WeatherForecastDay[],
};
