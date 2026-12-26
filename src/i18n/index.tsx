import React, { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import deJson from '@/locales/de.json';
import enJson from '@/locales/en.json';
import { resolveWidgetAppearance, type WidgetAppearance } from '@/services/dashboardLinkHelpers';
import type {
    AppLanguage,
    DashboardPackageManifest,
    ScreenConfig,
    ScreenKey,
    WidgetCatalogItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

type PackageLookupFunction = (slug: string) => DashboardPackageManifest | undefined;
type WidgetPackageSlugFunction = (type: string) => string;
let lookupPackageBySlug: PackageLookupFunction = () => undefined;
let lookupWidgetPackageSlug: WidgetPackageSlugFunction = (type: string) => {
    const index = type.indexOf(':');
    return index === -1 ? 'core' : type.slice(0, index);
};

export function registerI18nPackageLookup(function_: PackageLookupFunction): void {
    lookupPackageBySlug = function_;
}

export function registerI18nWidgetPackageLookup(function_: WidgetPackageSlugFunction): void {
    lookupWidgetPackageSlug = function_;
}

function getWidgetPackageSlug(type: string): string {
    return lookupWidgetPackageSlug(type);
}

export type TranslationSchema = typeof deJson;

// Compile-time schema parity check: TypeScript fails if en.json misses or mismatches any key from de.json
const enMessages: TranslationSchema = enJson;

export interface LanguageDescriptor {
    code: AppLanguage;
    nativeLabel: string;
    intlLocale: string;
    messages: TranslationSchema;
}

export const SUPPORTED_LANGUAGES: Record<AppLanguage, LanguageDescriptor> = {
    de: {
        code: 'de',
        nativeLabel: deJson.meta.nativeLabel,
        intlLocale: deJson.meta.intlLocale,
        messages: deJson,
    },
    en: {
        code: 'en',
        nativeLabel: enMessages.meta.nativeLabel,
        intlLocale: enMessages.meta.intlLocale,
        messages: enMessages,
    },
};

export const LANGUAGE_OPTIONS: LanguageDescriptor[] = [
    SUPPORTED_LANGUAGES.de,
    SUPPORTED_LANGUAGES.en,
];

type LeafKeys<T, Prefix extends string = ''> = {
    [K in keyof T & string]: T[K] extends string
        ? `${Prefix}${K}`
        : T[K] extends readonly unknown[]
          ? never
          : T[K] extends Record<string, unknown>
            ? LeafKeys<T[K], `${Prefix}${K}.`>
            : never;
}[keyof T & string];

export type TranslationKey = LeafKeys<TranslationSchema>;

export function normalizeAppLanguage(raw: unknown): AppLanguage {
    return raw === 'en' ? 'en' : 'de';
}

export function getMessages(lang: AppLanguage = 'de'): TranslationSchema {
    return SUPPORTED_LANGUAGES[normalizeAppLanguage(lang)].messages;
}

export function getIntlLocale(lang: AppLanguage = 'de'): string {
    return SUPPORTED_LANGUAGES[normalizeAppLanguage(lang)].intlLocale;
}

function getNestedValue(object: unknown, key: string): unknown {
    const parts = key.split('.');
    let current: unknown = object;
    for (const part of parts) {
        if (current && typeof current === 'object' && part in current) {
            current = (current as Record<string, unknown>)[part];
        } else {
            return undefined;
        }
    }
    return current;
}

export function interpolate(template: string, variables?: Record<string, string | number>): string {
    if (!variables) {
        return template;
    }
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
        if (token in variables) {
            return String(variables[token]);
        }
        return match;
    });
}

export function translate(
    lang: AppLanguage,
    key: TranslationKey | (string & {}),
    variables?: Record<string, string | number>,
): string {
    const messages = getMessages(lang);
    const value = getNestedValue(messages, key);
    if (typeof value === 'string') {
        return interpolate(value, variables);
    }
    const fallbackValue = getNestedValue(deJson, key);
    if (typeof fallbackValue === 'string') {
        return interpolate(fallbackValue, variables);
    }
    return key;
}

type BuiltinScreenKey = keyof TranslationSchema['screens']['builtin'];
type CatalogItemKey = keyof TranslationSchema['catalog']['items'];
type DefaultWidgetKey = keyof TranslationSchema['catalog']['defaultWidgets'];

const TYPE_TO_CATALOG_KEY = new Map<string, CatalogItemKey>([
    ['clock', 'cat-clock'],
    ['stopwatch', 'cat-stopwatch'],
    ['countdown', 'cat-countdown'],
    ['todo', 'cat-todo'],
    ['notes', 'cat-notes'],
    ['bookmark', 'cat-bookmark'],
    ['dashboard', 'cat-dashboard'],
    ['daily-verse', 'cat-daily-verse'],
    ['back', 'cat-back'],
    ['prev-dashboard', 'cat-prev-dashboard'],
    ['next-dashboard', 'cat-next-dashboard'],
    ['settings', 'cat-settings'],
    ['theme', 'cat-theme'],
    ['arrange', 'cat-arrange'],
    ['fullscreen', 'cat-fullscreen'],
    ['packages', 'cat-packages'],
    ['docs', 'cat-docs'],
    ['language', 'cat-language'],
    ['glass', 'cat-glass'],
    ['add-tile', 'cat-add-tile'],
    ['refresh', 'cat-refresh'],
    ['slideshow', 'cat-slideshow'],
    ['screen-switcher', 'cat-screen-switcher'],
    ['search-trigger', 'cat-search-trigger'],
    ['custom-api', 'cat-custom-api'],
    ['webhook', 'cat-webhook'],
    ['host-info', 'cat-host-info'],
    ['empty', 'cat-empty'],
    ['recessed', 'cat-recessed'],
    ['section', 'cat-section'],
    ['divider', 'cat-divider'],
    ['hue:room', 'cat-hue-room'],
    ['hue:light', 'cat-hue-light'],
    ['hue:scene', 'cat-hue-scene'],
    ['fritz:status', 'cat-fritz'],
    ['fritzbox:status', 'cat-fritz'],
    ['fritzbox:devices', 'cat-fritz-devices'],
    ['fritzbox:calls', 'cat-fritz-calls'],
    ['fritzbox:smarthome', 'cat-fritz-smarthome'],
    ['fritzbox:guestwifi', 'cat-fritz-guestwifi'],
    ['fritzbox:traffic', 'cat-fritz-traffic'],
    ['weather:forecast', 'cat-weather'],
    ['news:rss', 'cat-rss'],
    ['news:wiki', 'cat-wiki'],
    ['news:wiki-potd', 'cat-wiki-potd'],
    ['news:wiki-onthisday', 'cat-wiki-onthisday'],
    ['news:wiki-mostread', 'cat-wiki-mostread'],
    ['news:wiki-news', 'cat-wiki-news'],
    ['news:joke', 'cat-news-joke'],
    ['news:quote', 'cat-news-quote'],
    ['docker:containers', 'cat-docker-containers'],
    ['docker:stacks', 'cat-docker-stacks'],
    ['docker:host', 'cat-docker-host'],
    ['uptime', 'cat-services'],
    ['ip', 'cat-ip'],
    ['finance:stocks', 'cat-stocks'],
    ['finance:fx', 'cat-fx'],
    ['sports:club', 'cat-sports-club'],
    ['calendar:events', 'cat-calendar'],
    ['calendar:agenda', 'cat-calendar-agenda'],
    ['calendar:month', 'cat-calendar-month'],
    ['calendar:clock-month', 'cat-calendar-clock-month'],
    ['calendar:countdown', 'cat-calendar-countdown'],
    ['household:waste', 'cat-waste'],
    ['household:shopping', 'cat-shopping'],
    ['household:meals', 'cat-meals'],
    ['household:timetable', 'cat-timetable'],
    ['mail:imap', 'cat-imap'],
    ['shop:shopify', 'cat-shopify'],
    ['shop:orders', 'cat-shop-orders'],
    ['shop:inventory', 'cat-shop-inventory'],
    ['shop:bestsellers', 'cat-shop-bestsellers'],
    ['shop:customers', 'cat-shop-customers'],
]);

const LEGACY_WIDGET_TITLES_BY_TYPE: Record<string, string[]> = {
    todo: ['To-Do-Liste', 'To-Do List'],
    notes: ['Notizfeld'],
    back: ['Zurück zum Start', 'Back to Home'],
    settings: ['Einstellungen-Kachel', 'Einstellungs-Kachel', 'Settings Tile'],
    theme: ['Hell / Dunkel Kachel', 'Light / Dark Tile', 'Hell / Dunkel', 'Light / Dark'],
    countdown: ['Countdown-Timer', 'Countdown Timer'],
    bookmark: ['Lesezeichen / Web-Link', 'Bookmark / Web Link'],
    'custom-api': ['Custom API / JSON'],
    webhook: ['Webhook / Schalter', 'Webhook / Switch'],
    uptime: ['Dienst-Checks', 'Service Checks'],
    'host-info': ['Host-System & Uptime', 'Host System & Uptime'],
    section: ['Abschnitts-Überschrift', 'Section Heading'],
    'fritzbox:devices': ['Heimnetz & Geräte', 'Home Network & Devices'],
    'fritzbox:guestwifi': ['Gast-WLAN & QR-Code', 'Guest Wi-Fi & QR Code'],
    'fritzbox:traffic': ['Live-Traffic & DSL', 'Live Traffic & DSL'],
    'news:wiki-potd': ['Bild des Tages', 'Picture of the Day'],
    'news:wiki-onthisday': ['Was geschah heute', 'On This Day'],
    'news:wiki-mostread': ['Meistgelesene Artikel', 'Most Read Articles'],
    'news:wiki-news': ['Aktuelle Ereignisse', 'In the News'],
    'mail:imap': ['IMAP Posteingang', 'IMAP Inbox'],
    'shop:orders': ['Bestellungen', 'Orders'],
    'shop:inventory': ['Lagerbestand', 'Inventory'],
    'shop:bestsellers': ['Bestseller', 'Bestsellers'],
    'shop:customers': ['Kunden & Kennzahlen', 'Customers & KPIs'],
};

function matchesAnyLocaleValue(
    value: string | undefined,
    candidates: Array<string | undefined>,
): boolean {
    if (typeof value !== 'string') {
        return false;
    }
    return candidates.some((candidate) => typeof candidate === 'string' && candidate === value);
}

const LEGACY_BUILTIN_SCREEN_TITLES: Partial<Record<BuiltinScreenKey, string[]>> = {
    news: ['Nachrichten & Wissen', 'News & Knowledge'],
    finance: ['Finanzen & Kurse', 'Finance & Markets'],
    sports: ['Sport & Vereine', 'Sports & Clubs'],
    calendar: ['Kalender & Familie', 'Calendar & Family'],
    mail: ['E-Mail (IMAP)', 'Email (IMAP)'],
    shop: ['Shopify Shop', 'Shopify Store'],
};

const LEGACY_BUILTIN_SCREEN_DESCRIPTIONS: Partial<Record<BuiltinScreenKey, string[]>> = {
    news: [
        'Alle Widgets des Pakets Nachrichten & Wissen im Überblick',
        'Overview of all widgets in the News & Knowledge package',
    ],
    finance: [
        'Alle Widgets des Pakets Finanzen & Kurse im Überblick',
        'Overview of all widgets in the Finance & Markets package',
    ],
    sports: [
        'Alle Widgets des Pakets Sport & Vereine im Überblick',
        'Overview of all widgets in the Sports & Clubs package',
    ],
    calendar: [
        'Alle Widgets des Pakets Kalender & Familie im Überblick',
        'Overview of all widgets in the Calendar & Family package',
    ],
    mail: [
        'Alle Widgets des Pakets E-Mail (IMAP) im Überblick',
        'Overview of all widgets in the Email (IMAP) package',
    ],
    shop: [
        'Alle Widgets des Pakets Shopify Shop im Überblick',
        'Overview of all widgets in the Shopify Store package',
    ],
};

export function resolveScreenTitle(
    screen: Pick<ScreenConfig, 'key' | 'title'>,
    lang: AppLanguage,
): string {
    const messages = getMessages(lang);
    const key = screen.key as BuiltinScreenKey;
    if (key in deJson.screens.builtin) {
        const deTitle = deJson.screens.builtin[key].title;
        const enTitle = enMessages.screens.builtin[key].title;
        const legacyTitles = LEGACY_BUILTIN_SCREEN_TITLES[key] ?? [];
        if (matchesAnyLocaleValue(screen.title, [deTitle, enTitle, ...legacyTitles])) {
            return messages.screens.builtin[key].title;
        }
        if (
            key === 'main' &&
            matchesAnyLocaleValue(screen.title, [
                deJson.screens.prodMainTitle,
                enMessages.screens.prodMainTitle,
            ])
        ) {
            return messages.screens.prodMainTitle;
        }
    }

    const customMatch = /^(?:Neues Dashboard|New Dashboard)(?:\s+(\d+))?$/.exec(screen.title);
    if (customMatch) {
        return customMatch[1]
            ? interpolate(messages.screens.customDefaultTitleWithSeq, { seq: customMatch[1] })
            : messages.screens.customDefaultTitle;
    }

    const packageManifest = lookupPackageBySlug(screen.key);
    if (packageManifest) {
        const candidates = [
            packageManifest.name,
            packageManifest.locales?.de?.name,
            packageManifest.locales?.en?.name,
        ];
        if (matchesAnyLocaleValue(screen.title, candidates)) {
            return getLocalizedPackageName(screen.key, lang);
        }
    }

    return screen.title;
}

export function resolveScreenDescription(
    screen: Pick<ScreenConfig, 'key' | 'description'>,
    lang: AppLanguage,
): string {
    const messages = getMessages(lang);
    const key = screen.key as BuiltinScreenKey;
    if (key in deJson.screens.builtin) {
        const deDesc = deJson.screens.builtin[key].description;
        const enDesc = enMessages.screens.builtin[key].description;
        const legacyDescs = LEGACY_BUILTIN_SCREEN_DESCRIPTIONS[key] ?? [];
        if (matchesAnyLocaleValue(screen.description, [deDesc, enDesc, ...legacyDescs])) {
            return messages.screens.builtin[key].description;
        }
        if (
            key === 'main' &&
            matchesAnyLocaleValue(screen.description, [
                deJson.screens.prodMainDesc,
                enMessages.screens.prodMainDesc,
            ])
        ) {
            return messages.screens.prodMainDesc;
        }
    }

    if (
        matchesAnyLocaleValue(screen.description, [
            deJson.screens.customDefaultDesc,
            enMessages.screens.customDefaultDesc,
        ])
    ) {
        return messages.screens.customDefaultDesc;
    }

    const packageManifest = lookupPackageBySlug(screen.key);
    if (packageManifest) {
        const packageDeName = getLocalizedPackageName(screen.key, 'de');
        const packageEnName = getLocalizedPackageName(screen.key, 'en');
        const candidates = [
            interpolate(deJson.screens.packageDescTemplate, { pkgName: packageManifest.name }),
            interpolate(deJson.screens.packageDescTemplate, { pkgName: packageDeName }),
            interpolate(enMessages.screens.packageDescTemplate, { pkgName: packageManifest.name }),
            interpolate(enMessages.screens.packageDescTemplate, { pkgName: packageEnName }),
        ];
        if (matchesAnyLocaleValue(screen.description, candidates)) {
            return interpolate(messages.screens.packageDescTemplate, {
                pkgName: getLocalizedPackageName(screen.key, lang),
            });
        }
    }

    return screen.description;
}

export function resolveWidgetText(
    widget: Pick<WidgetInstanceConfig, 'id' | 'type' | 'title' | 'subtitle' | 'detailLabel'>,
    lang: AppLanguage,
): {
    title: string;
    subtitle?: string;
    detailLabel?: string;
} {
    const messages = getMessages(lang);
    const widgetKey = widget.id as DefaultWidgetKey;
    const catKey = TYPE_TO_CATALOG_KEY.get(widget.type);

    const hasDefaultWidget = widgetKey in deJson.catalog.defaultWidgets;
    const deDef = hasDefaultWidget ? deJson.catalog.defaultWidgets[widgetKey] : undefined;
    const enDef = hasDefaultWidget ? enMessages.catalog.defaultWidgets[widgetKey] : undefined;
    const msgDef = hasDefaultWidget ? messages.catalog.defaultWidgets[widgetKey] : undefined;

    const deCat = catKey ? deJson.catalog.items[catKey] : undefined;
    const enCat = catKey ? enMessages.catalog.items[catKey] : undefined;
    const messageCat = catKey ? messages.catalog.items[catKey] : undefined;

    const legacyTitles = LEGACY_WIDGET_TITLES_BY_TYPE[widget.type] ?? [];
    let resolvedTitle = widget.title;

    if (
        deDef &&
        enDef &&
        msgDef &&
        matchesAnyLocaleValue(widget.title, [deDef.title, enDef.title, ...legacyTitles])
    ) {
        resolvedTitle = msgDef.title;
    } else if (
        widget.type === 'back' &&
        matchesAnyLocaleValue(widget.title, [
            deJson.catalog.defaultWidgets.backBuiltin.title,
            enMessages.catalog.defaultWidgets.backBuiltin.title,
            ...legacyTitles,
        ])
    ) {
        resolvedTitle = messages.catalog.defaultWidgets.backBuiltin.title;
    } else if (
        widget.type === 'settings' &&
        matchesAnyLocaleValue(widget.title, [
            deJson.catalog.defaultWidgets.settingsBuiltin.title,
            enMessages.catalog.defaultWidgets.settingsBuiltin.title,
            ...legacyTitles,
        ])
    ) {
        resolvedTitle = messages.catalog.defaultWidgets.settingsBuiltin.title;
    } else if (
        widget.type === 'dashboard' &&
        matchesAnyLocaleValue(widget.title, [
            deJson.catalog.defaultWidgets.dashboardHomeBuiltin.title,
            enMessages.catalog.defaultWidgets.dashboardHomeBuiltin.title,
        ])
    ) {
        resolvedTitle = messages.catalog.defaultWidgets.dashboardHomeBuiltin.title;
    } else if (
        deCat &&
        enCat &&
        messageCat &&
        matchesAnyLocaleValue(widget.title, [deCat.title, enCat.title, ...legacyTitles])
    ) {
        resolvedTitle = messageCat.title;
    } else if (widget.type === 'bookmark') {
        const linkMatch = /^(?:Neuer Link|New Link)\s+(\d+)$/.exec(widget.title);
        if (linkMatch) {
            resolvedTitle = interpolate(messages.catalog.newLinkTitle, { seq: linkMatch[1] });
        }
    }

    const readOptionalString = (
        object: unknown,
        property: 'subtitle' | 'detailLabel',
    ): string | undefined => {
        if (!object || typeof object !== 'object') {
            return undefined;
        }
        const value = (object as Record<string, unknown>)[property];
        return typeof value === 'string' ? value : undefined;
    };

    const packageManifest = lookupPackageBySlug(getWidgetPackageSlug(widget.type));
    const packageCatalogItem = packageManifest?.widgets.find((item) => item.type === widget.type);
    const dePackageItem = packageCatalogItem
        ? packageManifest?.locales?.de?.items?.[packageCatalogItem.key] ||
          packageManifest?.locales?.de?.items?.[widget.type]
        : undefined;
    const enPackageItem = packageCatalogItem
        ? packageManifest?.locales?.en?.items?.[packageCatalogItem.key] ||
          packageManifest?.locales?.en?.items?.[widget.type]
        : undefined;
    const activePackageItem = packageCatalogItem
        ? packageManifest?.locales?.[lang]?.items?.[packageCatalogItem.key] ||
          packageManifest?.locales?.[lang]?.items?.[widget.type]
        : undefined;

    if (
        resolvedTitle === widget.title &&
        activePackageItem?.title &&
        matchesAnyLocaleValue(widget.title, [
            packageCatalogItem?.title,
            dePackageItem?.title,
            enPackageItem?.title,
        ])
    ) {
        resolvedTitle = activePackageItem.title;
    }

    let resolvedSubtitle = widget.subtitle;
    if (widget.subtitle !== undefined) {
        const deSub =
            readOptionalString(deDef, 'subtitle') ?? readOptionalString(deCat, 'subtitle');
        const enSub =
            readOptionalString(enDef, 'subtitle') ?? readOptionalString(enCat, 'subtitle');
        const messageSub =
            readOptionalString(msgDef, 'subtitle') ?? readOptionalString(messageCat, 'subtitle');
        if (messageSub && matchesAnyLocaleValue(widget.subtitle, [deSub, enSub])) {
            resolvedSubtitle = messageSub;
        } else if (
            activePackageItem?.subtitle &&
            matchesAnyLocaleValue(widget.subtitle, [
                packageCatalogItem?.subtitle,
                dePackageItem?.subtitle,
                enPackageItem?.subtitle,
            ])
        ) {
            resolvedSubtitle = activePackageItem.subtitle;
        }
    }

    let resolvedDetailLabel = widget.detailLabel;
    if (widget.detailLabel !== undefined) {
        const deDetail =
            readOptionalString(deDef, 'detailLabel') ?? readOptionalString(deCat, 'detailLabel');
        const enDetail =
            readOptionalString(enDef, 'detailLabel') ?? readOptionalString(enCat, 'detailLabel');
        const messageDetail =
            readOptionalString(msgDef, 'detailLabel') ??
            readOptionalString(messageCat, 'detailLabel');
        if (messageDetail && matchesAnyLocaleValue(widget.detailLabel, [deDetail, enDetail])) {
            resolvedDetailLabel = messageDetail;
        } else if (
            activePackageItem?.detailLabel &&
            matchesAnyLocaleValue(widget.detailLabel, [
                packageCatalogItem?.detailLabel,
                dePackageItem?.detailLabel,
                enPackageItem?.detailLabel,
            ])
        ) {
            resolvedDetailLabel = activePackageItem.detailLabel;
        }
    }

    return {
        title: resolvedTitle,
        subtitle: resolvedSubtitle,
        detailLabel: resolvedDetailLabel,
    };
}

export function resolveLocalizedWidgetAppearance(
    widget: WidgetInstanceConfig,
    screensConfig: Record<ScreenKey, ScreenConfig> | undefined,
    lang: AppLanguage,
): WidgetAppearance {
    return resolveWidgetAppearance(widget, screensConfig, {
        resolveScreenTitle: (screen) => resolveScreenTitle(screen, lang),
        resolveWidgetText: (entry) => resolveWidgetText(entry, lang),
    });
}

export function resolveCatalogItemText(
    item: WidgetCatalogItem,
    lang: AppLanguage,
): {
    title: string;
    description: string;
    subtitle?: string;
    detailLabel?: string;
    category?: string;
} {
    const messages = getMessages(lang);
    const catKey = item.key as CatalogItemKey;
    const localized = catKey in messages.catalog.items ? messages.catalog.items[catKey] : undefined;

    const category =
        item.category && item.category in messages.subcategories
            ? messages.subcategories[item.category as keyof TranslationSchema['subcategories']]
            : item.category;

    if (!localized) {
        const packageLocaleItems = lookupPackageBySlug(item.pkg)?.locales?.[lang]?.items;
        const packageLocalized = packageLocaleItems?.[item.key] || packageLocaleItems?.[item.type];
        if (packageLocalized) {
            return {
                title: packageLocalized.title || item.title,
                description: packageLocalized.description || item.description,
                subtitle: packageLocalized.subtitle ?? item.subtitle,
                detailLabel: packageLocalized.detailLabel ?? item.detailLabel,
                category,
            };
        }

        return {
            title: item.title,
            description: item.description,
            subtitle: item.subtitle,
            detailLabel: item.detailLabel,
            category,
        };
    }

    const localizedRecord = localized as Record<string, unknown>;
    return {
        title: localized.title,
        description: localized.description,
        subtitle:
            typeof localizedRecord.subtitle === 'string' ? localizedRecord.subtitle : item.subtitle,
        detailLabel:
            typeof localizedRecord.detailLabel === 'string'
                ? localizedRecord.detailLabel
                : item.detailLabel,
        category,
    };
}

export function getLocalizedPackageName(slug: string, lang: AppLanguage): string {
    if (slug === 'all') {
        return getMessages(lang).addWidget.allPackages;
    }
    const packageMessages = getMessages(lang).packages as Record<string, { name?: string }>;
    return (
        packageMessages[slug]?.name ||
        lookupPackageBySlug(slug)?.locales?.[lang]?.name ||
        lookupPackageBySlug(slug)?.name ||
        slug
    );
}

export function getLocalizedPackageDescription(slug: string, lang: AppLanguage): string {
    const descriptions = getMessages(lang).packageManager.descriptions as Record<string, string>;
    if (descriptions[slug]) {
        return descriptions[slug];
    }
    const package_ = lookupPackageBySlug(slug);
    return package_?.locales?.[lang]?.description || package_?.description || '';
}

export function resolveSearchPlaceholder(rawPlaceholder: string, lang: AppLanguage): string {
    if (
        !rawPlaceholder.trim() ||
        matchesAnyLocaleValue(rawPlaceholder, [
            deJson.shell.searchPlaceholderDefault,
            enMessages.shell.searchPlaceholderDefault,
            'Suche, ?Bang oder !Direktaufruf...',
            'Search, ?Bang or !Shortcut...',
        ])
    ) {
        return getMessages(lang).shell.searchPlaceholderDefault;
    }
    return rawPlaceholder;
}

export interface I18nContextValue {
    lang: AppLanguage;
    intlLocale: string;
    messages: TranslationSchema;
    t: (key: TranslationKey | (string & {}), variables?: Record<string, string | number>) => string;
    formatDate: (date: Date | number | string, options?: Intl.DateTimeFormatOptions) => string;
    formatTime: (date: Date | number | string, options?: Intl.DateTimeFormatOptions) => string;
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
}

const I18nContext = createContext<I18nContextValue>({
    lang: 'de',
    intlLocale: 'de-DE',
    messages: deJson,
    t: (key, variables) => translate('de', key, variables),
    formatDate: (d, options) => new Date(d).toLocaleDateString('de-DE', options),
    formatTime: (d, options) => new Date(d).toLocaleTimeString('de-DE', options),
    formatNumber: (n, options) => new Intl.NumberFormat('de-DE', options).format(n),
});

interface I18nProviderProps {
    language: AppLanguage;
    children: React.ReactNode;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({ language, children }) => {
    const lang = normalizeAppLanguage(language);
    const descriptor = SUPPORTED_LANGUAGES[lang];
    const intlLocale = descriptor.intlLocale;
    const messages = descriptor.messages;

    useEffect(() => {
        document.documentElement.lang = lang;
    }, [lang]);

    const t = useCallback(
        (key: TranslationKey | (string & {}), variables?: Record<string, string | number>) =>
            translate(lang, key, variables),
        [lang],
    );

    const formatDate = useCallback(
        (date: Date | number | string, options?: Intl.DateTimeFormatOptions) =>
            new Date(date).toLocaleDateString(intlLocale, options),
        [intlLocale],
    );

    const formatTime = useCallback(
        (date: Date | number | string, options?: Intl.DateTimeFormatOptions) =>
            new Date(date).toLocaleTimeString(intlLocale, options),
        [intlLocale],
    );

    const formatNumber = useCallback(
        (value: number, options?: Intl.NumberFormatOptions) =>
            new Intl.NumberFormat(intlLocale, options).format(value),
        [intlLocale],
    );

    const value = useMemo<I18nContextValue>(
        () => ({
            lang,
            intlLocale,
            messages,
            t,
            formatDate,
            formatTime,
            formatNumber,
        }),
        [formatDate, formatNumber, formatTime, intlLocale, lang, messages, t],
    );

    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
    return useContext(I18nContext);
}
