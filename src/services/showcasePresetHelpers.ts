import { COMPACT_SIZES, DEMO_WALLPAPER_URL } from '@/services/constants';
import type {
    DashboardPackageManifest,
    ScreenConfig,
    ScreenKey,
    TileSize,
    TodoItem,
    WidgetCatalogItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export const SHOWCASE_MAIN_TITLE = 'Widget-Showcase';
export const SHOWCASE_MAIN_DESCRIPTION =
    'Übersicht aller Widget-Dashboards nach Paketen mit sämtlichen Kachelgrößen und Demo-Daten';

const SHOWCASE_COLOR_ROTATION = [
    'text-accent-500',
    'text-sky-500',
    'text-emerald-500',
    'text-amber-500',
    'text-violet-500',
    'text-rose-500',
    'text-indigo-500',
    'text-teal-500',
    'text-orange-500',
    'text-cyan-500',
] as const;

const PACKAGE_ACCENT_COLORS: Record<string, string> = {
    core: 'text-accent-500',
    hue: 'text-amber-500',
    fritzbox: 'text-red-500',
    weather: 'text-sky-500',
    news: 'text-blue-500',
    docker: 'text-sky-500',
    finance: 'text-emerald-500',
    sports: 'text-orange-500',
    calendar: 'text-violet-500',
    household: 'text-teal-500',
    mail: 'text-indigo-500',
    shop: 'text-pink-500',
};

export const SHOWCASE_TODO_ITEMS: TodoItem[] = [
    { id: 'sc-t1', text: 'Alle Kachelgrößen im Showcase prüfen', done: false },
    { id: 'sc-t2', text: 'Hell- & Dunkelmodus testen', done: true },
    { id: 'sc-t3', text: 'Tailwind-Farben & Glas-Effekt vergleichen', done: false },
    { id: 'sc-t4', text: 'Mobile Ansicht im Raster kontrollieren', done: false },
];

export function buildShowcaseScreenKey(packageSlug: string, widgetType: string): string {
    const cleanSlug = packageSlug.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    const cleanType = widgetType.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    return `show-${cleanSlug}-${cleanType}`.slice(0, 64);
}

function stripIconWeight(iconClass: string): string {
    const parts = iconClass.trim().split(/\s+/);
    const iconName = parts.find(
        (part) => part.startsWith('ph-') && !/^ph-(duotone|bold|fill|light|thin)$/.test(part),
    );
    return iconName || 'ph-squares-four';
}

function normalizeSectionIcon(iconClass: string): string {
    const clean = iconClass.trim();
    if (/^(ph|ph-duotone|ph-bold|ph-fill|ph-light|ph-thin)\s+/.test(clean)) {
        return clean;
    }
    return `ph-duotone ${clean || 'ph-squares-four'}`;
}

function formatOffsetIsoDate(daysOffset: number): string {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + daysOffset);
    return date.toISOString().slice(0, 10);
}

function pickColor(index: number, fallbackColor: string): string {
    if (index === 0 && fallbackColor) {
        return fallbackColor;
    }
    return SHOWCASE_COLOR_ROTATION[index % SHOWCASE_COLOR_ROTATION.length];
}

function applyShowcaseDemoVariant(
    baseWidget: WidgetInstanceConfig,
    item: WidgetCatalogItem,
    size: TileSize,
    sizeIndex: number,
): WidgetInstanceConfig {
    const color = pickColor(sizeIndex, item.iconColor);
    const next: WidgetInstanceConfig = {
        ...baseWidget,
        iconColor: color,
    };

    switch (item.type) {
        case 'clock': {
            const zones = [
                { city: 'Berlin', tz: 'Europe/Berlin' },
                { city: 'New York', tz: 'America/New_York' },
                { city: 'Tokio', tz: 'Asia/Tokyo' },
                { city: 'London', tz: 'Europe/London' },
                { city: 'Sydney', tz: 'Australia/Sydney' },
            ];
            const entry = zones[sizeIndex % zones.length];
            next.title = `${entry.city} (${size})`;
            next.detailLabel = 'Zeitzone';
            next.detailValue = entry.tz;
            return next;
        }

        case 'stopwatch': {
            const labels = ['Sprint', 'Fokus', 'Workout', 'Kochen'];
            const icons = [
                'ph-duotone ph-timer',
                'ph-duotone ph-stopwatch',
                'ph-duotone ph-flag-checkered',
                'ph-duotone ph-hourglass-medium',
            ];
            next.title = `${labels[sizeIndex % labels.length]} (${size})`;
            next.icon = icons[sizeIndex % icons.length];
            return next;
        }

        case 'countdown': {
            const presets = [
                { label: 'Tee', min: 3 },
                { label: 'Kurzpause', min: 5 },
                { label: 'Focus', min: 15 },
                { label: 'Pomodoro', min: 25 },
            ];
            const preset = presets[sizeIndex % presets.length];
            next.title = `${preset.label} · ${preset.min}m (${size})`;
            next.countdownMin = preset.min;
            return next;
        }

        case 'todo': {
            const subtitles = ['Showcase', 'Homelab', 'Release', 'Alltag'];
            next.title = `Aufgaben (${size})`;
            next.subtitle = subtitles[sizeIndex % subtitles.length];
            return next;
        }

        case 'notes': {
            const notes = [
                '- **2x1 Notiz**: Kurzcheck am Morgen\n- Docker-Logs prüfen',
                '### 1x2 Spickzettel\n- `Ctrl+K` Suche\n- `?gh` GitHub\n- `!docker` Docker',
                '- **Backup** heute 22:00 Uhr\n- TLS-Zertifikate gültig\n- Smart-Home Szenen aktualisieren',
                '### Homelab Kurzbefehle\n`docker compose up -d --build` · `docker stats --no-stream` · `systemctl status`',
                '### Wochenplanung\n- [x] Dashboard-Backup anlegen\n- [ ] DNS-Cache auf Pi-hole leeren\n- [ ] FRITZ!OS Update prüfen',
                '### Notizen im Hochformat (2x3)\n1. **Theme**: System / Hell / Dunkel\n2. **Farben**: Tailwind-Palette aktiv\n3. **Icons**: Alle Phosphor-Icons durchsuchbar',
                '### Architektur-Notiz (3x3)\nAlle Kachelgrößen sind auf einem Dashboard sichtbar:\n- Kompakte Kacheln (`2x1`, `1x2`)\n- Quadratische Standard-Ansicht (`2x2`)\n- Breite & hohe Markdown-Ansichten (`3x2`, `2x3`, `3x3`)',
            ];
            next.title = `Notizen (${size})`;
            next.noteContent = notes[sizeIndex % notes.length];
            return next;
        }

        case 'bookmark': {
            const bookmarks = [
                {
                    title: 'GitHub',
                    sub: 'github.com',
                    url: 'https://github.com',
                    icon: 'ph-duotone ph-github-logo',
                    check: true,
                },
                {
                    title: 'Portainer',
                    sub: 'Docker UI',
                    url: 'https://portainer.io',
                    icon: 'ph-duotone ph-cube',
                    check: true,
                },
                {
                    title: 'Tagesschau',
                    sub: 'Nachrichten',
                    url: 'https://www.tagesschau.de',
                    icon: 'ph-duotone ph-newspaper',
                    check: false,
                },
                {
                    title: 'OpenStreetMap',
                    sub: 'Karten',
                    url: 'https://www.openstreetmap.org',
                    icon: 'ph-duotone ph-map-pin',
                    check: true,
                },
            ];
            const bm = bookmarks[sizeIndex % bookmarks.length];
            next.title = `${bm.title} (${size})`;
            next.subtitle = bm.sub;
            next.icon = bm.icon;
            next.detailLabel = 'Ziel-URL';
            next.detailValue = bm.url;
            next.config = { statusCheck: bm.check, checkIntervalSec: 60 };
            return next;
        }

        case 'dashboard': {
            const targets = [
                { title: 'Übersicht', target: 'main', icon: 'ph-duotone ph-house', solid: false },
                {
                    title: 'Wetter',
                    target: buildShowcaseScreenKey('weather', 'weather:forecast'),
                    icon: 'ph-duotone ph-cloud-sun',
                    solid: true,
                },
                {
                    title: 'RSS-News',
                    target: buildShowcaseScreenKey('news', 'news:rss'),
                    icon: 'ph-duotone ph-rss',
                    solid: false,
                },
                {
                    title: 'FRITZ!Box',
                    target: buildShowcaseScreenKey('fritzbox', 'fritzbox:status'),
                    icon: 'ph-duotone ph-broadcast',
                    solid: true,
                },
            ];
            const entry = targets[sizeIndex % targets.length];
            next.title = `${entry.title} (${size})`;
            next.icon = entry.icon;
            next.detailLabel = 'Ziel-Dashboard';
            next.detailValue = entry.target;
            if (entry.solid) {
                next.accent = 'solid';
            }
            return next;
        }

        case 'search-trigger': {
            const triggers = [
                { title: `Suche (${size})`, prefix: '', icon: 'ph-duotone ph-magnifying-glass' },
                {
                    title: `GitHub ?gh (${size})`,
                    prefix: '?gh ',
                    icon: 'ph-duotone ph-github-logo',
                },
                { title: `Wiki ?w (${size})`, prefix: '?w ', icon: 'ph-duotone ph-book-open' },
                { title: `Befehl / (${size})`, prefix: '/', icon: 'ph-duotone ph-terminal-window' },
            ];
            const entry = triggers[sizeIndex % triggers.length];
            next.title = entry.title;
            next.detailValue = entry.prefix;
            next.icon = entry.icon;
            return next;
        }

        case 'custom-api': {
            const apis = [
                {
                    title: `Münster Temp (${size})`,
                    url: 'https://api.open-meteo.com/v1/forecast?latitude=51.96&longitude=7.63&current=temperature_2m,relative_humidity_2m',
                    template: '{{current.temperature_2m}} °C',
                    secondary: '{{current.relative_humidity_2m}} % rF',
                    icon: 'ph-duotone ph-thermometer',
                },
                {
                    title: `EUR / USD (${size})`,
                    url: 'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,CHF',
                    template: '{{rates.USD}} USD',
                    secondary: '{{rates.CHF}} CHF',
                    icon: 'ph-duotone ph-currency-eur',
                },
                {
                    title: `Wind Berlin (${size})`,
                    url: 'https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=wind_speed_10m,temperature_2m',
                    template: '{{current.wind_speed_10m}} km/h',
                    secondary: '{{current.temperature_2m}} °C',
                    icon: 'ph-duotone ph-wind',
                },
                {
                    title: `Münster Regen (${size})`,
                    url: 'https://api.open-meteo.com/v1/forecast?latitude=51.96&longitude=7.63&current=precipitation,cloud_cover',
                    template: '{{current.precipitation}} mm',
                    secondary: '{{current.cloud_cover}} % Bewölkung',
                    icon: 'ph-duotone ph-cloud-rain',
                },
                {
                    title: `EUR / GBP (${size})`,
                    url: 'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=GBP,JPY',
                    template: '{{rates.GBP}} GBP',
                    secondary: '{{rates.JPY}} JPY',
                    icon: 'ph-duotone ph-chart-line',
                },
                {
                    title: `Zürich Wetter (${size})`,
                    url: 'https://api.open-meteo.com/v1/forecast?latitude=47.37&longitude=8.54&current=temperature_2m,surface_pressure',
                    template: '{{current.temperature_2m}} °C',
                    secondary: '{{current.surface_pressure}} hPa',
                    icon: 'ph-duotone ph-brackets-curly',
                },
            ];
            const api = apis[sizeIndex % apis.length];
            next.title = api.title;
            next.icon = api.icon;
            next.config = {
                url: api.url,
                method: 'GET',
                headersText: '',
                bodyText: '',
                template: api.template,
                secondaryTemplate: api.secondary,
                pollSec: 60,
                thresholdMode: 'above',
                warnThreshold: 25,
                critThreshold: 30,
                linkUrl: '',
            };
            return next;
        }

        case 'webhook': {
            const hooks = [
                {
                    title: `Nachtmodus (${size})`,
                    label: 'Aktivieren',
                    icon: 'ph-duotone ph-moon-stars',
                    confirm: false,
                },
                {
                    title: `Backup-Run (${size})`,
                    label: 'Starten',
                    icon: 'ph-duotone ph-hard-drives',
                    confirm: true,
                },
                {
                    title: `Deploy Staging (${size})`,
                    label: 'Auslösen',
                    icon: 'ph-duotone ph-rocket-launch',
                    confirm: true,
                },
                {
                    title: `Lüfter Boost (${size})`,
                    label: 'Schalten',
                    icon: 'ph-duotone ph-fan',
                    confirm: false,
                },
                {
                    title: `Klingel-Test (${size})`,
                    label: 'Testen',
                    icon: 'ph-duotone ph-bell-ringing',
                    confirm: false,
                },
                {
                    title: `Garten-Ventil (${size})`,
                    label: 'Öffnen',
                    icon: 'ph-duotone ph-drop',
                    confirm: true,
                },
            ];
            const hook = hooks[sizeIndex % hooks.length];
            next.title = hook.title;
            next.icon = hook.icon;
            next.config = {
                url: 'https://httpbin.org/post',
                method: 'POST',
                headersText: '',
                payloadText: JSON.stringify({ action: hook.title, size }, null, 2),
                confirmBeforeTrigger: hook.confirm,
                actionLabel: hook.label,
            };
            return next;
        }

        case 'host-info': {
            const hosts = ['RPi 5 Node', 'NAS Storage', 'Proxmox PVE', 'Docker Edge', 'Core Host'];
            next.title = `${hosts[sizeIndex % hosts.length]} (${size})`;
            next.config = {
                showCpu: true,
                showMemory: true,
                showDisk: true,
                showUptime: true,
                pollSec: 10 + sizeIndex * 5,
            };
            return next;
        }

        case 'slideshow': {
            next.title = `${item.title} (${size})`;
            next.config = { intervalSec: 15 + sizeIndex * 5 };
            return next;
        }

        case 'hue:room': {
            const rooms = [
                { title: 'Wohnzimmer', id: 'room-1', icon: 'ph-duotone ph-couch' },
                { title: 'Arbeitszimmer', id: 'room-2', icon: 'ph-duotone ph-desktop' },
                { title: 'Küche', id: 'room-3', icon: 'ph-duotone ph-cooking-pot' },
                { title: 'Schlafzimmer', id: 'room-4', icon: 'ph-duotone ph-bed' },
            ];
            const room = rooms[sizeIndex % rooms.length];
            next.title = `${room.title} (${size})`;
            next.icon = room.icon;
            next.detailValue = room.id;
            return next;
        }

        case 'hue:light': {
            const lights = [
                { title: 'Tischlampe', id: 'light-4', icon: 'ph-duotone ph-lamp' },
                { title: 'Deckenfluter', id: 'light-1', icon: 'ph-duotone ph-lightbulb' },
                { title: 'Schreibtisch', id: 'light-2', icon: 'ph-duotone ph-desk' },
                { title: 'LED-Leiste', id: 'light-3', icon: 'ph-duotone ph-sparkle' },
            ];
            const light = lights[sizeIndex % lights.length];
            next.title = `${light.title} (${size})`;
            next.icon = light.icon;
            next.detailValue = light.id;
            return next;
        }

        case 'hue:scene': {
            const scenes = ['Abend', 'Fokus', 'Kino', 'Aus'];
            const sceneName = scenes[sizeIndex % scenes.length];
            next.title = `Szene ${sceneName} (${size})`;
            next.detailValue = sceneName;
            return next;
        }

        case 'fritzbox:status': {
            const labels = [
                'DSL Verbunden',
                'Heimnetz Master',
                'VDSL2 250 Mbit',
                'Mesh Basis',
                'WAN Uplink',
                'FRITZ!OS 8.00',
            ];
            next.title = `FRITZ!Box 7590 (${size})`;
            next.detailValue = labels[sizeIndex % labels.length];
            return next;
        }

        case 'fritzbox:devices': {
            const filters = ['online', 'all', 'wifi', 'guest'] as const;
            const filterTitles = ['Online-Geräte', 'Alle Geräte', 'WLAN-Clients', 'Gastnetz'];
            const filter = filters[sizeIndex % filters.length];
            next.title = `${filterTitles[sizeIndex % filterTitles.length]} (${size})`;
            next.config = { defaultDeviceFilter: filter };
            return next;
        }

        case 'fritzbox:calls': {
            const filters = ['all', 'missed', 'incoming', 'outgoing'] as const;
            const titles = ['Alle Anrufe', 'Verpasst', 'Eingehend', 'Ausgehend'];
            next.title = `${titles[sizeIndex % titles.length]} (${size})`;
            next.config = {
                defaultCallFilter: filters[sizeIndex % filters.length],
                maxCalls: 10 + sizeIndex * 5,
            };
            return next;
        }

        case 'fritzbox:smarthome': {
            const configs = [
                { title: 'Alle Aktoren', ain: '' },
                { title: 'DECT 200 Rack', ain: '08761 0123456' },
                { title: 'Thermostat WZ', ain: '09995 0456789' },
                { title: 'Energie & Wärme', ain: '' },
                { title: 'Steckdose Büro', ain: '08761 0123456' },
                { title: 'Heizung Live', ain: '09995 0456789' },
            ];
            const entry = configs[sizeIndex % configs.length];
            next.title = `${entry.title} (${size})`;
            next.config = { deviceAin: entry.ain };
            return next;
        }

        case 'weather:forecast': {
            const cities = ['Berlin', 'Hamburg', 'München', 'Zürich'];
            const city = cities[sizeIndex % cities.length];
            next.title = `Wetter ${city} (${size})`;
            next.detailLabel = 'Standort-Override';
            next.detailValue = city;
            return next;
        }

        case 'news:rss': {
            const feeds = [
                { title: 'WELT Topnews', url: 'https://www.welt.de/feeds/topnews.rss', limit: 3 },
                { title: 'heise online', url: 'https://www.heise.de/rss/heise-atom.xml', limit: 4 },
                {
                    title: 'tagesschau.de',
                    url: 'https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml',
                    limit: 4,
                },
                { title: 'Golem.de IT', url: 'https://rss.golem.de/rss.php?feed=RSS2.0', limit: 5 },
                {
                    title: 'Deutschlandfunk',
                    url: 'https://www.deutschlandfunk.de/nachrichten-100.rss',
                    limit: 4,
                },
                { title: 'ZDF heute', url: 'https://www.zdf.de/rss/zdf/nachrichten', limit: 6 },
            ];
            const feed = feeds[sizeIndex % feeds.length];
            next.title = `${feed.title} (${size})`;
            next.detailLabel = 'Feed-URL';
            next.detailValue = feed.url;
            next.articleLimit = feed.limit;
            return next;
        }

        case 'news:wiki': {
            const articles = ['Astrolabium', 'Sonnenuhr', 'Leuchtturm', 'Raspberry_Pi'];
            const slug = articles[sizeIndex % articles.length];
            next.title = `${slug.replace('_', ' ')} (${size})`;
            next.detailValue = slug;
            next.wikiLang = sizeIndex % 2 === 0 ? 'de' : 'en';
            return next;
        }

        case 'news:wiki-potd':
        case 'news:wiki-onthisday':
        case 'news:wiki-mostread':
        case 'news:wiki-news': {
            next.title = `${item.title} (${size})`;
            next.wikiLang = sizeIndex % 2 === 0 ? 'de' : 'en';
            next.articleLimit = 3 + (sizeIndex % 4);
            return next;
        }

        case 'daily-verse': {
            const translations = ['LUT', 'ELB', 'GNB', 'NIV'];
            const tr = translations[sizeIndex % translations.length];
            next.title = `Bibelvers · ${tr} (${size})`;
            next.detailValue = tr;
            return next;
        }

        case 'news:joke': {
            const variants = [
                { lang: 'de', cat: 'Any', label: 'DE · Alle' },
                { lang: 'en', cat: 'Programming', label: 'EN · Dev' },
                { lang: 'de', cat: 'Misc', label: 'DE · Bunt' },
                { lang: 'en', cat: 'Pun', label: 'EN · Wortspiel' },
            ];
            const v = variants[sizeIndex % variants.length];
            next.title = `Witz · ${v.label} (${size})`;
            next.config = { language: v.lang, safeMode: true, category: v.cat };
            return next;
        }

        case 'news:quote': {
            const langs = [
                { lang: 'de', label: 'Deutsch' },
                { lang: 'en', label: 'English' },
                { lang: 'auto', label: 'Auto' },
                { lang: 'de', label: 'Inspiration' },
            ];
            const entry = langs[sizeIndex % langs.length];
            next.title = `Zitat · ${entry.label} (${size})`;
            next.config = { language: entry.lang };
            return next;
        }

        case 'docker:containers': {
            const endpoints = ['1', '2'];
            const endpoint = endpoints[sizeIndex % endpoints.length];
            const labels = ['Docker Main', 'RPi5 Edge', 'NAS Compose', 'Cluster'];
            next.title = `${labels[sizeIndex % labels.length]} (${size})`;
            next.detailValue = endpoint;
            return next;
        }

        case 'docker:stacks': {
            const endpoints = ['1', '2'];
            next.title = `Stacks (${size})`;
            next.detailValue = endpoints[sizeIndex % endpoints.length];
            return next;
        }

        case 'docker:host': {
            const endpoints = ['1', '2'];
            next.title = `Docker Host (${size})`;
            next.detailValue = endpoints[sizeIndex % endpoints.length];
            return next;
        }

        case 'uptime': {
            const targetSets = [
                [
                    { name: 'Pi-hole DNS', url: 'https://pi-hole.net' },
                    { name: 'Nextcloud', url: 'https://nextcloud.com' },
                    { name: 'Grafana', url: 'https://grafana.com' },
                ],
                [
                    { name: 'Home Assistant', url: 'https://www.home-assistant.io' },
                    { name: 'Proxmox VE', url: 'https://www.proxmox.com' },
                    { name: 'Portainer', url: 'https://www.portainer.io' },
                    { name: 'Vaultwarden', url: 'https://bitwarden.com' },
                ],
                [
                    { name: 'GitHub', url: 'https://github.com' },
                    { name: 'Docker Hub', url: 'https://hub.docker.com' },
                    { name: 'Cloudflare', url: 'https://www.cloudflare.com' },
                ],
                [
                    { name: 'Jellyfin', url: 'https://jellyfin.org' },
                    { name: 'Paperless', url: 'https://docs.paperless-ngx.com' },
                    { name: 'Traefik', url: 'https://traefik.io' },
                ],
            ];
            next.title = `Dienst-Status (${size})`;
            next.detailValue = String(2000 + sizeIndex * 500);
            next.uptimeTargets = targetSets[sizeIndex % targetSets.length];
            return next;
        }

        case 'ip': {
            const ips = ['192.168.178.42', '10.10.0.14', '172.16.20.8', '192.168.178.105'];
            next.title = `IP & Standort (${size})`;
            next.detailValue = ips[sizeIndex % ips.length];
            return next;
        }

        case 'finance:stocks': {
            const watchlists = [
                'DAX, IWDA, AAPL',
                'MSFT, NVDA, SAP',
                'VWCE, EUNL, BTC-EUR',
                'SPX, NDX, GOLD',
            ];
            next.title = `Kurse (${size})`;
            next.detailValue = watchlists[sizeIndex % watchlists.length];
            return next;
        }

        case 'finance:fx': {
            const bases = ['EUR', 'USD', 'CHF', 'GBP'];
            const base = bases[sizeIndex % bases.length];
            next.title = `Basis ${base} (${size})`;
            next.detailValue = base;
            return next;
        }

        case 'sports:club': {
            const clubs: Array<{ name: string; league: 'auto' | 'bl1' | 'intl' }> = [
                { name: 'Borussia Dortmund', league: 'auto' },
                { name: 'FC Bayern München', league: 'bl1' },
                { name: 'Eintracht Frankfurt', league: 'auto' },
                { name: 'VfB Stuttgart', league: 'bl1' },
                { name: 'Bayer 04 Leverkusen', league: 'auto' },
                { name: 'Arsenal', league: 'intl' },
            ];
            const club = clubs[sizeIndex % clubs.length];
            next.title = `${club.name} (${size})`;
            next.detailValue = club.name;
            next.sportLeague = club.league;
            return next;
        }

        case 'calendar:events': {
            const calendars = [
                { title: 'Familie', path: '/calendars/familie/shared', accent: 'orange' },
                { title: 'Alex', path: '/calendars/alex/personal', accent: 'blue' },
                { title: 'Schule & Freizeit', path: '/calendars/sam/schule', accent: 'violet' },
                { title: 'Team & Projekte', path: '/calendars/arbeit/team', accent: 'emerald' },
            ];
            const cal = calendars[sizeIndex % calendars.length];
            next.title = `${cal.title} (${size})`;
            next.detailValue = cal.path;
            next.accent = cal.accent;
            return next;
        }

        case 'household:waste': {
            const configs = [
                {
                    source: 'AHA Hannover',
                    entries: [
                        {
                            id: `sc-w-${size}-1`,
                            date: formatOffsetIsoDate(1),
                            type: 'Biotonne',
                            color: 'emerald' as const,
                            placedOut: false,
                        },
                        {
                            id: `sc-w-${size}-2`,
                            date: formatOffsetIsoDate(4),
                            type: 'Gelber Sack',
                            color: 'amber' as const,
                            placedOut: false,
                        },
                        {
                            id: `sc-w-${size}-3`,
                            date: formatOffsetIsoDate(7),
                            type: 'Altpapier',
                            color: 'blue' as const,
                            placedOut: false,
                        },
                    ],
                },
                {
                    source: 'SRH Hamburg',
                    entries: [
                        {
                            id: `sc-w-${size}-1`,
                            date: formatOffsetIsoDate(2),
                            type: 'Restmüll',
                            color: 'slate' as const,
                            placedOut: true,
                        },
                        {
                            id: `sc-w-${size}-2`,
                            date: formatOffsetIsoDate(5),
                            type: 'Papiertonne',
                            color: 'blue' as const,
                            placedOut: false,
                        },
                        {
                            id: `sc-w-${size}-3`,
                            date: formatOffsetIsoDate(9),
                            type: 'Wertstoffe',
                            color: 'amber' as const,
                            placedOut: false,
                        },
                    ],
                },
                {
                    source: 'AWB Köln',
                    entries: [
                        {
                            id: `sc-w-${size}-1`,
                            date: formatOffsetIsoDate(0),
                            type: 'Gelbe Tonne',
                            color: 'amber' as const,
                            placedOut: false,
                        },
                        {
                            id: `sc-w-${size}-2`,
                            date: formatOffsetIsoDate(3),
                            type: 'Biotonne',
                            color: 'emerald' as const,
                            placedOut: false,
                        },
                        {
                            id: `sc-w-${size}-3`,
                            date: formatOffsetIsoDate(8),
                            type: 'Schadstoffmobil',
                            color: 'red' as const,
                            placedOut: false,
                        },
                    ],
                },
                {
                    source: 'BSR Berlin',
                    entries: [
                        {
                            id: `sc-w-${size}-1`,
                            date: formatOffsetIsoDate(1),
                            type: 'Altpapier',
                            color: 'blue' as const,
                            placedOut: false,
                        },
                        {
                            id: `sc-w-${size}-2`,
                            date: formatOffsetIsoDate(6),
                            type: 'Restabfall',
                            color: 'slate' as const,
                            placedOut: false,
                        },
                        {
                            id: `sc-w-${size}-3`,
                            date: formatOffsetIsoDate(10),
                            type: 'Bioabfall',
                            color: 'emerald' as const,
                            placedOut: false,
                        },
                    ],
                },
            ];
            const entry = configs[sizeIndex % configs.length];
            next.title = `Müll · ${entry.source} (${size})`;
            next.detailValue = entry.source;
            next.wasteEntries = entry.entries;
            return next;
        }

        case 'mail:imap': {
            const folders = ['INBOX', 'Server-Alerts', 'Bestellungen', 'Newsletter'];
            const folder = folders[sizeIndex % folders.length];
            next.title = `${folder} (${size})`;
            next.detailValue = folder;
            return next;
        }

        case 'shop:shopify': {
            const stores = [
                'mein-shop.myshopify.com',
                'nordic-roast.myshopify.com',
                'pixel-atelier.myshopify.com',
                'bike-werk.myshopify.com',
            ];
            const store = stores[sizeIndex % stores.length];
            next.title = `${store.split('.')[0]} (${size})`;
            next.detailValue = store;
            return next;
        }

        case 'shop:orders': {
            const filters = ['open', 'unfulfilled', 'all'] as const;
            const filter = filters[sizeIndex % filters.length];
            next.title = `Shopify Bestellungen (${size})`;
            next.detailValue = 'mein-shop.myshopify.com';
            next.config = { defaultFilter: filter, maxOrders: size.endsWith('3') ? 10 : 6 };
            return next;
        }

        case 'shop:inventory': {
            const thresholds = [3, 5, 10, 15];
            const threshold = thresholds[sizeIndex % thresholds.length];
            next.title = `Shopify Lagerbestand (${size})`;
            next.detailValue = 'mein-shop.myshopify.com';
            next.config = { thresholdOverride: threshold };
            return next;
        }

        case 'shop:bestsellers': {
            const periods = ['week', 'today'] as const;
            const period = periods[sizeIndex % periods.length];
            next.title = `Shopify Bestseller (${size})`;
            next.detailValue = 'mein-shop.myshopify.com';
            next.config = { defaultPeriod: period, maxItems: size.endsWith('3') ? 8 : 5 };
            return next;
        }

        case 'shop:customers': {
            next.title = `Shopify Kunden (${size})`;
            next.detailValue = 'mein-shop.myshopify.com';
            return next;
        }

        case 'section': {
            next.title = `Abschnitt (${size})`;
            next.subtitle = 'Struktur-Überschrift über volle Breite';
            return next;
        }

        case 'divider': {
            next.title = 'Trennlinie';
            next.subtitle = `Trenner (${size})`;
            return next;
        }

        default: {
            next.title = `${item.title} (${size})`;
            return next;
        }
    }
}

export interface ShowcasePresetBundle {
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    tileOrders: Record<ScreenKey, string[]>;
    tileSizes: Record<ScreenKey, Record<string, TileSize>>;
    widgetInstances: WidgetInstanceConfig[];
}

export function buildShowcasePresetBundle(
    packages: ReadonlyArray<DashboardPackageManifest>,
    catalog: ReadonlyArray<WidgetCatalogItem>,
): ShowcasePresetBundle {
    const screenOrder: ScreenKey[] = ['main'];
    const screensConfig: Record<ScreenKey, ScreenConfig> = {
        main: {
            key: 'main',
            title: SHOWCASE_MAIN_TITLE,
            icon: 'ph-grid-four',
            description: SHOWCASE_MAIN_DESCRIPTION,
            tileSize: 112,
            gridGap: 14,
            backgroundImage: DEMO_WALLPAPER_URL,
            backgroundDim: 28,
        },
    };

    const tileOrders: Record<ScreenKey, string[]> = { main: [] };
    const tileSizes: Record<ScreenKey, Record<string, TileSize>> = { main: {} };
    const widgetInstances: WidgetInstanceConfig[] = [];

    const appendStepNavigationTiles = (screenKey: ScreenKey) => {
        const prevId = `show-prev-${screenKey}`;
        const prevWidget: WidgetInstanceConfig = {
            id: prevId,
            type: 'prev-dashboard',
            screen: screenKey,
            title: 'Vorheriges Dashboard',
            icon: 'ph-bold ph-caret-left',
            iconColor: 'text-slate-700 dark:text-slate-200',
            visible: true,
            size: '1x1',
            availableSizes: [...COMPACT_SIZES],
            config: { wrapAround: true, showTargetName: true },
        };
        const nextId = `show-next-${screenKey}`;
        const nextWidget: WidgetInstanceConfig = {
            id: nextId,
            type: 'next-dashboard',
            screen: screenKey,
            title: 'Nächstes Dashboard',
            icon: 'ph-bold ph-caret-right',
            iconColor: 'text-slate-700 dark:text-slate-200',
            visible: true,
            size: '1x1',
            availableSizes: [...COMPACT_SIZES],
            config: { wrapAround: true, showTargetName: true },
        };

        widgetInstances.push(prevWidget, nextWidget);
        tileOrders[screenKey].push(prevId, nextId);
        tileSizes[screenKey][prevId] = '1x1';
        tileSizes[screenKey][nextId] = '1x1';
    };

    appendStepNavigationTiles('main');

    for (const pkg of packages) {
        const packageWidgets = catalog.filter((item) => item.pkg === pkg.slug);
        if (packageWidgets.length === 0) {
            continue;
        }

        const sectionId = `show-sec-${pkg.slug}`;
        const sectionWidget: WidgetInstanceConfig = {
            id: sectionId,
            type: 'section',
            screen: 'main',
            title: pkg.name,
            subtitle: `${packageWidgets.length} Widgets · Alle Größen`,
            icon: normalizeSectionIcon(pkg.icon),
            iconColor: PACKAGE_ACCENT_COLORS[pkg.slug] || 'text-accent-500',
            visible: true,
            size: '2x1',
            availableSizes: ['2x1'],
        };
        widgetInstances.push(sectionWidget);
        tileOrders.main.push(sectionId);
        tileSizes.main[sectionId] = '2x1';

        packageWidgets.forEach((item, itemIndex) => {
            const widgetScreenKey = buildShowcaseScreenKey(pkg.slug, item.type);
            if (!screensConfig[widgetScreenKey]) {
                screenOrder.push(widgetScreenKey);
                screensConfig[widgetScreenKey] = {
                    key: widgetScreenKey,
                    title: `${pkg.name}: ${item.title}`,
                    icon: stripIconWeight(item.icon),
                    description: `${item.description} (${item.availableSizes.join(', ')})`,
                    tileSize: 112,
                    gridGap: 14,
                    backgroundImage: '',
                    backgroundDim: 35,
                };
                tileOrders[widgetScreenKey] = [];
                tileSizes[widgetScreenKey] = {};
            }

            // Overview dashboard link tile on main
            const linkId = `show-link-${widgetScreenKey}`;
            const linkColor =
                itemIndex === 0
                    ? PACKAGE_ACCENT_COLORS[pkg.slug] || item.iconColor
                    : pickColor(itemIndex, item.iconColor);
            const linkWidget: WidgetInstanceConfig = {
                id: linkId,
                type: 'dashboard',
                screen: 'main',
                title: item.title,
                icon: item.icon,
                iconColor: linkColor,
                visible: true,
                size: '1x1',
                availableSizes: [...COMPACT_SIZES],
                detailLabel: 'Ziel-Dashboard',
                detailValue: widgetScreenKey,
            };
            widgetInstances.push(linkWidget);
            tileOrders.main.push(linkId);
            tileSizes.main[linkId] = '1x1';

            // Back tile at top-left of each widget showcase dashboard
            const backId = `show-back-${widgetScreenKey}`;
            const backWidget: WidgetInstanceConfig = {
                id: backId,
                type: 'back',
                screen: widgetScreenKey,
                title: 'Zurück',
                icon: 'ph-bold ph-caret-left',
                iconColor: 'text-slate-600 dark:text-slate-300',
                visible: true,
                size: '1x1',
                availableSizes: [...COMPACT_SIZES],
            };
            widgetInstances.push(backWidget);
            tileOrders[widgetScreenKey].push(backId);
            tileSizes[widgetScreenKey][backId] = '1x1';
            appendStepNavigationTiles(widgetScreenKey);

            // One instance per available size of this widget
            const sizes = item.availableSizes.length > 0 ? item.availableSizes : [item.defaultSize];
            sizes.forEach((size, sizeIndex) => {
                const instanceId = `show-w-${widgetScreenKey}-${size}-${sizeIndex}`;
                const baseInstance: WidgetInstanceConfig = {
                    id: instanceId,
                    type: item.type,
                    screen: widgetScreenKey,
                    title: item.title,
                    icon: item.icon,
                    iconColor: item.iconColor,
                    visible: true,
                    size,
                    availableSizes: [...sizes],
                    ...(item.subtitle ? { subtitle: item.subtitle } : {}),
                    ...(item.detailLabel ? { detailLabel: item.detailLabel } : {}),
                    ...(item.detailValue !== undefined ? { detailValue: item.detailValue } : {}),
                    ...(item.articleLimit ? { articleLimit: item.articleLimit } : {}),
                    ...(item.sportLeague ? { sportLeague: item.sportLeague } : {}),
                    ...(item.noteContent !== undefined ? { noteContent: item.noteContent } : {}),
                    ...(item.showImages !== undefined ? { showImages: item.showImages } : {}),
                    ...(item.wikiLang ? { wikiLang: item.wikiLang } : {}),
                    ...(item.countdownMin ? { countdownMin: item.countdownMin } : {}),
                    ...(item.uptimeTargets
                        ? { uptimeTargets: item.uptimeTargets.map((target) => ({ ...target })) }
                        : {}),
                    ...(item.hueGroupId ? { hueGroupId: item.hueGroupId } : {}),
                    ...(item.wasteEntries
                        ? { wasteEntries: item.wasteEntries.map((entry) => ({ ...entry })) }
                        : {}),
                    ...(item.config
                        ? {
                              config: JSON.parse(JSON.stringify(item.config)) as Record<
                                  string,
                                  unknown
                              >,
                          }
                        : {}),
                };

                const variedInstance = applyShowcaseDemoVariant(
                    baseInstance,
                    item,
                    size,
                    sizeIndex,
                );
                widgetInstances.push(variedInstance);
                tileOrders[widgetScreenKey].push(instanceId);
                tileSizes[widgetScreenKey][instanceId] = size;
            });
        });
    }

    return {
        screenOrder,
        screensConfig,
        tileOrders,
        tileSizes,
        widgetInstances,
    };
}
