import { describe, expect, it } from 'vitest';
import {
    buildStepTileTooltip,
    isDefaultStepTitle,
    resolveAdjacentScreen,
} from '../src/packages/core/widgets/DashboardStep/dashboardStepHelpers.ts';
import type { ScreenConfig } from '../src/types/dashboard.ts';

function makeScreens(keys: string[]): Record<string, ScreenConfig> {
    return Object.fromEntries(
        keys.map((key) => [
            key,
            {
                key,
                title: key.toUpperCase(),
                icon: 'ph-squares-four',
                description: '',
                tileSize: 112,
                gridGap: 14,
                backgroundImage: '',
                backgroundDim: 0,
            },
        ]),
    );
}

describe('resolveAdjacentScreen', () => {
    it('steps forward and backward following screenOrder', () => {
        const order = ['main', 'media', 'homelab'];
        const config = makeScreens(order);

        expect(resolveAdjacentScreen(order, config, 'media', -1, true).targetScreenKey).toBe(
            'main',
        );
        expect(resolveAdjacentScreen(order, config, 'media', 1, true).targetScreenKey).toBe(
            'homelab',
        );
    });

    it('wraps around boundaries when wrapAround is enabled', () => {
        const order = ['main', 'media', 'homelab'];
        const config = makeScreens(order);

        expect(resolveAdjacentScreen(order, config, 'main', -1, true).targetScreenKey).toBe(
            'homelab',
        );
        expect(resolveAdjacentScreen(order, config, 'homelab', 1, true).targetScreenKey).toBe(
            'main',
        );
    });

    it('returns null at boundaries when wrapAround is disabled', () => {
        const order = ['main', 'media', 'homelab'];
        const config = makeScreens(order);

        expect(resolveAdjacentScreen(order, config, 'main', -1, false).targetScreenKey).toBeNull();
        expect(
            resolveAdjacentScreen(order, config, 'homelab', 1, false).targetScreenKey,
        ).toBeNull();
        expect(resolveAdjacentScreen(order, config, 'media', -1, false).targetScreenKey).toBe(
            'main',
        );
    });

    it('skips missing screen entries and disables navigation for a single dashboard', () => {
        const config = makeScreens(['main', 'work']);
        expect(
            resolveAdjacentScreen(['main', 'ghost', 'work'], config, 'main', 1, true)
                .targetScreenKey,
        ).toBe('work');

        const singleConfig = makeScreens(['main']);
        const single = resolveAdjacentScreen(['main'], singleConfig, 'main', 1, true);
        expect(single.availableCount).toBe(1);
        expect(single.targetScreenKey).toBeNull();
    });
});

describe('dashboard step labels and tooltips', () => {
    it('detects default prev/next titles across DE and EN', () => {
        expect(isDefaultStepTitle(-1, 'Vorheriges Dashboard')).toBe(true);
        expect(isDefaultStepTitle(-1, 'Previous Dashboard')).toBe(true);
        expect(isDefaultStepTitle(1, 'Nächstes Dashboard')).toBe(true);
        expect(isDefaultStepTitle(1, 'Next Dashboard')).toBe(true);
        expect(isDefaultStepTitle(1, 'Weiter zum Medienraum')).toBe(false);
    });

    it('combines enabled target title and description into the tooltip', () => {
        expect(
            buildStepTileTooltip({
                baseTitle: 'Nächstes Dashboard',
                targetTitle: 'Homelab',
                targetDescription: 'Server & Docker',
                showTargetName: true,
                showTargetDescription: true,
            }),
        ).toBe('Homelab — Server & Docker');

        expect(
            buildStepTileTooltip({
                baseTitle: 'Nächstes Dashboard',
                targetTitle: 'Homelab',
                targetDescription: 'Server & Docker',
                showTargetName: false,
                showTargetDescription: true,
            }),
        ).toBe('Server & Docker');

        expect(
            buildStepTileTooltip({
                baseTitle: 'Nächstes Dashboard',
                targetTitle: 'Homelab',
                targetDescription: 'Server & Docker',
                showTargetName: false,
                showTargetDescription: false,
            }),
        ).toBe('Nächstes Dashboard');
    });
});
