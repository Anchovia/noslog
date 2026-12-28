"use client";

import { GitBranch, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
    CHART_EDITOR_SNAP_DIVISORS,
    changeChartNoteHand,
    clampChartLane,
    getMinimumChartNoteDurationTicks,
    resizeChartNoteHorizontally,
} from "@/lib/chart-pattern/editor";
import {
    CHART_LANE_COUNT,
    CHART_NOTE_TYPES,
    type ChartHand,
    type ChartNote,
    type ChartNoteType,
    type ChartPathPoint,
} from "@/lib/chart-pattern/schema";
import { millisecondsToTick } from "@/lib/chart-pattern/timing";
import { useLocale, useTranslations } from "@/components/i18n/locale-provider";

import {
    useChartEditorStore,
    useChartEditorStoreApi,
} from "./chartEditorStore";
import SnapCheckSection from "./snapCheckSection";
import Button, { foundationButtonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const inputClass = "nl-input";

function clampWidth(width: number, lane: number) {
    return Math.min(CHART_LANE_COUNT - lane, Math.max(1, Math.round(width)));
}

export default function NoteInspector() {
    const t = useTranslations();
    const locale = useLocale();
    // 검토 모드는 읽기 전용이라 입력을 모두 잠급니다.
    const readOnly = useChartEditorStore((state) => state.readOnly);
    const document = useChartEditorStore((state) => state.document);
    const store = useChartEditorStoreApi();
    const snapDivisor = useChartEditorStore((state) => state.snapDivisor);
    const selectedNoteIds = useChartEditorStore(
        (state) => state.selectedNoteIds
    );
    const replaceNotes = useChartEditorStore((state) => state.replaceNotes);
    const changeSerial = useChartEditorStore((state) => state.changeSerial);
    // 비워 둔 레인 칸이나 너비 칸입니다. 노트를 바꿔 고르거나 채보가 바뀌면 저장된 값을 다시 보입니다.
    const [blank, setBlank] = useState<string | null>(null);
    const blankKey = (field: "lane" | "width") =>
        `${field}:${selectedNoteIds.join()}:${changeSerial}`;

    const notes = document.notes;
    const selectedNotes = useMemo(() => {
        const ids = new Set(selectedNoteIds);
        return notes.filter((note) => ids.has(note.id));
    }, [notes, selectedNoteIds]);
    const selected = useMemo(
        () => (selectedNotes.length === 1 ? selectedNotes[0] : null),
        [selectedNotes]
    );
    const minimumDurationTicks = selected
        ? getMinimumChartNoteDurationTicks(
              selected.type,
              snapDivisor,
              document.ticksPerQuarter
          )
        : 0;

    function updateSelected(changes: Partial<ChartNote>) {
        if (!selected) return;
        replaceNotes(
            notes.map((note) =>
                note.id === selected.id ? { ...note, ...changes } : note
            ),
            selectedNoteIds
        );
    }

    function changeSelectedHand(hand: ChartHand) {
        if (!selected) return;
        replaceNotes(
            notes.map((note) =>
                note.id === selected.id ? changeChartNoteHand(note, hand) : note
            ),
            selectedNoteIds
        );
    }

    function changeType(type: ChartNoteType) {
        if (!selected) return;
        if (type === "standard") {
            updateSelected({
                type,
                durationTicks: 0,
                points: [],
                pairLane: undefined,
                pairWidth: undefined,
                trillSnapDivisor: undefined,
                glissandoSnapDivisor: undefined,
            });
            return;
        }

        const durationTicks = Math.max(
            document.ticksPerQuarter,
            selected.durationTicks
        );
        if (type === "trill") {
            const pairWidth = selected.pairWidth ?? selected.width;
            const preferredLane =
                selected.lane + selected.width < CHART_LANE_COUNT
                    ? selected.lane + selected.width
                    : selected.lane - pairWidth;
            updateSelected({
                type,
                durationTicks,
                points: [],
                pairLane: clampChartLane(preferredLane, pairWidth),
                pairWidth,
                trillSnapDivisor: selected.trillSnapDivisor ?? snapDivisor,
                glissandoSnapDivisor: undefined,
            });
            return;
        }

        updateSelected({
            type,
            durationTicks,
            pairLane: undefined,
            pairWidth: undefined,
            trillSnapDivisor: undefined,
            glissandoSnapDivisor:
                type === "glissando"
                    ? (selected.glissandoSnapDivisor ?? snapDivisor)
                    : undefined,
        });
    }

    function changeLane(value: number) {
        if (!selected) return;
        updateSelected({
            lane: clampChartLane(value - 1, selected.width),
        });
    }

    function changeWidth(value: number) {
        if (!selected) return;
        if (selected.type === "trill") {
            const requestedWidth = clampWidth(value, selected.lane);
            const resized = resizeChartNoteHorizontally(
                selected,
                "right",
                selected.lane + requestedWidth - 1
            );
            updateSelected({
                width: resized.width,
                pairLane: resized.pairLane,
                pairWidth: resized.pairWidth,
            });
            return;
        }
        updateSelected({
            width: clampWidth(value, selected.lane),
        });
    }

    function deleteSelected() {
        if (selectedNoteIds.length === 0) return;
        const ids = new Set(selectedNoteIds);
        replaceNotes(
            notes.filter((note) => !ids.has(note.id)),
            []
        );
    }

    function changeSelectedGroupHand(hand: ChartHand) {
        if (selectedNoteIds.length === 0) return;
        const ids = new Set(selectedNoteIds);
        replaceNotes(
            notes.map((note) =>
                ids.has(note.id) ? changeChartNoteHand(note, hand) : note
            ),
            selectedNoteIds
        );
    }

    function updatePoint(index: number, changes: Partial<ChartPathPoint>) {
        if (!selected) return;
        const points = selected.points.map((point, pointIndex) => {
            if (pointIndex !== index) return point;
            const next = { ...point, ...changes };
            next.width = clampWidth(next.width, next.lane);
            next.lane = clampChartLane(next.lane, next.width);
            next.tickOffset = Math.min(
                selected.durationTicks,
                Math.max(0, Math.round(next.tickOffset))
            );
            return next;
        });
        updateSelected({
            points: [...points].sort(
                (first, second) => first.tickOffset - second.tickOffset
            ),
        });
    }

    function addPathPoint() {
        if (
            !selected ||
            selected.type === "standard" ||
            selected.type === "trill"
        ) {
            return;
        }
        const currentTick = Math.round(
            millisecondsToTick(
                store.getState().currentTimeMs,
                document.timingPoints,
                document.ticksPerQuarter
            )
        );
        const tickOffset = Math.min(
            selected.durationTicks,
            Math.max(0, currentTick - selected.tick)
        );
        if (selected.points.some((point) => point.tickOffset === tickOffset)) {
            toast.error(t("editor.note.pathPointExists"));
            return;
        }
        updateSelected({
            points: [
                ...selected.points,
                {
                    tickOffset,
                    lane: selected.lane,
                    width: selected.width,
                    hand: selected.hand,
                },
            ].sort((first, second) => first.tickOffset - second.tickOffset),
        });
    }

    return (
        <aside className="nl-editor-panel flex h-full shrink-0 flex-col border-l-nl-stroke border-nl-divider bg-nl-surface">
            <header className="border-b-nl-stroke border-nl-divider px-nl-12 py-nl-12">
                <h2 className="nl-emphasis-label">{t("editor.note.title")}</h2>
                <p className="nl-metadata mt-nl-4 text-nl-subdued">
                    {t("editor.note.subtitle")}
                </p>
            </header>

            <fieldset
                disabled={readOnly}
                className="m-0 flex min-h-0 min-w-0 flex-1 flex-col border-0 p-0"
            >
                {selectedNotes.length === 0 ? (
                    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-nl-24 text-center">
                        <div className="flex size-nl-48 items-center justify-center rounded-nl-full bg-nl-surface">
                            <GitBranch className="nl-icon-small text-nl-subdued" />
                        </div>
                        <p className="nl-emphasis-label mt-nl-12">
                            {t("editor.note.emptyTitle")}
                        </p>
                        <p className="nl-control mt-nl-4 text-nl-subdued">
                            {t("editor.note.emptyBody")}
                        </p>
                    </div>
                ) : selectedNotes.length > 1 ? (
                    <div className="min-h-0 flex-1 overflow-y-auto p-nl-12">
                        <div className="rounded-nl-control border-nl-stroke border-nl-divider bg-nl-canvas p-nl-12">
                            <strong className="nl-body-secondary">
                                {t("editor.note.multiSelected", {
                                    count: selectedNotes.length.toLocaleString(
                                        locale
                                    ),
                                })}
                            </strong>
                            <p className="nl-control mt-nl-4 text-nl-subdued">
                                {t("editor.note.multiHelp")}
                            </p>
                        </div>
                        <label className="nl-metadata mt-nl-16 flex flex-col gap-nl-4 text-nl-subdued">
                            {t("editor.note.bulkHand")}
                            <HandSelector
                                value={selectedNotes[0].hand}
                                onChange={changeSelectedGroupHand}
                            />
                        </label>
                        <Button
                            variant="secondary"
                            size="sm"
                            className="mt-nl-16 w-full"
                            onClick={deleteSelected}
                        >
                            <Trash2 className="nl-icon-small" aria-hidden />
                            {t("editor.note.deleteMany", {
                                count: selectedNotes.length.toLocaleString(
                                    locale
                                ),
                            })}
                        </Button>
                    </div>
                ) : selected ? (
                    <div className="min-h-0 flex-1 overflow-y-auto p-nl-12">
                        <div className="grid grid-cols-2 gap-nl-12">
                            <label className="nl-metadata col-span-2 flex flex-col gap-nl-4 text-nl-subdued">
                                {t("editor.note.type")}
                                <select
                                    value={selected.type}
                                    onChange={(event) =>
                                        changeType(
                                            event.target.value as ChartNoteType
                                        )
                                    }
                                    className={inputClass}
                                >
                                    {CHART_NOTE_TYPES.map((value) => (
                                        <option key={value} value={value}>
                                            {t(`editor.noteType.${value}`)}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="nl-metadata col-span-2 flex flex-col gap-nl-4 text-nl-subdued">
                                {t("editor.note.hand")}
                                <HandSelector
                                    value={selected.hand}
                                    onChange={changeSelectedHand}
                                />
                            </label>

                            <label className="nl-metadata flex flex-col gap-nl-4 text-nl-subdued">
                                {t("editor.note.lane")}
                                <input
                                    type="number"
                                    min="1"
                                    max={CHART_LANE_COUNT}
                                    step="1"
                                    value={
                                        blank === blankKey("lane")
                                            ? ""
                                            : selected.lane + 1
                                    }
                                    data-committed={selected.lane + 1}
                                    onChange={(event) => {
                                        // 빈 칸은 채보에 넣지 않고 다시 칠 때까지 비워 둡니다.
                                        if (!event.target.value) {
                                            setBlank(blankKey("lane"));
                                            return;
                                        }
                                        setBlank(null);
                                        const value = Number(
                                            event.target.value
                                        );
                                        if (Number.isInteger(value)) {
                                            changeLane(value);
                                        }
                                    }}
                                    onBlur={() => setBlank(null)}
                                    className={inputClass}
                                />
                            </label>

                            <label className="nl-metadata flex flex-col gap-nl-4 text-nl-subdued">
                                {t("editor.note.width")}
                                <input
                                    type="number"
                                    min="1"
                                    max={CHART_LANE_COUNT}
                                    step="1"
                                    value={
                                        blank === blankKey("width")
                                            ? ""
                                            : selected.width
                                    }
                                    data-committed={selected.width}
                                    onChange={(event) => {
                                        // 빈 칸은 채보에 넣지 않고 다시 칠 때까지 비워 둡니다.
                                        if (!event.target.value) {
                                            setBlank(blankKey("width"));
                                            return;
                                        }
                                        setBlank(null);
                                        const value = Number(
                                            event.target.value
                                        );
                                        if (Number.isInteger(value)) {
                                            changeWidth(value);
                                        }
                                    }}
                                    onBlur={() => setBlank(null)}
                                    className={inputClass}
                                />
                            </label>

                            <label className="nl-metadata flex flex-col gap-nl-4 text-nl-subdued">
                                {t("editor.note.tick")}
                                <input
                                    key={`${selected.id}-tick-${selected.tick}`}
                                    type="number"
                                    step="1"
                                    defaultValue={selected.tick}
                                    onBlur={(event) => {
                                        // 비운 칸은 0으로 읽지 않고 저장된 값을 다시 보입니다.
                                        if (!event.target.value) {
                                            event.target.value =
                                                event.target.defaultValue;
                                            return;
                                        }
                                        const value = Number(
                                            event.target.value
                                        );
                                        if (Number.isInteger(value)) {
                                            updateSelected({ tick: value });
                                        }
                                    }}
                                    className={inputClass}
                                />
                            </label>

                            <label className="nl-metadata flex flex-col gap-nl-4 text-nl-subdued">
                                {t("editor.note.duration")}
                                <input
                                    key={`${selected.id}-duration-${selected.durationTicks}`}
                                    type="number"
                                    min={minimumDurationTicks}
                                    step="1"
                                    disabled={selected.type === "standard"}
                                    defaultValue={selected.durationTicks}
                                    onBlur={(event) => {
                                        // 비운 칸은 0으로 읽지 않고 저장된 값을 다시 보입니다.
                                        if (!event.target.value) {
                                            event.target.value =
                                                event.target.defaultValue;
                                            return;
                                        }
                                        const value = Number(
                                            event.target.value
                                        );
                                        if (
                                            Number.isInteger(value) &&
                                            value >= 0
                                        ) {
                                            updateSelected({
                                                durationTicks: Math.max(
                                                    minimumDurationTicks,
                                                    value
                                                ),
                                            });
                                        }
                                    }}
                                    className={inputClass}
                                />
                            </label>

                            {selected.type === "trill" ? (
                                <>
                                    <label className="nl-metadata flex flex-col gap-nl-4 text-nl-subdued">
                                        {t("editor.note.pairLane")}
                                        <input
                                            key={`${selected.id}-pair-lane-${selected.pairLane}`}
                                            type="number"
                                            min="1"
                                            max={CHART_LANE_COUNT}
                                            step="1"
                                            defaultValue={
                                                (selected.pairLane ?? 0) + 1
                                            }
                                            onBlur={(event) => {
                                                // 비운 칸은 0으로 읽지 않고 저장된 값을 다시 보입니다.
                                                if (!event.target.value) {
                                                    event.target.value =
                                                        event.target.defaultValue;
                                                    return;
                                                }
                                                const width =
                                                    selected.pairWidth ??
                                                    selected.width;
                                                updateSelected({
                                                    pairLane: clampChartLane(
                                                        Number(
                                                            event.target.value
                                                        ) - 1,
                                                        width
                                                    ),
                                                });
                                            }}
                                            className={inputClass}
                                        />
                                    </label>
                                    <label className="nl-metadata flex flex-col gap-nl-4 text-nl-subdued">
                                        {t("editor.note.pairWidth")}
                                        <input
                                            key={`${selected.id}-pair-width-${selected.pairWidth}`}
                                            type="number"
                                            min="1"
                                            max={CHART_LANE_COUNT}
                                            step="1"
                                            defaultValue={
                                                selected.pairWidth ??
                                                selected.width
                                            }
                                            onBlur={(event) => {
                                                // 비운 칸은 0으로 읽지 않고 저장된 값을 다시 보입니다.
                                                if (!event.target.value) {
                                                    event.target.value =
                                                        event.target.defaultValue;
                                                    return;
                                                }
                                                const lane =
                                                    selected.pairLane ??
                                                    selected.lane;
                                                updateSelected({
                                                    pairWidth: clampWidth(
                                                        Number(
                                                            event.target.value
                                                        ),
                                                        lane
                                                    ),
                                                });
                                            }}
                                            className={inputClass}
                                        />
                                    </label>
                                    <label className="nl-metadata col-span-2 flex flex-col gap-nl-4 text-nl-subdued">
                                        {t("editor.note.trillStep")}
                                        <select
                                            value={
                                                selected.trillSnapDivisor ?? 8
                                            }
                                            onChange={(event) =>
                                                updateSelected({
                                                    trillSnapDivisor: Number(
                                                        event.target.value
                                                    ),
                                                })
                                            }
                                            className={inputClass}
                                        >
                                            {[4, 6, 8, 12, 16].map(
                                                (divisor) => (
                                                    <option
                                                        key={divisor}
                                                        value={divisor}
                                                    >
                                                        1/{divisor}
                                                    </option>
                                                )
                                            )}
                                        </select>
                                    </label>
                                </>
                            ) : null}

                            {selected.type === "glissando" ? (
                                <label className="nl-metadata col-span-2 flex flex-col gap-nl-4 text-nl-subdued">
                                    {t("editor.note.glissandoStep")}
                                    <select
                                        value={
                                            selected.glissandoSnapDivisor ?? 4
                                        }
                                        onChange={(event) =>
                                            updateSelected({
                                                glissandoSnapDivisor: Number(
                                                    event.target.value
                                                ),
                                            })
                                        }
                                        className={inputClass}
                                    >
                                        {/* 영상 추출 글리산도는 게임 가로대 간격 그대로라 목록 밖 값(1/36 등)일 수 있으므로 지금 값도 보이게 합니다. */}
                                        {[
                                            ...new Set([
                                                ...CHART_EDITOR_SNAP_DIVISORS,
                                                selected.glissandoSnapDivisor ??
                                                    4,
                                            ]),
                                        ]
                                            .sort((a, b) => a - b)
                                            .map((divisor) => (
                                                <option
                                                    key={divisor}
                                                    value={divisor}
                                                >
                                                    1/{divisor}
                                                </option>
                                            ))}
                                    </select>
                                </label>
                            ) : null}
                        </div>

                        {selected.type === "tenuto" ||
                        selected.type === "glissando" ? (
                            <section className="mt-nl-16 border-t-nl-stroke border-nl-divider pt-nl-16">
                                <div className="flex items-center justify-between gap-nl-8">
                                    <div>
                                        <h3 className="nl-metadata">
                                            {t("editor.note.path")}
                                        </h3>
                                        <p className="nl-metadata mt-nl-4 text-nl-subdued">
                                            {selected.type === "glissando"
                                                ? t(
                                                      "editor.note.pathHelpGlissando"
                                                  )
                                                : t(
                                                      "editor.note.pathHelpTenuto"
                                                  )}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={addPathPoint}
                                        className={cn(
                                            foundationButtonClass({
                                                variant: "secondary",
                                                size: "sm",
                                            }),
                                            "shrink-0"
                                        )}
                                    >
                                        <Plus className="nl-icon-small" />
                                        {t("editor.add")}
                                    </button>
                                </div>

                                {selected.points.length > 0 ? (
                                    <div className="mt-nl-12 flex flex-col gap-nl-8">
                                        {selected.points.map((point, index) => (
                                            <PathPointEditor
                                                key={`${selected.id}-${point.tickOffset}-${index}`}
                                                index={index}
                                                point={point}
                                                onChange={(changes) =>
                                                    updatePoint(index, changes)
                                                }
                                                onDelete={() =>
                                                    updateSelected({
                                                        points: selected.points.filter(
                                                            (_, pointIndex) =>
                                                                pointIndex !==
                                                                index
                                                        ),
                                                    })
                                                }
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <p className="nl-metadata mt-nl-12 text-nl-subdued">
                                        {selected.type === "glissando"
                                            ? t(
                                                  "editor.note.pathEmptyGlissando"
                                              )
                                            : t("editor.note.pathEmpty")}
                                    </p>
                                )}
                            </section>
                        ) : null}

                        {/* 노트 삭제는 실행 취소로 되돌릴 수 있어 확인 창 없이 보조 버튼으로 둡니다. */}
                        <Button
                            variant="secondary"
                            size="sm"
                            className="mt-nl-16 w-full"
                            onClick={deleteSelected}
                        >
                            <Trash2 className="nl-icon-small" aria-hidden />
                            {t("editor.note.delete")}
                        </Button>
                    </div>
                ) : null}

                <SnapCheckSection />
            </fieldset>

            <footer className="nl-metadata border-t-nl-stroke border-nl-divider px-nl-12 py-nl-8 text-nl-subdued">
                {t("editor.note.total", {
                    count: notes.length.toLocaleString(locale),
                })}
                {selectedNotes.length > 0
                    ? ` · ${t("editor.note.selectedCount", {
                          count: selectedNotes.length.toLocaleString(locale),
                      })}`
                    : ""}
            </footer>
        </aside>
    );
}

function HandSelector({
    value,
    onChange,
}: {
    value: ChartHand;
    onChange: (value: ChartHand) => void;
}) {
    const t = useTranslations();
    return (
        <div className="grid grid-cols-2 gap-nl-4">
            {(["left", "right"] as const).map((hand) => (
                <button
                    key={hand}
                    type="button"
                    aria-pressed={value === hand}
                    data-hand={hand}
                    onClick={() => onChange(hand)}
                    className="nl-editor-hand nl-metadata min-h-nl-control-compact rounded-nl-control border-nl-stroke border-nl-divider text-nl-subdued"
                >
                    {t(`editor.hand.${hand}`)}
                </button>
            ))}
        </div>
    );
}

function PathPointEditor({
    point,
    index,
    onChange,
    onDelete,
}: {
    point: ChartPathPoint;
    index: number;
    onChange: (changes: Partial<ChartPathPoint>) => void;
    onDelete: () => void;
}) {
    const t = useTranslations();
    return (
        <div className="rounded-nl-control border-nl-stroke border-nl-divider bg-nl-canvas p-nl-8">
            <div className="mb-nl-8 flex items-center justify-between">
                <strong className="nl-metadata">
                    {t("editor.point.title", { index: index + 1 })}
                </strong>
                <button
                    type="button"
                    onClick={onDelete}
                    aria-label={t("editor.point.delete", { index: index + 1 })}
                    className={foundationButtonClass({
                        variant: "ghost",
                        size: "icon-sm",
                    })}
                >
                    <Trash2 className="nl-icon-small" />
                </button>
            </div>
            <div className="grid grid-cols-3 gap-nl-8">
                <label className="nl-metadata flex flex-col gap-nl-4 text-nl-subdued">
                    {t("editor.point.tick")}
                    <input
                        key={`tick-${point.tickOffset}`}
                        type="number"
                        defaultValue={point.tickOffset}
                        onBlur={(event) =>
                            onChange({
                                tickOffset: Number(event.target.value),
                            })
                        }
                        className={inputClass}
                    />
                </label>
                <label className="nl-metadata flex flex-col gap-nl-4 text-nl-subdued">
                    {t("editor.point.lane")}
                    <input
                        key={`lane-${point.lane}`}
                        type="number"
                        min="1"
                        max={CHART_LANE_COUNT}
                        defaultValue={point.lane + 1}
                        onBlur={(event) =>
                            onChange({
                                lane: Number(event.target.value) - 1,
                            })
                        }
                        className={inputClass}
                    />
                </label>
                <label className="nl-metadata flex flex-col gap-nl-4 text-nl-subdued">
                    {t("editor.note.width")}
                    <input
                        key={`width-${point.width}`}
                        type="number"
                        min="1"
                        max={CHART_LANE_COUNT}
                        defaultValue={point.width}
                        onBlur={(event) =>
                            onChange({
                                width: Number(event.target.value),
                            })
                        }
                        className={inputClass}
                    />
                </label>
            </div>
            <label className="nl-metadata mt-nl-8 flex flex-col gap-nl-4 text-nl-subdued">
                {t("editor.point.hand")}
                <select
                    value={point.hand ?? ""}
                    onChange={(event) => {
                        const value = event.target.value;
                        onChange({
                            hand:
                                value === "" ? undefined : (value as ChartHand),
                        });
                    }}
                    className={inputClass}
                >
                    <option value="">{t("editor.point.handDefault")}</option>
                    <option value="left">{t("editor.hand.left")}</option>
                    <option value="right">{t("editor.hand.right")}</option>
                </select>
            </label>
        </div>
    );
}
