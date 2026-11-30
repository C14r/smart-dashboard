import React, { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import deJson from '@/locales/de.json';
import enJson from '@/locales/en.json';
import type {
    AppLanguage,
    DashboardPackageManifest,
    ScreenConfig,
    WidgetCatalogItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

type PackageLookupFn = (slug: string) => DashboardPackageManifest | undefined;
type WidgetPackageSlugFn = (type: string) => string;
let lookupPackageBySlug: PackageLookupFn = () => undefined;
let lookupWidgetPackageSlug: WidgetPackageSlugFn = (type: string) => {
    const idx = type.indexOf(':');
    return idx === -1 ? 'core' : type.slice(0, idx);
};

export function registerI18nPackageLookup(fn: PackageLookupFn): void {
    lookupPackageBySlug = fn;
}

export function registerI18nWidgetPackageLookup(fn: WidgetPackageSlugFn): void {
    lookupWidgetPackageSlug = fn;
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

function getNestedValue(obj: unknown, key: string): unknown {
    const parts = key.split('.');
    let current: unknown = obj;
    for (const part of parts) {
        if (current && typeof current === 'object' && part in current) {
            current = (current as Record<string, unknown>)[part];
        } else {
            return undefined;
        }
    }
    return current;
}

export function interpolate(
    template: string,
    vars?: Record<string, string | number>,
): string {
    if (!vars) return template;
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
        if (token in vars) {
            return String(vars[token]);
        }
        return match;
    });
}

export function translate(
    lang: AppLanguage,
    key: TranslationKey | (string & {}),
    vars?: Record<string, string | number>,
): string {
    const messages = getMessages(lang);
    const val = getNestedValue(messages, key);
    if (typeof val === 'string') {
        return interpolate(val, vars);
    }
    const fallbackVal = getNestedValue(deJson, key);
    if (typeof fallbackVal === 'string') {
        return interpolate(fallbackVal, vars);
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
    ['weather:forecast', 'cat-weather'],
    ['news:rss', 'cat-rss'],
    ['news:wiki', 'cat-wiki'],
    ['news:wiki-potd', 'cat-wiki-potd'],
    ['news:wiki-onthisday', 'cat-wiki-onthisday'],
    ['news:wiki-mostread', 'cat-wiki-mostread'],
    ['news:wiki-news', 'cat-wiki-news'],
    ['homelab:proxmox', 'cat-proxmox'],
    ['homelab:portainer', 'cat-portainer'],
    ['homelab:uptime', 'cat-services'],
    ['homelab:ip', 'cat-ip'],
    ['finance:stocks', 'cat-stocks'],
    ['finance:fx', 'cat-fx'],
    ['sports:club', 'cat-sports-club'],
    ['calendar:events', 'cat-calendar'],
    ['calendar:waste', 'cat-waste'],
    ['mail:imap', 'cat-imap'],
    ['shop:shopify', 'cat-shopify'],
]);

const LEGACY_WIDGET_TITLES_BY_TYPE: Record<string, string[]> = {
    todo: ['To-Do-Liste', 'To-Do List'],
    notes: ['Notizfeld'],
    back: ['Zurück zum Start', 'Back to Home'],
    settings: ['Einstellungen-Kachel', 'Einstellungs-Kachel', 'Settings Tile'],
    theme: ['Hell / Dunkel Kachel', 'Light / Dark Tile'],
};

function matchesAnyLocaleValue(value: string | undefined, candidates: Array<string | undefined>): boolean {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    return candidates.some((c) => typeof c === 'string' && c.trim() === trimmed);
}

export function resolveScreenTitle(
    screen: Pick<ScreenConfig, 'key' | 'title'>,
    lang: AppLanguage,
): string {
    const messages = getMessages(lang);
    const key = screen.key as BuiltinScreenKey;
    if (key in deJson.screens.builtin) {
        const deTitle = deJson.screens.builtin[key].title;
        const enTitle = enMessages.screens.builtin[key].title;
        if (matchesAnyLocaleValue(screen.title, [deTitle, enTitle])) {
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

    const customMatch = /^(?:Neues Dashboard|New Dashboard)(?:\s+(\d+))?$/.exec(
        screen.title.trim(),
    );
    if (customMatch) {
        return customMatch[1]
            ? interpolate(messages.screens.customDefaultTitleWithSeq, { seq: customMatch[1] })
            : messages.screens.customDefaultTitle;
    }

    const pkgManifest = lookupPackageBySlug(screen.key);
    if (pkgManifest) {
        const candidates = [
            pkgManifest.name,
            pkgManifest.locales?.de?.name,
            pkgManifest.locales?.en?.name,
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
        if (matchesAnyLocaleValue(screen.description, [deDesc, enDesc])) {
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

    const pkgManifest = lookupPackageBySlug(screen.key);
    if (pkgManifest) {
        const pkgDeName = getLocalizedPackageName(screen.key, 'de');
        const pkgEnName = getLocalizedPackageName(screen.key, 'en');
        const candidates = [
            interpolate(deJson.screens.packageDescTemplate, { pkgName: pkgManifest.name }),
            interpolate(deJson.screens.packageDescTemplate, { pkgName: pkgDeName }),
            interpolate(enMessages.screens.packageDescTemplate, { pkgName: pkgManifest.name }),
            interpolate(enMessages.screens.packageDescTemplate, { pkgName: pkgEnName }),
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
    widget: Pick<
        WidgetInstanceConfig,
        'id' | 'type' | 'title' | 'subtitle' | 'detailLabel'
    >,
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
    const msgCat = catKey ? messages.catalog.items[catKey] : undefined;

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
        msgCat &&
        matchesAnyLocaleValue(widget.title, [deCat.title, enCat.title, ...legacyTitles])
    ) {
        resolvedTitle = msgCat.title;
    } else if (widget.type === 'bookmark') {
        const linkMatch = /^(?:Neuer Link|New Link)\s+(\d+)$/.exec(widget.title.trim());
        if (linkMatch) {
            resolvedTitle = interpolate(messages.catalog.newLinkTitle, { seq: linkMatch[1] });
        }
    }

    const readOptionalString = (
        obj: unknown,
        prop: 'subtitle' | 'detailLabel',
    ): string | undefined => {
        if (!obj || typeof obj !== 'object') return undefined;
        const val = (obj as Record<string, unknown>)[prop];
        return typeof val === 'string' ? val : undefined;
    };

    const pkgManifest = lookupPackageBySlug(getWidgetPackageSlug(widget.type));
    const pkgCatalogItem = pkgManifest?.widgets.find((item) => item.type === widget.type);
    const dePkgItem = pkgCatalogItem
        ? pkgManifest?.locales?.de?.items?.[pkgCatalogItem.key] ||
          pkgManifest?.locales?.de?.items?.[widget.type]
        : undefined;
    const enPkgItem = pkgCatalogItem
        ? pkgManifest?.locales?.en?.items?.[pkgCatalogItem.key] ||
          pkgManifest?.locales?.en?.items?.[widget.type]
        : undefined;
    const activePkgItem = pkgCatalogItem
        ? pkgManifest?.locales?.[lang]?.items?.[pkgCatalogItem.key] ||
          pkgManifest?.locales?.[lang]?.items?.[widget.type]
        : undefined;

    if (
        resolvedTitle === widget.title &&
        activePkgItem?.title &&
        matchesAnyLocaleValue(widget.title, [
            pkgCatalogItem?.title,
            dePkgItem?.title,
            enPkgItem?.title,
        ])
    ) {
        resolvedTitle = activePkgItem.title;
    }

    let resolvedSubtitle = widget.subtitle;
    if (widget.subtitle !== undefined) {
        const deSub = readOptionalString(deDef, 'subtitle') ?? readOptionalString(deCat, 'subtitle');
        const enSub = readOptionalString(enDef, 'subtitle') ?? readOptionalString(enCat, 'subtitle');
        const msgSub =
            readOptionalString(msgDef, 'subtitle') ?? readOptionalString(msgCat, 'subtitle');
        if (msgSub && matchesAnyLocaleValue(widget.subtitle, [deSub, enSub])) {
            resolvedSubtitle = msgSub;
        } else if (
            activePkgItem?.subtitle &&
            matchesAnyLocaleValue(widget.subtitle, [
                pkgCatalogItem?.subtitle,
                dePkgItem?.subtitle,
                enPkgItem?.subtitle,
            ])
        ) {
            resolvedSubtitle = activePkgItem.subtitle;
        }
    }

    let resolvedDetailLabel = widget.detailLabel;
    if (widget.detailLabel !== undefined) {
        const deDetail =
            readOptionalString(deDef, 'detailLabel') ?? readOptionalString(deCat, 'detailLabel');
        const enDetail =
            readOptionalString(enDef, 'detailLabel') ?? readOptionalString(enCat, 'detailLabel');
        const msgDetail =
            readOptionalString(msgDef, 'detailLabel') ?? readOptionalString(msgCat, 'detailLabel');
        if (msgDetail && matchesAnyLocaleValue(widget.detailLabel, [deDetail, enDetail])) {
            resolvedDetailLabel = msgDetail;
        } else if (
            activePkgItem?.detailLabel &&
            matchesAnyLocaleValue(widget.detailLabel, [
                pkgCatalogItem?.detailLabel,
                dePkgItem?.detailLabel,
                enPkgItem?.detailLabel,
            ])
        ) {
            resolvedDetailLabel = activePkgItem.detailLabel;
        }
    }

    return {
        title: resolvedTitle,
        subtitle: resolvedSubtitle,
        detailLabel: resolvedDetailLabel,
    };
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
    const localized =
        catKey in messages.catalog.items ? messages.catalog.items[catKey] : undefined;

    const category =
        item.category && item.category in messages.subcategories
            ? messages.subcategories[item.category as keyof TranslationSchema['subcategories']]
            : item.category;

    if (!localized) {
        const pkgLocaleItems = lookupPackageBySlug(item.pkg)?.locales?.[lang]?.items;
        const pkgLocalized = pkgLocaleItems?.[item.key] || pkgLocaleItems?.[item.type];
        if (pkgLocalized) {
            return {
                title: pkgLocalized.title || item.title,
                description: pkgLocalized.description || item.description,
                subtitle: pkgLocalized.subtitle ?? item.subtitle,
                detailLabel: pkgLocalized.detailLabel ?? item.detailLabel,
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
            typeof localizedRecord.subtitle === 'string'
                ? localizedRecord.subtitle
                : item.subtitle,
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
    const pkgMessages = getMessages(lang).packages as Record<string, { name?: string }>;
    return (
        pkgMessages[slug]?.name ||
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
    const pkg = lookupPackageBySlug(slug);
    return pkg?.locales?.[lang]?.description || pkg?.description || '';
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
    t: (key: TranslationKey | (string & {}), vars?: Record<string, string | number>) => string;
    formatDate: (date: Date | number | string, options?: Intl.DateTimeFormatOptions) => string;
    formatTime: (date: Date | number | string, options?: Intl.DateTimeFormatOptions) => string;
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
}

const I18nContext = createContext<I18nContextValue>({
    lang: 'de',
    intlLocale: 'de-DE',
    messages: deJson,
    t: (key, vars) => translate('de', key, vars),
    formatDate: (d, opts) => new Date(d).toLocaleDateString('de-DE', opts),
    formatTime: (d, opts) => new Date(d).toLocaleTimeString('de-DE', opts),
    formatNumber: (n, opts) => new Intl.NumberFormat('de-DE', opts).format(n),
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
        (key: TranslationKey | (string & {}), vars?: Record<string, string | number>) =>
            translate(lang, key, vars),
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
