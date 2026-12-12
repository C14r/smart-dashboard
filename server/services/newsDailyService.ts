import { serverCache, type CacheLoadResult } from '../cache.ts';
import {
    fetchJokeApiDaily,
    fetchWikiquoteMainPageHtml,
    fetchZenQuoteToday,
    type JokeApiFlags,
} from '../providers/news.ts';
import { decodeHtmlEntities, stripHtmlToText } from '../security.ts';

const DAILY_CONTENT_TTL_MS = 24 * 60 * 60 * 1000;

export type DailyLanguage = 'de' | 'en';
export type JokeCategory = 'Any' | 'Programming' | 'Misc' | 'Pun' | 'Spooky' | 'Christmas' | 'Dark';

export interface DailyJokePayload {
    dateIso: string;
    lang: DailyLanguage;
    category: JokeCategory;
    type: 'single' | 'twopart';
    joke?: string;
    setup?: string;
    delivery?: string;
    safe: boolean;
    source: string;
}

export interface DailyQuotePayload {
    dateIso: string;
    lang: DailyLanguage;
    text: string;
    author: string;
    source: string;
}

interface CuratedJokeEntry {
    category: Exclude<JokeCategory, 'Any' | 'Dark'>;
    type: 'single' | 'twopart';
    joke?: string;
    setup?: string;
    delivery?: string;
}

interface CuratedQuoteEntry {
    text: string;
    author: string;
}

const VALID_JOKE_CATEGORIES = new Set<JokeCategory>([
    'Any',
    'Programming',
    'Misc',
    'Pun',
    'Spooky',
    'Christmas',
    'Dark',
]);

const CURATED_JOKES: Record<DailyLanguage, CuratedJokeEntry[]> = {
    de: [
        {
            category: 'Programming',
            type: 'twopart',
            setup: 'Was macht ein Entwickler, wenn er müde ist?',
            delivery: 'Er legt sich schlafen – und hofft auf keinen Timeout.',
        },
        {
            category: 'Programming',
            type: 'single',
            joke: 'Es gibt 10 Arten von Menschen: Diejenigen, die Binärzahlen verstehen, und diejenigen, die es nicht tun.',
        },
        {
            category: 'Programming',
            type: 'twopart',
            setup: 'Warum verwechseln Programmierer Halloween und Weihnachten?',
            delivery: 'Weil OCT 31 gleich DEC 25 ist.',
        },
        {
            category: 'Pun',
            type: 'twopart',
            setup: 'Was sitzt auf einem Baum und ruft „Aha“?',
            delivery: 'Ein Uhu mit Sprachfehler.',
        },
        {
            category: 'Pun',
            type: 'single',
            joke: 'Egal wie gut du schläfst – Albert schläft wie Einstein.',
        },
        {
            category: 'Misc',
            type: 'twopart',
            setup: 'Warum können Seeräuber keinen Kreis berechnen?',
            delivery: 'Weil sie Pi raten.',
        },
        {
            category: 'Misc',
            type: 'single',
            joke: 'Treffen sich zwei Magnete. Sagt der eine: „Was soll ich heute bloß anziehen?“',
        },
        {
            category: 'Spooky',
            type: 'twopart',
            setup: 'Warum haben Geister so schlechte Chancen beim Lügen?',
            delivery: 'Man durchschaut sie sofort.',
        },
        {
            category: 'Christmas',
            type: 'twopart',
            setup: 'Was macht der Weihnachtsmann, wenn er seinen Schlitten nicht findet?',
            delivery: 'Er schaut erst mal im Rentier-Navi nach.',
        },
        {
            category: 'Misc',
            type: 'twopart',
            setup: 'Welche Sprache spricht man in der Sauna?',
            delivery: 'Schwitzerdeutsch.',
        },
    ],
    en: [
        {
            category: 'Programming',
            type: 'single',
            joke: 'A SQL query walks into a bar, walks up to two tables and asks: "May I join you?"',
        },
        {
            category: 'Programming',
            type: 'twopart',
            setup: 'Why do programmers prefer dark mode?',
            delivery: 'Because light attracts bugs.',
        },
        {
            category: 'Programming',
            type: 'single',
            joke: 'There are only two hard things in computer science: cache invalidation, naming things, and off-by-one errors.',
        },
        {
            category: 'Pun',
            type: 'twopart',
            setup: 'I told my wife she was drawing her eyebrows too high.',
            delivery: 'She looked surprised.',
        },
        {
            category: 'Pun',
            type: 'single',
            joke: 'I used to play piano by ear, but now I use my hands.',
        },
        {
            category: 'Misc',
            type: 'twopart',
            setup: 'Why do scientists not trust atoms?',
            delivery: 'Because they make up everything.',
        },
        {
            category: 'Misc',
            type: 'single',
            joke: 'Parallel lines have so much in common. It is a shame they will never meet.',
        },
        {
            category: 'Spooky',
            type: 'twopart',
            setup: 'Why did the ghost go into the elevator?',
            delivery: 'To lift its spirits.',
        },
        {
            category: 'Christmas',
            type: 'twopart',
            setup: 'What do elves learn in school?',
            delivery: 'The elf-abet.',
        },
        {
            category: 'Misc',
            type: 'twopart',
            setup: 'What do you call a bear with no teeth?',
            delivery: 'A gummy bear.',
        },
    ],
};

const CURATED_QUOTES: Record<DailyLanguage, CuratedQuoteEntry[]> = {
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
            text: 'Es ist nicht wenig Zeit, die wir haben, sondern es ist viel Zeit, die wir nicht nutzen.',
            author: 'Seneca',
        },
        {
            text: 'Auch aus Steinen, die einem in den Weg gelegt werden, kann man Schönes bauen.',
            author: 'Johann Wolfgang von Goethe',
        },
        {
            text: 'Nichts in der Welt ist so stark wie eine Idee, deren Zeit gekommen ist.',
            author: 'Victor Hugo',
        },
        {
            text: 'Ordnung ist die Lust der Vernunft, aber Unordnung ist die Wonne der Phantasie.',
            author: 'Paul Claudel',
        },
        {
            text: 'Was wir heute tun, entscheidet darüber, wie die Welt morgen aussieht.',
            author: 'Marie von Ebner-Eschenbach',
        },
        {
            text: 'Man sieht nur mit dem Herzen gut. Das Wesentliche ist für die Augen unsichtbar.',
            author: 'Antoine de Saint-Exupéry',
        },
        {
            text: 'Wer das Ziel nicht kennt, kann den Weg nicht finden.',
            author: 'Christian Morgenstern',
        },
        {
            text: 'Die größte Ehre im Leben liegt nicht darin, niemals zu fallen, sondern jedes Mal wieder aufzustehen.',
            author: 'Nelson Mandela',
        },
        {
            text: 'Qualität ist kein Zufall, sie ist immer das Ergebnis angestrengten Denkens.',
            author: 'John Ruskin',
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
            text: 'It does not matter how slowly you go as long as you do not stop.',
            author: 'Confucius',
        },
        {
            text: 'Well done is better than well said.',
            author: 'Benjamin Franklin',
        },
        {
            text: 'In the middle of difficulty lies opportunity.',
            author: 'Albert Einstein',
        },
        {
            text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
            author: 'Will Durant',
        },
        {
            text: 'Action is the foundational key to all success.',
            author: 'Pablo Picasso',
        },
        {
            text: 'What we think, we become.',
            author: 'Buddha',
        },
        {
            text: 'The best way to predict the future is to invent it.',
            author: 'Alan Kay',
        },
        {
            text: 'Happiness depends upon ourselves.',
            author: 'Aristotle',
        },
        {
            text: 'Knowledge speaks, but wisdom listens.',
            author: 'Jimi Hendrix',
        },
        {
            text: 'Stay hungry, stay foolish.',
            author: 'Steve Jobs',
        },
    ],
};

export function normalizeDailyLanguage(rawLanguage: unknown): DailyLanguage {
    return rawLanguage === 'en' ? 'en' : 'de';
}

export function normalizeJokeCategory(rawCategory: unknown, safeMode: boolean): JokeCategory {
    const trimmed = typeof rawCategory === 'string' ? rawCategory.trim() : '';
    const matched = Array.from(VALID_JOKE_CATEGORIES).find(
        (category) => category.toLowerCase() === trimmed.toLowerCase(),
    );
    const resolved: JokeCategory = matched ?? 'Any';
    if (safeMode && resolved === 'Dark') {
        return 'Any';
    }
    return resolved;
}

export function normalizeDailyDateIso(rawDate: unknown, now = new Date()): string {
    const serverTodayIso = now.toISOString().slice(0, 10);
    if (typeof rawDate !== 'string') {
        return serverTodayIso;
    }
    const trimmed = rawDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        return serverTodayIso;
    }
    const parsedClientDate = Date.parse(`${trimmed}T12:00:00Z`);
    const parsedServerDate = Date.parse(`${serverTodayIso}T12:00:00Z`);
    if (Number.isNaN(parsedClientDate) || Number.isNaN(parsedServerDate)) {
        return serverTodayIso;
    }
    const differenceDays = Math.abs(parsedClientDate - parsedServerDate) / (24 * 60 * 60 * 1000);
    if (differenceDays > 1.5) {
        return serverTodayIso;
    }
    return trimmed;
}

export function computeDateSelectionIndex(dateIso: string, salt = ''): number {
    const input = `${dateIso}:${salt}`;
    let hash = 2166136261;
    for (let index = 0; index < input.length; index += 1) {
        hash ^= input.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }
    return Math.abs(hash >>> 0);
}

function cleanPlainDailyText(rawText: string): string {
    return decodeHtmlEntities(stripHtmlToText(rawText))
        .replace(/\[\d+\]/g, '')
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export function hasUnsafeJokeFlags(flags?: JokeApiFlags): boolean {
    if (!flags) {
        return false;
    }
    return Boolean(
        flags.nsfw ||
        flags.religious ||
        flags.political ||
        flags.racist ||
        flags.sexist ||
        flags.explicit,
    );
}

export function parseWikiquoteHauptseiteHtml(rawHtml: string): CuratedQuoteEntry | null {
    if (!rawHtml) {
        return null;
    }

    const blockquoteMatch = rawHtml.match(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/i);
    let candidateText = '';
    let candidateAuthor = '';

    if (blockquoteMatch?.[1]) {
        candidateText = cleanPlainDailyText(blockquoteMatch[1])
            .replace(/^[„"‚'«]+|[“"‘'»]+$/g, '')
            .trim();
        const afterQuote = rawHtml.slice(
            (blockquoteMatch.index ?? 0) + blockquoteMatch[0].length,
            (blockquoteMatch.index ?? 0) + blockquoteMatch[0].length + 600,
        );
        const authorBlockMatch =
            afterQuote.match(
                /<(?:p|div|dd|cite|small)\b[^>]*>([\s\S]*?)<\/(?:p|div|dd|cite|small)>/i,
            ) || afterQuote.match(/—\s*([^<\n]+)/i);
        if (authorBlockMatch?.[1]) {
            candidateAuthor = cleanPlainDailyText(authorBlockMatch[1])
                .replace(/^[-–—~·:\s]+/, '')
                .replace(/\(.*?\)\s*$/, '')
                .trim();
        }
    } else {
        const tableQuoteMatch = rawHtml.match(
            /Zitat\s+der\s+(?:Woche|Tages)[\s\S]{0,1200}?<[ip]\b[^>]*>([\s\S]*?)<\/[ip]>/i,
        );
        if (tableQuoteMatch?.[1]) {
            candidateText = cleanPlainDailyText(tableQuoteMatch[1])
                .replace(/^[„"‚'«]+|[“"‘'»]+$/g, '')
                .trim();
        }
    }

    if (!candidateText || candidateText.length < 16 || candidateText.length > 360) {
        return null;
    }

    return {
        text: candidateText,
        author: candidateAuthor && candidateAuthor.length <= 80 ? candidateAuthor : 'Wikiquote',
    };
}

function getFallbackDailyJoke(parameters: {
    dateIso: string;
    lang: DailyLanguage;
    category: JokeCategory;
    safeMode: boolean;
}): DailyJokePayload {
    const languagePool = CURATED_JOKES[parameters.lang];
    const categoryFiltered =
        parameters.category === 'Any' || parameters.category === 'Dark'
            ? languagePool
            : languagePool.filter((entry) => entry.category === parameters.category);
    const activePool = categoryFiltered.length > 0 ? categoryFiltered : languagePool;
    const index =
        computeDateSelectionIndex(parameters.dateIso, `${parameters.lang}:${parameters.category}`) %
        activePool.length;
    const picked = activePool[index];

    return {
        dateIso: parameters.dateIso,
        lang: parameters.lang,
        category: picked.category,
        type: picked.type,
        ...(picked.type === 'single'
            ? { joke: picked.joke }
            : { setup: picked.setup, delivery: picked.delivery }),
        safe: parameters.safeMode || true,
        source: 'curated',
    };
}

function getFallbackDailyQuote(parameters: {
    dateIso: string;
    lang: DailyLanguage;
}): DailyQuotePayload {
    const pool = CURATED_QUOTES[parameters.lang];
    const index =
        computeDateSelectionIndex(parameters.dateIso, `quote:${parameters.lang}`) % pool.length;
    const picked = pool[index];

    return {
        dateIso: parameters.dateIso,
        lang: parameters.lang,
        text: picked.text,
        author: picked.author,
        source: 'curated',
    };
}

export async function getDailyJoke(parameters: {
    lang?: string;
    category?: string;
    safeMode?: boolean;
    date?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<DailyJokePayload>> {
    const lang = normalizeDailyLanguage(parameters.lang);
    const safeMode = parameters.safeMode !== false;
    const category = normalizeJokeCategory(parameters.category, safeMode);
    const dateIso = normalizeDailyDateIso(parameters.date);
    const cacheKey = `news:joke:${dateIso}:${lang}:${category}:${safeMode ? 'safe' : 'open'}`;

    return serverCache.getOrLoad<DailyJokePayload>(
        cacheKey,
        {
            ttlMs: DAILY_CONTENT_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            try {
                const response = await fetchJokeApiDaily({
                    lang,
                    category,
                    safeMode,
                });

                if (!response.error) {
                    const isSafe = response.safe !== false && !hasUnsafeJokeFlags(response.flags);
                    if (!safeMode || isSafe) {
                        const resolvedCategory = normalizeJokeCategory(
                            response.category || category,
                            safeMode,
                        );
                        if (response.type === 'single' && response.joke) {
                            const cleanedJoke = cleanPlainDailyText(response.joke);
                            if (cleanedJoke) {
                                return {
                                    dateIso,
                                    lang,
                                    category: resolvedCategory,
                                    type: 'single',
                                    joke: cleanedJoke,
                                    safe: isSafe,
                                    source: 'jokeapi',
                                };
                            }
                        } else if (
                            response.type === 'twopart' &&
                            response.setup &&
                            response.delivery
                        ) {
                            const cleanedSetup = cleanPlainDailyText(response.setup);
                            const cleanedDelivery = cleanPlainDailyText(response.delivery);
                            if (cleanedSetup && cleanedDelivery) {
                                return {
                                    dateIso,
                                    lang,
                                    category: resolvedCategory,
                                    type: 'twopart',
                                    setup: cleanedSetup,
                                    delivery: cleanedDelivery,
                                    safe: isSafe,
                                    source: 'jokeapi',
                                };
                            }
                        }
                    }
                }
            } catch {
                // Fall back to curated deterministic daily pool below
            }

            return getFallbackDailyJoke({
                dateIso,
                lang,
                category,
                safeMode,
            });
        },
    );
}

export async function getDailyQuote(parameters: {
    lang?: string;
    date?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<DailyQuotePayload>> {
    const lang = normalizeDailyLanguage(parameters.lang);
    const dateIso = normalizeDailyDateIso(parameters.date);
    const cacheKey = `news:quote:${dateIso}:${lang}`;

    return serverCache.getOrLoad<DailyQuotePayload>(
        cacheKey,
        {
            ttlMs: DAILY_CONTENT_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            if (lang === 'en') {
                try {
                    const entries = await fetchZenQuoteToday();
                    const first = Array.isArray(entries) ? entries[0] : undefined;
                    const text = first?.q ? cleanPlainDailyText(first.q) : '';
                    const author = first?.a ? cleanPlainDailyText(first.a) : '';
                    if (
                        text &&
                        author &&
                        !/too many requests|zenquotes\.io/i.test(text) &&
                        !/zenquotes\.io/i.test(author)
                    ) {
                        return {
                            dateIso,
                            lang,
                            text,
                            author,
                            source: 'zenquotes',
                        };
                    }
                } catch {
                    // Fall back to curated deterministic daily pool below
                }
            } else {
                try {
                    const wikiResponse = await fetchWikiquoteMainPageHtml('de');
                    const rawHtml = wikiResponse.parse?.text?.['*'] || '';
                    const parsed = parseWikiquoteHauptseiteHtml(rawHtml);
                    if (parsed) {
                        return {
                            dateIso,
                            lang,
                            text: parsed.text,
                            author: parsed.author,
                            source: 'wikiquote',
                        };
                    }
                } catch {
                    // Fall back to curated deterministic daily pool below
                }
            }

            return getFallbackDailyQuote({
                dateIso,
                lang,
            });
        },
    );
}
