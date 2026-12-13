import { translate } from '@/i18n';
import { evaluateLiveTools } from '@/packages/core/suggestions/liveTools';
import type { PackageSuggestionProvider } from '@/types/dashboard';

export const coreSuggestionProviders: PackageSuggestionProvider[] = [
    {
        id: 'core.live-tools',
        priority: 100,
        execution: 'sync',
        minimumQueryLength: 1,
        provide: (context) => {
            const liveTools = evaluateLiveTools(context.query, context.lang);
            return liveTools.map((tool) => ({
                key: tool.id,
                kind: tool.kind,
                group: 'calculator',
                typeLabel: tool.typeLabel,
                originLabel: tool.originLabel,
                title: tool.title,
                meta: tool.meta,
                icon: tool.icon,
                iconColor: tool.iconColor,
                colorSwatchHex: tool.colorSwatchHex,
                copyValue: tool.copyValue,
                copyFeedbackLabel: tool.copyValue
                    ? translate(context.lang, 'search.copiedFeedback')
                    : undefined,
                url: tool.url,
            }));
        },
    },
];
