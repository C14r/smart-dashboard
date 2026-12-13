export interface LiveToolResult {
    id: string;
    kind: 'calculator' | 'converter' | 'package';
    title: string;
    meta: string;
    typeLabel: string;
    originLabel: string;
    copyValue?: string;
    url?: string;
    icon: string;
    iconColor: string;
    colorSwatchHex?: string;
}
