import type { BibleVerse, DirectJump, SearchBang, TodoItem } from '@/types/dashboard';

export const MOCK_SEARCH_BANGS: SearchBang[] = [
    { prefix: '?g', name: 'Google', icon: 'ph ph-magnifying-glass', urlTemplate: 'https://www.google.com/search?q={query}', hint: 'Websuche' },
    { prefix: '?ddg', name: 'DuckDuckGo', icon: 'ph ph-shield-check', urlTemplate: 'https://duckduckgo.com/?q={query}', hint: 'Datenschutz-Suche' },
    { prefix: '?yt', name: 'YouTube', icon: 'ph ph-youtube-logo', urlTemplate: 'https://www.youtube.com/results?search_query={query}', hint: 'Videosuche' },
    { prefix: '?gh', name: 'GitHub', icon: 'ph ph-github-logo', urlTemplate: 'https://github.com/search?q={query}', hint: 'Repositories & Code' },
    { prefix: '?w', name: 'Wikipedia', icon: 'ph ph-book-open', urlTemplate: 'https://de.wikipedia.org/w/index.php?search={query}', hint: 'Enzyklopädie (DE)' },
    { prefix: '?maps', name: 'OpenStreetMap', icon: 'ph ph-map-pin', urlTemplate: 'https://www.openstreetmap.org/search?query={query}', hint: 'Karten & Orte' },
    { prefix: '?ecosia', name: 'Ecosia', icon: 'ph ph-leaf', urlTemplate: 'https://www.ecosia.org/search?q={query}', hint: 'Nachhaltige Suche' },
    { prefix: '?sp', name: 'Startpage', icon: 'ph ph-lock', urlTemplate: 'https://www.startpage.com/do/search?q={query}', hint: 'Anonyme Suche' },
];

export const MOCK_DIRECT_JUMPS: DirectJump[] = [
    { id: 'dj-nas', prefix: '!nas', title: 'Synology NAS', targetType: 'url', target: 'https://192.168.178.100:5001' },
    { id: 'dj-fritz', prefix: '!fritz', title: 'FRITZ!Box', targetType: 'url', target: 'http://fritz.box' },
    { id: 'dj-net', prefix: '!net', title: 'Homelab & Netzwerk', targetType: 'dashboard', target: 'homelab' },
];

export const MOCK_TODO_ITEMS: TodoItem[] = [
    { id: 't-1', text: 'Backup-Logs prüfen', done: false },
    { id: 't-2', text: 'DNS-Eintrag aktualisieren', done: false },
    { id: 't-3', text: 'Hue Firmware-Update', done: true },
];

export const MOCK_BIBLE_VERSES: BibleVerse[] = [
    { text: 'Der Herr ist mein Hirte, mir wird nichts mangeln.', ref: 'Psalm 23,1' },
    { text: 'Alle Dinge sind möglich dem, der da glaubt.', ref: 'Markus 9,23' },
    {
        text: 'Befiehl dem Herrn deine Wege und hoffe auf ihn, er wird es wohlmachen.',
        ref: 'Psalm 37,5',
    },
];
