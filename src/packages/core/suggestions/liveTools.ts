import { tryEvaluateMath } from '@/packages/core/suggestions/tools/calculatorTool';
import { tryConvertColor } from '@/packages/core/suggestions/tools/colorConverterTool';
import { tryConvertDate } from '@/packages/core/suggestions/tools/dateConverterTool';
import { tryDetectPackageTracking } from '@/packages/core/suggestions/tools/packageTrackingTool';
import { tryConvertTimestamp } from '@/packages/core/suggestions/tools/timestampConverterTool';
import type { LiveToolResult } from '@/packages/core/suggestions/tools/types';
import { tryConvertUnits } from '@/packages/core/suggestions/tools/unitConverterTool';
import type { AppLanguage } from '@/types/dashboard';

export type { LiveToolResult } from '@/packages/core/suggestions/tools/types';

type LiveToolEvaluator = (
    rawInput: string,
    lang: AppLanguage,
) => LiveToolResult | LiveToolResult[] | null;

const LIVE_TOOL_EVALUATORS: LiveToolEvaluator[] = [
    tryDetectPackageTracking,
    tryConvertColor,
    tryConvertTimestamp,
    tryConvertDate,
    tryConvertUnits,
    tryEvaluateMath,
];

export function evaluateLiveTools(rawQuery: string, lang: AppLanguage): LiveToolResult[] {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
        return [];
    }

    const results: LiveToolResult[] = [];
    for (const evaluate of LIVE_TOOL_EVALUATORS) {
        const result = evaluate(trimmed, lang);
        if (Array.isArray(result)) {
            results.push(...result);
        } else if (result) {
            results.push(result);
        }
    }
    return results;
}
