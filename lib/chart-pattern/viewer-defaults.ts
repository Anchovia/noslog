export type ViewerViewMode = "falling" | "sheet";

export type ViewerDefaults = {
    view: ViewerViewMode;
    noteSpeed: number;
    handGuide: boolean;
    metronome: boolean;
};

/** 화면 설정 채보 뷰어 기본값입니다. 이 기기에만 저장합니다(테마와 같은 방식입니다). */
export const VIEWER_DEFAULTS_STORAGE_KEY = "noslog-viewer-defaults";
export const VIEWER_DEFAULTS_CHANGE_EVENT = "noslog-viewer-defaults-change";

export const NOTE_SPEED_MIN = 1;
export const NOTE_SPEED_MAX = 4;

export const DEFAULT_VIEWER_DEFAULTS: ViewerDefaults = {
    view: "falling",
    noteSpeed: 2,
    handGuide: true,
    metronome: false,
};

export const NOTE_SPEED_OPTIONS = Array.from({ length: 31 }, (_, index) => {
    const value = (NOTE_SPEED_MIN + index * 0.1).toFixed(1);
    return { value, label: value };
});

export function normalizeNoteSpeed(value: unknown) {
    if (typeof value !== "number" || !Number.isFinite(value))
        return DEFAULT_VIEWER_DEFAULTS.noteSpeed;
    return (
        Math.round(
            Math.min(NOTE_SPEED_MAX, Math.max(NOTE_SPEED_MIN, value)) * 10
        ) / 10
    );
}

/** 옛 저장값(leftHand, rightHand)은 둘 중 하나라도 켜져 있었으면 켬으로 이어받습니다. */
function parseHandGuide(value: Partial<Record<string, unknown>>) {
    if (typeof value.handGuide === "boolean") return value.handGuide;
    const { leftHand, rightHand } = value;
    if (typeof leftHand !== "boolean" && typeof rightHand !== "boolean")
        return DEFAULT_VIEWER_DEFAULTS.handGuide;
    return leftHand !== false || rightHand !== false;
}

export function parseViewerDefaults(raw: string | null): ViewerDefaults {
    if (!raw) return DEFAULT_VIEWER_DEFAULTS;
    try {
        const value = JSON.parse(raw) as Partial<Record<string, unknown>>;
        return {
            view: value.view === "sheet" ? "sheet" : "falling",
            noteSpeed: normalizeNoteSpeed(value.noteSpeed),
            handGuide: parseHandGuide(value),
            metronome:
                typeof value.metronome === "boolean"
                    ? value.metronome
                    : DEFAULT_VIEWER_DEFAULTS.metronome,
        };
    } catch {
        return DEFAULT_VIEWER_DEFAULTS;
    }
}
