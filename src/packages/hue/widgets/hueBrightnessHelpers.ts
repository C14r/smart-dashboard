export const MIN_HUE_BRIGHTNESS = 5;
export const MAX_HUE_BRIGHTNESS = 100;
export const HUE_BRIGHTNESS_STEP = 5;

export function clampHueBrightness(value: number): number {
    if (!Number.isFinite(value)) {
        return MIN_HUE_BRIGHTNESS;
    }
    const stepped = Math.round(value / HUE_BRIGHTNESS_STEP) * HUE_BRIGHTNESS_STEP;
    return Math.max(MIN_HUE_BRIGHTNESS, Math.min(MAX_HUE_BRIGHTNESS, stepped));
}

export function resolveHueFillPercent(
    isOn: boolean,
    brightnessPercent: number,
    reachable = true,
): number {
    if (!isOn || !reachable) {
        return 0;
    }
    return clampHueBrightness(brightnessPercent);
}

export function computeBrightnessFromPointerY(
    clientY: number,
    rectTop: number,
    rectHeight: number,
): number {
    if (!Number.isFinite(rectHeight) || rectHeight <= 0) {
        return MIN_HUE_BRIGHTNESS;
    }
    const ratioFromBottom = (rectTop + rectHeight - clientY) / rectHeight;
    const clampedRatio = Math.max(0, Math.min(1, ratioFromBottom));
    return clampHueBrightness(clampedRatio * MAX_HUE_BRIGHTNESS);
}

export function buildHueClipInset(fillPercent: number): string {
    const safeFill = Number.isFinite(fillPercent) ? Math.max(0, Math.min(100, fillPercent)) : 0;
    const topInset = 100 - safeFill;
    return `inset(${topInset}% 0 0 0)`;
}
