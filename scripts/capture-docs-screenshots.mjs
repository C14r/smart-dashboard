import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'docs', 'images');
const WIDGETS_DIR = path.join(OUTPUT_DIR, 'widgets');

function parseArgs(argv) {
    const options = {
        url: 'http://localhost:3000',
        theme: 'both',
        widgets: true,
        width: 1440,
        height: 900,
    };
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === '--url' && argv[i + 1]) {
            options.url = argv[i + 1];
            i += 1;
        } else if (arg === '--theme' && argv[i + 1]) {
            options.theme = argv[i + 1];
            i += 1;
        } else if (arg === '--no-widgets') {
            options.widgets = false;
        } else if (arg === '--help' || arg === '-h') {
            console.log(
                [
                    'Usage: node scripts/capture-docs-screenshots.mjs [options]',
                    '',
                    'Options:',
                    '  --url <url>      Running Smart Dashboard URL (default: http://localhost:3000)',
                    '  --theme <mode>   light | dark | both (default: both)',
                    '  --no-widgets     Skip individual per-tile screenshots',
                    '',
                    'Prerequisite:',
                    '  npm install -D playwright && npx playwright install chromium',
                ].join('\n'),
            );
            process.exit(0);
        }
    }
    return options;
}

async function loadPlaywright() {
    try {
        return await import('playwright');
    } catch {
        console.error(
            'Playwright is not installed yet. Run:\n  npm install -D playwright\n  npx playwright install chromium',
        );
        process.exit(1);
    }
}

async function setTheme(page, theme) {
    await page.evaluate((targetTheme) => {
        const isDark = targetTheme === 'dark';
        const root = globalThis.document.documentElement;
        root.classList.toggle('dark', isDark);
        root.dataset.theme = targetTheme;
    }, theme);
    await page.waitForTimeout(350);
}

async function captureWidgetsOnCurrentScreen(page, theme) {
    fs.mkdirSync(WIDGETS_DIR, { recursive: true });
    const tiles = page.locator('[data-tile-id]');
    const count = await tiles.count();
    let captured = 0;

    for (let index = 0; index < count; index += 1) {
        const tile = tiles.nth(index);
        const tileId = await tile.getAttribute('data-tile-id');
        if (!tileId || !(await tile.isVisible())) {
            continue;
        }
        const safeId = tileId.replace(/[^a-zA-Z0-9_-]/g, '_');
        const outPath = path.join(WIDGETS_DIR, `${safeId}-${theme}.png`);
        try {
            await tile.scrollIntoViewIfNeeded();
            await page.waitForTimeout(120);
            await tile.screenshot({ path: outPath });
            captured += 1;
        } catch (error) {
            console.warn(`Skipped tile "${tileId}": ${error.message}`);
        }
    }
    return captured;
}

async function main() {
    const options = parseArgs(process.argv.slice(2));
    const { chromium } = await loadPlaywright();

    fs.mkdirSync(OUTPUT_DIR, { recursive: true });

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        viewport: { width: options.width, height: options.height },
        deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    console.log(`Opening ${options.url} ...`);
    await page.goto(options.url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(800);

    const themes = options.theme === 'both' ? ['light', 'dark'] : [options.theme];

    for (const theme of themes) {
        await setTheme(page, theme);
        const overviewName =
            theme === 'light' ? 'screenshot-dashboard.png' : 'screenshot-dashboard-dark.png';
        await page.screenshot({
            path: path.join(OUTPUT_DIR, overviewName),
            fullPage: false,
        });
        console.log(`Saved docs/images/${overviewName}`);

        if (theme === 'dark') {
            await page.keyboard.press('Control+k');
            await page.waitForTimeout(300);
            await page.keyboard.type('/household:');
            await page.waitForTimeout(350);
            await page.screenshot({
                path: path.join(OUTPUT_DIR, 'screenshot-arrange-search.png'),
                fullPage: false,
            });
            console.log('Saved docs/images/screenshot-arrange-search.png');
            await page.keyboard.press('Escape');
            await page.waitForTimeout(200);
        }

        if (options.widgets) {
            const count = await captureWidgetsOnCurrentScreen(page, theme);
            console.log(`Captured ${count} widget screenshots (${theme}) into docs/images/widgets/`);
        }
    }

    await browser.close();
    console.log('Done! Run `node scripts/sync-website-docs.mjs` to copy new images into website/.');
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
