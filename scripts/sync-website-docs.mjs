import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(ROOT_DIR, 'docs');
const PACKAGES_DIR = path.join(ROOT_DIR, 'src', 'packages');
const LOCALES_DIR = path.join(ROOT_DIR, 'src', 'locales');
const WEBSITE_DIR = path.join(ROOT_DIR, 'website');
const CONTENT_DOCS_DIR = path.join(WEBSITE_DIR, 'src', 'content', 'docs');
const PUBLIC_IMAGES_DIR = path.join(WEBSITE_DIR, 'public', 'images');

const SIZE_CONSTANTS = {
    COMPACT_SIZES: ['1x1', '2x1', '1x2', '2x2'],
    CLOCK_SIZES: ['1x1', '2x1', '3x1', '2x2', '3x2'],
    BAR_SIZES: ['2x1', '3x1', '2x2', '3x2'],
    WIDE_BAR_SIZES: ['2x1', '3x1', '2x2', '3x2'],
    CARD_SIZES: ['2x2', '3x2', '2x3', '3x3'],
    WIDE_CALENDAR_SIZES: ['4x2', '5x2'],
    MONITOR_SIZES: ['2x2', '3x2', '2x3', '3x3'],
    RSS_SIZES: ['2x2', '3x2', '2x3', '3x3', '2x4', '3x4'],
    WIDE_BOOKMARK_SIZES: ['1x1', '2x1', '3x1', '2x2'],
    CUSTOM_API_SIZES: ['1x1', '2x1', '3x1', '1x2', '2x2', '3x2'],
    NOTE_SIZES: ['2x1', '1x2', '2x2', '3x1', '3x2', '2x3', '3x3'],
    TODO_SIZES: ['2x2', '3x2', '2x3', '3x3'],
    FRITZ_FLEX_SIZES: ['2x1', '3x1', '2x2', '3x2', '2x3', '3x3'],
    LAYOUT_SPACER_SIZES: ['1x1', '2x1', '1x2', '2x2', '3x1', '3x2', '2x3', '3x3'],
};

function ensureDir(dirPath) {
    fs.mkdirSync(dirPath, { recursive: true });
}

function readJson(filePath) {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function escapeYaml(value) {
    return JSON.stringify(String(value ?? ''));
}

function parseSimpleFrontmatter(rawMarkdown) {
    const match = rawMarkdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    if (!match) {
        return { data: {}, body: rawMarkdown };
    }
    const data = {};
    for (const line of match[1].split(/\r?\n/)) {
        const sepIndex = line.indexOf(':');
        if (sepIndex === -1) {
            continue;
        }
        const key = line.slice(0, sepIndex).trim();
        let value = line.slice(sepIndex + 1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        data[key] = value;
    }
    return { data, body: match[2] };
}

function stripDuplicateLeadingH1(body, title) {
    const trimmed = body.trimStart();
    const h1Match = trimmed.match(/^#\s+([^\r\n]+)\r?\n+/);
    if (!h1Match) {
        return trimmed;
    }
    if (h1Match[1].trim().toLowerCase() === title.trim().toLowerCase()) {
        return trimmed.slice(h1Match[0].length);
    }
    return trimmed;
}

function removeGeneratedFiles(targetDir, preserveRelativePaths = new Set()) {
    if (!fs.existsSync(targetDir)) {
        return;
    }
    for (const entry of fs.readdirSync(targetDir, { withFileTypes: true })) {
        const fullPath = path.join(targetDir, entry.name);
        const rel = path.relative(CONTENT_DOCS_DIR, fullPath).replace(/\\/g, '/');
        if (preserveRelativePaths.has(rel)) {
            continue;
        }
        if (entry.isDirectory()) {
            removeGeneratedFiles(fullPath, preserveRelativePaths);
            if (fs.readdirSync(fullPath).length === 0) {
                fs.rmdirSync(fullPath);
            }
        } else if (entry.name.endsWith('.md')) {
            fs.unlinkSync(fullPath);
        }
    }
}

function syncMarkdownDocs(lang, outDir) {
    const sourceDir = path.join(DOCS_DIR, lang);
    if (!fs.existsSync(sourceDir)) {
        return [];
    }
    ensureDir(outDir);
    const files = fs
        .readdirSync(sourceDir)
        .filter((file) => file.endsWith('.md'))
        .sort();
    const synced = [];

    for (const file of files) {
        const raw = fs.readFileSync(path.join(sourceDir, file), 'utf8');
        const { data, body } = parseSimpleFrontmatter(raw);
        const slug = file.replace(/\.md$/, '');
        const title = data.title || slug;
        const description = data.summary || '';
        const order = Number.parseInt(data.order || '50', 10);
        const category = data.category === 'packages' ? 'packages' : 'guides';
        const subdir = category === 'packages' ? 'packages' : 'guides';
        const targetDir = path.join(outDir, subdir);
        ensureDir(targetDir);

        const cleanBody = stripDuplicateLeadingH1(body, title);
        const frontmatterLines = [
            '---',
            `title: ${escapeYaml(title)}`,
            ...(description ? [`description: ${escapeYaml(description)}`] : []),
            'sidebar:',
            `  order: ${Number.isFinite(order) ? order : 50}`,
            '---',
            '',
        ];

        fs.writeFileSync(
            path.join(targetDir, file),
            `${frontmatterLines.join('\n')}${cleanBody}\n`,
            'utf8',
        );
        synced.push({ file, slug, title, description, category, order });
    }

    return synced;
}

function copyDirectoryRecursive(sourceDir, targetDir, copied) {
    ensureDir(targetDir);
    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
        if (entry.name === 'README.md') {
            continue;
        }
        const sourcePath = path.join(sourceDir, entry.name);
        const targetPath = path.join(targetDir, entry.name);
        if (entry.isDirectory()) {
            copyDirectoryRecursive(sourcePath, targetPath, copied);
        } else if (entry.isFile()) {
            fs.copyFileSync(sourcePath, targetPath);
            copied.push(path.relative(path.join(DOCS_DIR, 'images'), sourcePath));
        }
    }
}

function syncImages() {
    const sourceDir = path.join(DOCS_DIR, 'images');
    ensureDir(PUBLIC_IMAGES_DIR);
    if (!fs.existsSync(sourceDir)) {
        return [];
    }
    const copied = [];
    copyDirectoryRecursive(sourceDir, PUBLIC_IMAGES_DIR, copied);

    const heroSource = path.join(sourceDir, 'hero-banner.jpg');
    if (fs.existsSync(heroSource)) {
        const assetsDir = path.join(WEBSITE_DIR, 'src', 'assets');
        ensureDir(assetsDir);
        fs.copyFileSync(heroSource, path.join(assetsDir, 'hero-banner.jpg'));
    }
    return copied;
}

function syncRootMarkdownFile(sourceFilename, outFilename, lang, meta) {
    const sourcePath = path.join(ROOT_DIR, sourceFilename);
    if (!fs.existsSync(sourcePath)) {
        return;
    }
    const raw = fs.readFileSync(sourcePath, 'utf8');
    const cleanBody = stripDuplicateLeadingH1(raw, meta.stripH1 || meta.title);
    const frontmatter = [
        '---',
        `title: ${escapeYaml(meta.title)}`,
        `description: ${escapeYaml(meta.description)}`,
        'sidebar:',
        `  order: ${meta.order}`,
        '---',
        '',
    ].join('\n');
    const targetDir = lang === 'de' ? CONTENT_DOCS_DIR : path.join(CONTENT_DOCS_DIR, 'en');
    ensureDir(targetDir);
    fs.writeFileSync(path.join(targetDir, outFilename), `${frontmatter}${cleanBody}\n`, 'utf8');
}

function extractStringProp(block, propName) {
    const regex = new RegExp(`\\b${propName}:\\s*(['"\`])([\\s\\S]*?)\\1`);
    const match = block.match(regex);
    return match ? match[2].replace(/\\'/g, "'").replace(/\\"/g, '"').trim() : '';
}

function extractSizesProp(block) {
    const constMatch = block.match(/\bavailableSizes:\s*([A-Z0-9_]+)/);
    if (constMatch && SIZE_CONSTANTS[constMatch[1]]) {
        return SIZE_CONSTANTS[constMatch[1]];
    }
    const arrayMatch = block.match(/\bavailableSizes:\s*\[([^\]]+)\]/);
    if (arrayMatch) {
        return arrayMatch[1]
            .split(',')
            .map((part) => part.trim().replace(/^['"]|['"]$/g, ''))
            .filter(Boolean);
    }
    return [];
}

function parsePackageWidgets(pkgSlug) {
    const indexPath = path.join(PACKAGES_DIR, pkgSlug, 'index.ts');
    if (!fs.existsSync(indexPath)) {
        return [];
    }
    const source = fs.readFileSync(indexPath, 'utf8');
    const widgets = [];
    const widgetKeyRegex = /\{\s*key:\s*['"]([^'"]+)['"][\s\S]*?(?=\n\s*\},\s*\n|\n\s*\],\s*\n)/g;
    let match;
    while ((match = widgetKeyRegex.exec(source)) !== null) {
        const block = match[0];
        const key = match[1];
        const type = extractStringProp(block, 'type');
        if (!type) {
            continue;
        }
        widgets.push({
            pkg: pkgSlug,
            key,
            type,
            fallbackTitle: extractStringProp(block, 'title'),
            fallbackDescription: extractStringProp(block, 'description'),
            defaultSize: extractStringProp(block, 'defaultSize') || '2x2',
            availableSizes: extractSizesProp(block),
            keywords: extractStringProp(block, 'keywords'),
            icon: extractStringProp(block, 'icon'),
        });
    }
    return widgets;
}

function collectCatalog(localeDe, localeEn) {
    const slugs = fs
        .readdirSync(PACKAGES_DIR, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort((a, b) => {
            if (a === 'core') {
                return -1;
            }
            if (b === 'core') {
                return 1;
            }
            return a.localeCompare(b);
        });

    const packages = [];
    for (const slug of slugs) {
        const widgets = parsePackageWidgets(slug).map((widget) => {
            const deItem = localeDe.catalog?.items?.[widget.key] || {};
            const enItem = localeEn.catalog?.items?.[widget.key] || {};
            return {
                ...widget,
                title: {
                    de: deItem.title || widget.fallbackTitle || widget.type,
                    en: enItem.title || widget.fallbackTitle || widget.type,
                },
                description: {
                    de: deItem.description || widget.fallbackDescription || '',
                    en: enItem.description || widget.fallbackDescription || '',
                },
            };
        });
        packages.push({
            slug,
            name: {
                de: localeDe.packages?.[slug]?.name || slug,
                en: localeEn.packages?.[slug]?.name || slug,
            },
            description: {
                de: localeDe.catalog?.packageDescriptions?.[slug] || '',
                en: localeEn.catalog?.packageDescriptions?.[slug] || '',
            },
            widgets,
        });
    }
    return packages;
}

function escapeMarkdownCell(value) {
    return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function renderWidgetCatalogMarkdown(packages, lang) {
    const isDe = lang === 'de';
    const totalWidgets = packages.reduce((sum, pkg) => sum + pkg.widgets.length, 0);
    const title = isDe ? 'Widget-Katalog' : 'Widget Catalog';
    const description = isDe
        ? `Automatisch generierte Übersicht aller ${totalWidgets} Widgets aus ${packages.length} integrierten Paketen.`
        : `Auto-generated overview of all ${totalWidgets} widgets across ${packages.length} built-in packages.`;

    const lines = [
        '---',
        `title: ${escapeYaml(title)}`,
        `description: ${escapeYaml(description)}`,
        'sidebar:',
        '  order: 2',
        '---',
        '',
        isDe
            ? `Smart Dashboard enthält aktuell **${packages.length} Pakete** und **${totalWidgets} Widgets**. Diese Seite wird automatisch aus den Paket-Manifesten unter \`src/packages/*/index.ts\` und den Sprachdateien erzeugt.`
            : `Smart Dashboard currently ships with **${packages.length} packages** and **${totalWidgets} widgets**. This page is automatically generated from package manifests under \`src/packages/*/index.ts\` and locale files.`,
        '',
    ];

    const rawBasePath = (process.env.DOCS_BASE_PATH || '').trim().replace(/\/+$/, '');
    const basePrefix = rawBasePath && rawBasePath !== '/' ? rawBasePath : '';

    for (const pkg of packages) {
        const pkgLink = isDe
            ? `${basePrefix}/packages/pkg-${pkg.slug}/`
            : `${basePrefix}/en/packages/pkg-${pkg.slug}/`;
        lines.push(`## ${pkg.name[lang]} (\`${pkg.slug}\`)`);
        lines.push('');
        if (pkg.description[lang]) {
            lines.push(`${pkg.description[lang]} — [${isDe ? 'Paket-Doku öffnen' : 'Open package docs'}](${pkgLink})`);
            lines.push('');
        }
        lines.push(
            isDe
                ? '| Widget | Typ-ID | Beschreibung | Standard | Größen |'
                : '| Widget | Type ID | Description | Default | Sizes |',
        );
        lines.push('| --- | --- | --- | --- | --- |');
        for (const widget of pkg.widgets) {
            const sizes = widget.availableSizes.length > 0 ? widget.availableSizes.join(', ') : widget.defaultSize;
            lines.push(
                `| **${escapeMarkdownCell(widget.title[lang])}** | \`${widget.type}\` | ${escapeMarkdownCell(widget.description[lang])} | \`${widget.defaultSize}\` | \`${sizes}\` |`,
            );
        }
        lines.push('');
    }

    return lines.join('\n');
}

function main() {
    const preserve = new Set(['index.mdx', 'en/index.mdx']);
    removeGeneratedFiles(CONTENT_DOCS_DIR, preserve);

    const localeDe = readJson(path.join(LOCALES_DIR, 'de.json'));
    const localeEn = readJson(path.join(LOCALES_DIR, 'en.json'));

    const deDocs = syncMarkdownDocs('de', CONTENT_DOCS_DIR);
    const enDocs = syncMarkdownDocs('en', path.join(CONTENT_DOCS_DIR, 'en'));
    const images = syncImages();

    syncRootMarkdownFile('CHANGELOG.md', 'changelog.md', 'de', {
        title: 'Changelog',
        description: 'Versionshistorie und neue Funktionen von Smart Dashboard.',
        stripH1: 'Changelog',
        order: 90,
    });
    syncRootMarkdownFile('CHANGELOG.md', 'changelog.md', 'en', {
        title: 'Changelog',
        description: 'Release history and new features in Smart Dashboard.',
        stripH1: 'Changelog',
        order: 90,
    });
    syncRootMarkdownFile('ROADMAP.md', 'roadmap.md', 'de', {
        title: 'Roadmap',
        description: 'Geplante Funktionen und nächste Ideen für Smart Dashboard.',
        stripH1: 'Roadmap & TODO',
        order: 91,
    });
    syncRootMarkdownFile('ROADMAP.md', 'roadmap.md', 'en', {
        title: 'Roadmap',
        description: 'Planned features and upcoming ideas for Smart Dashboard.',
        stripH1: 'Roadmap & TODO',
        order: 91,
    });

    const packages = collectCatalog(localeDe, localeEn);
    const totalWidgets = packages.reduce((sum, pkg) => sum + pkg.widgets.length, 0);

    fs.writeFileSync(
        path.join(CONTENT_DOCS_DIR, 'widgets.md'),
        renderWidgetCatalogMarkdown(packages, 'de'),
        'utf8',
    );
    fs.writeFileSync(
        path.join(CONTENT_DOCS_DIR, 'en', 'widgets.md'),
        renderWidgetCatalogMarkdown(packages, 'en'),
        'utf8',
    );

    const dataDir = path.join(WEBSITE_DIR, 'src', 'data');
    ensureDir(dataDir);
    fs.writeFileSync(
        path.join(dataDir, 'catalog.json'),
        `${JSON.stringify({ generatedAt: new Date().toISOString(), packages }, null, 2)}\n`,
        'utf8',
    );

    console.log(
        `Synced ${deDocs.length} DE docs, ${enDocs.length} EN docs, ${images.length} images, and ${totalWidgets} widgets across ${packages.length} packages.`,
    );
}

main();
