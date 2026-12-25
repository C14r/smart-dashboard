import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

const siteUrl = process.env.DOCS_SITE_URL || 'https://c14r.github.io';
const basePath = process.env.DOCS_BASE_PATH || '/';

export default defineConfig({
    site: siteUrl,
    base: basePath,
    integrations: [
        starlight({
            title: 'Smart Dashboard',
            description:
                'Bilingual documentation, setup guides, and widget reference for the self-hosted Smart Dashboard.',
            defaultLocale: 'root',
            locales: {
                root: {
                    label: 'Deutsch',
                    lang: 'de',
                },
                en: {
                    label: 'English',
                    lang: 'en',
                },
            },
            social: {
                github: 'https://github.com/C14r/smart-dashboard',
            },
            editLink: {
                baseUrl: 'https://github.com/C14r/smart-dashboard/edit/main/docs/',
            },
            customCss: ['./src/styles/custom.css'],
            sidebar: [
                {
                    label: 'Grundlagen',
                    translations: { en: 'Guides' },
                    autogenerate: { directory: 'guides' },
                },
                {
                    label: 'Widget-Katalog',
                    translations: { en: 'Widget Catalog' },
                    link: '/widgets/',
                },
                {
                    label: 'Pakete & Integrationen',
                    translations: { en: 'Packages & Integrations' },
                    autogenerate: { directory: 'packages' },
                },
                {
                    label: 'Projekt',
                    translations: { en: 'Project' },
                    items: [
                        { label: 'Changelog', link: '/changelog/' },
                        { label: 'Roadmap', link: '/roadmap/' },
                    ],
                },
            ],
        }),
    ],
});
