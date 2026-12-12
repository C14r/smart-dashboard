import type { DirectJump, SearchBang, ServiceCheck, TodoItem } from '@/types/dashboard';

export const MOCK_SEARCH_BANGS: SearchBang[] = [
    {
        prefix: '?g',
        aliases: ['google'],
        name: 'Google',
        icon: 'ph ph-magnifying-glass',
        urlTemplate: 'https://www.google.com/search?q={query}',
        baseUrl: 'https://www.google.com',
        hint: 'Websuche',
    },
    {
        prefix: '?ddg',
        aliases: ['duckduckgo'],
        name: 'DuckDuckGo',
        icon: 'ph ph-shield-check',
        urlTemplate: 'https://duckduckgo.com/?q={query}',
        baseUrl: 'https://duckduckgo.com',
        hint: 'Datenschutz-Suche',
    },
    {
        prefix: '?yt',
        aliases: ['youtube'],
        name: 'YouTube',
        icon: 'ph ph-youtube-logo',
        urlTemplate: 'https://www.youtube.com/results?search_query={query}',
        baseUrl: 'https://www.youtube.com',
        hint: 'Videosuche',
    },
    {
        prefix: '?gh',
        aliases: ['github'],
        name: 'GitHub',
        icon: 'ph ph-github-logo',
        urlTemplate: 'https://github.com/search?q={query}',
        baseUrl: 'https://github.com',
        hint: 'Repositories & Code',
    },
    {
        prefix: '?w',
        aliases: ['wiki', 'wikipedia'],
        name: 'Wikipedia',
        icon: 'ph ph-book-open',
        urlTemplate: 'https://de.wikipedia.org/w/index.php?search={query}',
        baseUrl: 'https://de.wikipedia.org',
        hint: 'Enzyklopädie (DE)',
    },
    {
        prefix: '?maps',
        aliases: ['osm'],
        name: 'OpenStreetMap',
        icon: 'ph ph-map-pin',
        urlTemplate: 'https://www.openstreetmap.org/search?query={query}',
        baseUrl: 'https://www.openstreetmap.org',
        hint: 'Karten & Orte',
    },
    {
        prefix: '?ecosia',
        name: 'Ecosia',
        icon: 'ph ph-leaf',
        urlTemplate: 'https://www.ecosia.org/search?q={query}',
        baseUrl: 'https://www.ecosia.org',
        hint: 'Nachhaltige Suche',
    },
    {
        prefix: '?sp',
        aliases: ['startpage'],
        name: 'Startpage',
        icon: 'ph ph-lock',
        urlTemplate: 'https://www.startpage.com/do/search?q={query}',
        baseUrl: 'https://www.startpage.com',
        hint: 'Anonyme Suche',
    },
];

export const MOCK_DIRECT_JUMPS: DirectJump[] = [
    {
        id: 'dj-nas',
        prefix: '!nas',
        aliases: ['synology'],
        title: 'Synology NAS',
        targetType: 'url',
        target: 'https://192.168.178.100:5001',
    },
    {
        id: 'dj-fritz',
        prefix: '!fritz',
        aliases: ['fritzbox', 'router'],
        title: 'FRITZ!Box',
        targetType: 'url',
        target: 'http://fritz.box',
    },
    {
        id: 'dj-docker',
        prefix: '!docker',
        aliases: ['containers', 'portainer'],
        title: 'Docker & Container',
        targetType: 'dashboard',
        target: 'docker',
    },
];

export const MOCK_TODO_ITEMS: TodoItem[] = [
    { id: 't-1', text: 'Backup-Logs prüfen', done: false },
    { id: 't-2', text: 'DNS-Eintrag aktualisieren', done: false },
    { id: 't-3', text: 'Hue Firmware-Update', done: true },
];

export const MOCK_SERVICES: ServiceCheck[] = [
    { name: 'Synology NAS', url: 'nas.home.arpa', online: true, latencyMs: 4 },
    { name: 'Pi-hole DNS', url: 'dns.home.arpa', online: true, latencyMs: 2 },
    { name: 'Web App', url: 'app.example.com', online: true, latencyMs: 28 },
];

export const MOCK_NETWORK_IP = {
    fallbackLocalIp: '192.168.178.42',
    publicWanIp: '84.142.19.108',
};
