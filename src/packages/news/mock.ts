import rssFinanceImg from '@/assets/images/rss_finance_news_1794985461569.jpg';
import rssParliamentImg from '@/assets/images/rss_parliament_news_1794985461767.jpg';
import wikiArticleImg from '@/assets/images/wiki_article_today_1794985464110.jpg';
import type { BibleVerse } from '@/types/dashboard';

export interface MockHeiseArticle {
    category: string;
    time: string;
    title: string;
    summary: string;
    url: string;
}

export interface MockWeltArticle {
    id: string;
    category: string;
    time: string;
    title: string;
    summary: string;
    url: string;
    image?: string;
    imageAlt?: string;
    fallbackBadge?: string;
}

export const MOCK_HEISE_ARTICLES: MockHeiseArticle[] = [
    {
        category: 'Linux & Container',
        time: '11:18 Uhr',
        title: 'Docker Compose v2.31 bringt optimierte Watch-Modi für lokale Stacks',
        summary:
            'Neue Healthcheck-Optionen und schnelleres Bind-Mount-Syncing erleichtern lokale Entwicklungs- und Homelab-Setups.',
        url: 'https://www.heise.de',
    },
    {
        category: 'Netzwerk · DNS',
        time: '09:52 Uhr',
        title: 'DNS-over-HTTPS im Heimnetz: Latenzvergleich aktueller Resolver',
        summary:
            'Benchmarks zeigen geringe Verzögerungen bei lokalem Caching via Pi-hole und Unbound im eigenen Subnetz.',
        url: 'https://www.heise.de',
    },
    {
        category: 'Security',
        time: '08:30 Uhr',
        title: 'WireGuard-Tunnel auf Router-Hardware sauber segmentieren',
        summary:
            'Wie Heimnetz-Clients und IoT-Geräte über getrennte VLANs zuverlässig voneinander abgeschottet werden.',
        url: 'https://www.heise.de',
    },
];

export const MOCK_WELT_ARTICLES: MockWeltArticle[] = [
    {
        id: 'welt-1',
        category: 'Politik · Berlin',
        time: '10:07 Uhr',
        title: 'Haushaltsberatungen im Bundestag gehen in die entscheidende Woche',
        summary:
            'Nach intensiven Verhandlungen im Ausschuss stehen die Prioritäten für Infrastruktur und Digitalisierung fest.',
        url: 'https://www.welt.de',
        image: rssParliamentImg,
        imageAlt: 'Bundestag Berlin am Abend',
    },
    {
        id: 'welt-2',
        category: 'Wirtschaft · Frankfurt',
        time: '09:11 Uhr',
        title: 'Leitindex startet freundlich: Exportwerte stützen den Handelstag',
        summary:
            'Günstige Vorgaben aus Übersee und stabile Konjunkturdaten sorgen am Morgen für Zuversicht auf dem Parkett.',
        url: 'https://www.welt.de',
        image: rssFinanceImg,
        imageAlt: 'Bankenviertel Frankfurt am Main',
    },
    {
        id: 'welt-3',
        category: 'Fußball · Länderspiel',
        time: '08:44 Uhr',
        title: 'Nationalelf bereitet sich im Trainingslager auf das Wochenende vor',
        summary:
            'Taktische Umstellungen im Mittelfeld stehen im Fokus der letzten Einheit vor dem Abflug.',
        url: 'https://www.welt.de',
        fallbackBadge: 'Sport · Bundesliga',
    },
];

export const MOCK_WIKI_ARTICLE = {
    defaultSlug: 'Astrolabium',
    title: 'Das Astrolabium',
    summary:
        'Historisches scheibenförmiges Rechen- und Messinstrument zur Bestimmung von Sternpositionen und Uhrzeit.',
    image: wikiArticleImg,
    imageAlt: 'Historisches Astrolabium',
};

export const MOCK_WIKI_POTD = {
    de: {
        title: 'Astrolabium und Sternenkarte',
        description:
            'Historisches astronomisches Messinstrument zur Bestimmung von Gestirnskoordinaten im Sonnenuntergang.',
        imageUrl: wikiArticleImg,
        pageUrl: 'https://commons.wikimedia.org/wiki/Commons:Picture_of_the_day',
        credit: 'Wikimedia Commons',
        license: 'CC BY-SA 4.0',
    },
    en: {
        title: 'Astrolabe & Celestial Sphere',
        description:
            'Historical astronomical inclinometer used to measure celestial altitudes and local time.',
        imageUrl: wikiArticleImg,
        pageUrl: 'https://commons.wikimedia.org/wiki/Commons:Picture_of_the_day',
        credit: 'Wikimedia Commons',
        license: 'CC BY-SA 4.0',
    },
};

export const MOCK_WIKI_ONTHISDAY = {
    de: {
        dateLabel: '29. November',
        items: [
            {
                year: 1947,
                text: 'Die Generalversammlung der Vereinten Nationen beschließt den Teilungsplan für Palästina.',
                articleTitle: 'UN-Teilungsplan für Palästina',
                articleUrl: 'https://de.wikipedia.org/wiki/UN-Teilungsplan_f%C3%BCr_Pal%C3%A4stina',
            },
            {
                year: 1929,
                text: 'Richard E. Byrd gelingt als erstem Menschen ein Überflug des Südpols im Flugzeug.',
                articleTitle: 'Richard Evelyn Byrd',
                articleUrl: 'https://de.wikipedia.org/wiki/Richard_Evelyn_Byrd',
            },
            {
                year: 1972,
                text: 'Atari veröffentlicht Pong, eines der ersten kommerziell erfolgreichen Videospiele.',
                articleTitle: 'Pong',
                articleUrl: 'https://de.wikipedia.org/wiki/Pong',
            },
        ],
    },
    en: {
        dateLabel: 'November 29',
        items: [
            {
                year: 1972,
                text: 'Atari releases Pong, the first commercially successful video game.',
                articleTitle: 'Pong',
                articleUrl: 'https://en.wikipedia.org/wiki/Pong',
            },
            {
                year: 1929,
                text: 'Admiral Richard E. Byrd becomes the first person to fly over the South Pole.',
                articleTitle: 'Richard E. Byrd',
                articleUrl: 'https://en.wikipedia.org/wiki/Richard_E._Byrd',
            },
            {
                year: 1947,
                text: 'The United Nations General Assembly adopts Resolution 181 recommending a partition plan.',
                articleTitle: 'United Nations Partition Plan',
                articleUrl:
                    'https://en.wikipedia.org/wiki/United_Nations_Partition_Plan_for_Palestine',
            },
        ],
    },
};

export const MOCK_WIKI_MOSTREAD = {
    de: [
        {
            rank: 1,
            title: 'James-Webb-Weltraumteleskop',
            views: 142800,
            description: 'Infrarot-Weltraumteleskop',
            url: 'https://de.wikipedia.org/wiki/James-Webb-Weltraumteleskop',
        },
        {
            rank: 2,
            title: 'Münster',
            views: 98420,
            description: 'Kreisfreie Stadt in Nordrhein-Westfalen',
            url: 'https://de.wikipedia.org/wiki/M%C3%BCnster',
        },
        {
            rank: 3,
            title: 'Quantentechnologie',
            views: 64150,
            description: 'Nutzung quantenmechanischer Effekte',
            url: 'https://de.wikipedia.org/wiki/Quantentechnologie',
        },
        {
            rank: 4,
            title: 'Borussia Dortmund',
            views: 51900,
            description: 'Sportverein aus Dortmund',
            url: 'https://de.wikipedia.org/wiki/Borussia_Dortmund',
        },
    ],
    en: [
        {
            rank: 1,
            title: 'James Webb Space Telescope',
            views: 412600,
            description: 'Space telescope launched in 2021',
            url: 'https://en.wikipedia.org/wiki/James_Webb_Space_Telescope',
        },
        {
            rank: 2,
            title: 'Astrolabe',
            views: 195300,
            description: 'Historical astronomical instrument',
            url: 'https://en.wikipedia.org/wiki/Astrolabe',
        },
        {
            rank: 3,
            title: 'Linux kernel',
            views: 128400,
            description: 'Unix-like operating system kernel',
            url: 'https://en.wikipedia.org/wiki/Linux_kernel',
        },
        {
            rank: 4,
            title: 'Solar eclipse',
            views: 87450,
            description: 'Astronomical phenomenon',
            url: 'https://en.wikipedia.org/wiki/Solar_eclipse',
        },
    ],
};

export const MOCK_WIKI_NEWS = {
    de: [
        {
            id: 'mock-news-1',
            story: 'Internationale Forschungsgruppen veröffentlichen neue Aufnahmen tiefer Galaxienhaufen mit dem Weltraumteleskop.',
            leadTitle: 'James-Webb-Weltraumteleskop',
            leadUrl: 'https://de.wikipedia.org/wiki/James-Webb-Weltraumteleskop',
        },
        {
            id: 'mock-news-2',
            story: 'In mehreren europäischen Städten starten neue Ausbauprojekte für den regionalen Schienen- und Nahverkehr.',
            leadTitle: 'Schienenverkehr in Deutschland',
            leadUrl: 'https://de.wikipedia.org/wiki/Schienenverkehr_in_Deutschland',
        },
        {
            id: 'mock-news-3',
            story: 'Die Bundesliga geht mit richtungsweisenden Partien an der Tabellenspitze in den nächsten Spieltag.',
            leadTitle: 'Fußball-Bundesliga',
            leadUrl: 'https://de.wikipedia.org/wiki/Fu%C3%9Fball-Bundesliga',
        },
    ],
    en: [
        {
            id: 'mock-news-en-1',
            story: 'Astronomers release high-resolution infrared observations of distant galaxy clusters.',
            leadTitle: 'James Webb Space Telescope',
            leadUrl: 'https://en.wikipedia.org/wiki/James_Webb_Space_Telescope',
        },
        {
            id: 'mock-news-en-2',
            story: 'European transit agencies announce expanded cross-border rail timetables for the winter season.',
            leadTitle: 'Rail transport in Europe',
            leadUrl: 'https://en.wikipedia.org/wiki/Rail_transport_in_Europe',
        },
        {
            id: 'mock-news-en-3',
            story: 'Major domestic football leagues enter a decisive stretch ahead of the winter break.',
            leadTitle: 'Bundesliga',
            leadUrl: 'https://en.wikipedia.org/wiki/Bundesliga',
        },
    ],
};

export const MOCK_BIBLE_VERSES: BibleVerse[] = [
    { text: 'Der Herr ist mein Hirte, mir wird nichts mangeln.', ref: 'Psalm 23,1' },
    { text: 'Alle Dinge sind möglich dem, der da glaubt.', ref: 'Markus 9,23' },
    {
        text: 'Befiehl dem Herrn deine Wege und hoffe auf ihn, er wird es wohlmachen.',
        ref: 'Psalm 37,5',
    },
];

export interface MockDailyJoke {
    category: 'Programming' | 'Misc' | 'Pun' | 'Spooky' | 'Christmas' | 'Dark';
    type: 'single' | 'twopart';
    joke?: string;
    setup?: string;
    delivery?: string;
    safe: boolean;
}

export interface MockDailyQuote {
    text: string;
    author: string;
}

export const MOCK_DAILY_JOKES: Record<'de' | 'en', MockDailyJoke[]> = {
    de: [
        {
            category: 'Programming',
            type: 'twopart',
            setup: 'Was macht ein Entwickler, wenn er müde ist?',
            delivery: 'Er legt sich schlafen – und hofft auf keinen Timeout.',
            safe: true,
        },
        {
            category: 'Programming',
            type: 'single',
            joke: 'Es gibt 10 Arten von Menschen: Diejenigen, die Binärzahlen verstehen, und diejenigen, die es nicht tun.',
            safe: true,
        },
        {
            category: 'Pun',
            type: 'twopart',
            setup: 'Was sitzt auf einem Baum und ruft „Aha“?',
            delivery: 'Ein Uhu mit Sprachfehler.',
            safe: true,
        },
        {
            category: 'Misc',
            type: 'twopart',
            setup: 'Warum können Seeräuber keinen Kreis berechnen?',
            delivery: 'Weil sie Pi raten.',
            safe: true,
        },
        {
            category: 'Spooky',
            type: 'twopart',
            setup: 'Warum haben Geister so schlechte Chancen beim Lügen?',
            delivery: 'Man durchschaut sie sofort.',
            safe: true,
        },
        {
            category: 'Christmas',
            type: 'twopart',
            setup: 'Was macht der Weihnachtsmann, wenn er seinen Schlitten nicht findet?',
            delivery: 'Er schaut erst mal im Rentier-Navi nach.',
            safe: true,
        },
        {
            category: 'Dark',
            type: 'twopart',
            setup: 'Mein Arzt meinte, ich soll aufhören, Selbstgespräche zu führen.',
            delivery: 'Aber wir zwei sind uns da noch nicht einig.',
            safe: false,
        },
    ],
    en: [
        {
            category: 'Programming',
            type: 'single',
            joke: 'A SQL query walks into a bar, walks up to two tables and asks: "May I join you?"',
            safe: true,
        },
        {
            category: 'Programming',
            type: 'twopart',
            setup: 'Why do programmers prefer dark mode?',
            delivery: 'Because light attracts bugs.',
            safe: true,
        },
        {
            category: 'Pun',
            type: 'twopart',
            setup: 'I told my wife she was drawing her eyebrows too high.',
            delivery: 'She looked surprised.',
            safe: true,
        },
        {
            category: 'Misc',
            type: 'twopart',
            setup: 'Why do scientists not trust atoms?',
            delivery: 'Because they make up everything.',
            safe: true,
        },
        {
            category: 'Spooky',
            type: 'twopart',
            setup: 'Why did the ghost go into the elevator?',
            delivery: 'To lift its spirits.',
            safe: true,
        },
        {
            category: 'Christmas',
            type: 'twopart',
            setup: 'What do elves learn in school?',
            delivery: 'The elf-abet.',
            safe: true,
        },
        {
            category: 'Dark',
            type: 'twopart',
            setup: 'Why do cemeteries have fences around them?',
            delivery: 'Because people are dying to get in.',
            safe: false,
        },
    ],
};

export const MOCK_DAILY_QUOTES: Record<'de' | 'en', MockDailyQuote[]> = {
    de: [
        {
            text: 'Wer immer tut, was er schon kann, bleibt immer das, was er schon ist.',
            author: 'Henry Ford',
        },
        {
            text: 'Der Weg entsteht beim Gehen.',
            author: 'Franz Kafka',
        },
        {
            text: 'Phantasie ist wichtiger als Wissen, denn Wissen ist begrenzt.',
            author: 'Albert Einstein',
        },
        {
            text: 'Auch aus Steinen, die einem in den Weg gelegt werden, kann man Schönes bauen.',
            author: 'Johann Wolfgang von Goethe',
        },
    ],
    en: [
        {
            text: 'Simplicity is prerequisite for reliability.',
            author: 'Edsger W. Dijkstra',
        },
        {
            text: 'The secret of getting ahead is getting started.',
            author: 'Mark Twain',
        },
        {
            text: 'In the middle of difficulty lies opportunity.',
            author: 'Albert Einstein',
        },
        {
            text: 'The best way to predict the future is to invent it.',
            author: 'Alan Kay',
        },
    ],
};
