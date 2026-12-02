import { normalizeIconClass } from '@/services/constants';
import type {
    ScreenConfig,
    ScreenKey,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export interface WidgetAppearance {
    title: string;
    subtitle?: string;
    detailLabel?: string;
    icon: string;
    targetScreenKey?: ScreenKey;
    targetTitle?: string;
    targetIcon?: string;
}

export interface WidgetAppearanceTextResolver {
    resolveScreenTitle: (screen: ScreenConfig) => string;
    resolveWidgetText: (widget: WidgetInstanceConfig) => {
        title: string;
        subtitle?: string;
        detailLabel?: string;
    };
}

export function resolveWidgetAppearance(
    widget: WidgetInstanceConfig,
    screensConfig: Record<ScreenKey, ScreenConfig> | undefined,
    textResolver: WidgetAppearanceTextResolver,
): WidgetAppearance {
    const resolvedText = textResolver.resolveWidgetText(widget);

    if (widget.type !== 'dashboard') {
        return {
            title: resolvedText.title,
            subtitle: resolvedText.subtitle,
            detailLabel: resolvedText.detailLabel,
            icon: widget.icon,
        };
    }

    const targetScreenKey = (widget.detailValue || '').trim() || 'main';
    const targetConfig = screensConfig?.[targetScreenKey];
    const targetTitle = targetConfig
        ? textResolver.resolveScreenTitle(targetConfig)
        : targetScreenKey;
    const targetIcon = normalizeIconClass(
        targetConfig?.icon || 'ph-duotone ph-squares-four',
    );

    const hasCustomTitle = widget.title.trim().length > 0;
    const hasCustomIcon = widget.icon.trim().length > 0;

    return {
        title: hasCustomTitle ? resolvedText.title : targetTitle,
        subtitle: resolvedText.subtitle,
        detailLabel: resolvedText.detailLabel,
        icon: hasCustomIcon ? normalizeIconClass(widget.icon) : targetIcon,
        targetScreenKey,
        targetTitle,
        targetIcon,
    };
}
