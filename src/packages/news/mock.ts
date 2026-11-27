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

export const MOCK_BIBLE_VERSES: BibleVerse[] = [
    { text: 'Der Herr ist mein Hirte, mir wird nichts mangeln.', ref: 'Psalm 23,1' },
    { text: 'Alle Dinge sind möglich dem, der da glaubt.', ref: 'Markus 9,23' },
    {
        text: 'Befiehl dem Herrn deine Wege und hoffe auf ihn, er wird es wohlmachen.',
        ref: 'Psalm 37,5',
    },
];
