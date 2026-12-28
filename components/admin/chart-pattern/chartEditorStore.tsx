"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import { toast } from "sonner";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";

import {
    getChartEditorNavigationDurationMs,
    hasNewChartNoteConflicts,
} from "@/lib/chart-pattern/editor";
import type {
    ChartDocument,
    ChartNote,
    ChartTimingPoint,
} from "@/lib/chart-pattern/schema";
import { sortTimingPoints } from "@/lib/chart-pattern/timing";

type ChartSaveStatus = "idle" | "saving" | "saved" | "error";

/** 영상 추출 가져오기 미리보기입니다. 캔버스에만 그리고 초안과 되돌리기 기록에는 들어가지 않습니다. */
interface ChartImportPreview {
    /** 넣으면 새로 들어갈 노트입니다(노랑). */
    incoming: ChartNote[];
    /** 넣으면 빠질 지금 초안 노트입니다. */
    removingIds: string[];
    /** 목록에서 고른 곳을 캔버스에 띠로 표시합니다. */
    focusTick: number | null;
    /** 넣으면 생길 타이밍 포인트(템포 변화 제안) 위치입니다. 노랑 점선으로 그립니다. */
    timingTicks: number[];
}
export type ChartPlaybackRate = 0.25 | 0.5 | 0.75 | 1 | 1.5 | 2;

type HistoryEntry =
    | {
          kind: "timing";
          before: ChartTimingPoint[];
          after: ChartTimingPoint[];
      }
    | {
          kind: "document";
          before: ChartDocument;
          after: ChartDocument;
      }
    | {
          kind: "notes";
          before: ChartNote[];
          after: ChartNote[];
      };

interface ChartEditorState {
    /** 검토 모드와 검토 요청 중인 초안에서는 고치는 동작을 모두 막습니다. */
    readOnly: boolean;
    /** 시각 댓글 자리(ms)입니다. 캔버스 점선과 파형 눈금에 씁니다. */
    commentTimes: number[];
    setReadOnly: (readOnly: boolean) => void;
    setCommentTimes: (times: number[]) => void;
    document: ChartDocument;
    draftVersion: number;
    savedRevision: number;
    publishedRevision: number | null;
    selectedTimingPointId: string;
    selectedNoteIds: string[];
    currentTimeMs: number;
    playbackRate: ChartPlaybackRate;
    snapDivisor: number;
    metronomeEnabled: boolean;
    changeSerial: number;
    persistedSerial: number;
    saveStatus: ChartSaveStatus;
    saveMessage: string | null;
    lastSavedAt: Date | null;
    undoStack: HistoryEntry[];
    redoStack: HistoryEntry[];
    importPreview: ChartImportPreview | null;
    setImportPreview: (preview: ChartImportPreview | null) => void;
    selectTimingPoint: (id: string) => void;
    selectNotes: (ids: string[]) => void;
    toggleNoteSelection: (id: string) => void;
    setCurrentTimeMs: (timeMs: number) => void;
    setPlaybackRate: (rate: ChartPlaybackRate) => void;
    setSnapDivisor: (divisor: number) => void;
    setMetronomeEnabled: (enabled: boolean) => void;
    replaceTimingPoints: (points: ChartTimingPoint[]) => void;
    replaceNotes: (notes: ChartNote[], selectedNoteIds?: string[]) => void;
    replaceDocument: (document: ChartDocument) => void;
    setDurationMs: (durationMs: number) => void;
    undo: () => void;
    redo: () => void;
    markSaving: () => void;
    markSaveSuccess: (input: {
        draftVersion: number;
        savedRevision?: number;
        publishedRevision?: number | null;
        persistedSerial: number;
        message: string;
    }) => void;
    markSaveError: (message: string) => void;
}

interface CreateChartEditorStoreInput {
    readOnly?: boolean;
    /** 스토어가 띄우는 글입니다(에디터 글은 ko, ja, en). */
    text: { overlap: string; saving: string };
    document: ChartDocument;
    draftVersion: number;
    savedRevision: number;
    publishedRevision: number | null;
    updatedAt: Date | null;
}

function pushHistory(stack: HistoryEntry[], entry: HistoryEntry) {
    return [...stack.slice(-99), entry];
}

function applyHistoryDocument(
    current: ChartDocument,
    entry: HistoryEntry,
    direction: "before" | "after"
) {
    if (entry.kind === "document") return entry[direction];
    if (entry.kind === "notes") {
        return {
            ...current,
            notes: entry[direction],
        };
    }
    return {
        ...current,
        timingPoints: entry[direction],
    };
}

function createChartEditorStore(input: CreateChartEditorStoreInput) {
    // 읽기 전용(readOnly)이면 문서를 바꾸는 동작은 아무것도 하지 않습니다.
    return createStore<ChartEditorState>((set, get) => ({
        readOnly: input.readOnly ?? false,
        commentTimes: [],
        setReadOnly: (readOnly) => set({ readOnly }),
        setCommentTimes: (commentTimes) => set({ commentTimes }),
        document: input.document,
        draftVersion: input.draftVersion,
        savedRevision: input.savedRevision,
        publishedRevision: input.publishedRevision,
        selectedTimingPointId: input.document.timingPoints[0].id,
        selectedNoteIds: [],
        currentTimeMs: Math.max(0, input.document.timingPoints[0]?.timeMs ?? 0),
        playbackRate: 1,
        snapDivisor: 4,
        metronomeEnabled: false,
        changeSerial: 0,
        persistedSerial: 0,
        saveStatus: "idle",
        saveMessage: null,
        lastSavedAt: input.updatedAt,
        undoStack: [],
        redoStack: [],
        importPreview: null,
        setImportPreview: (preview) => set({ importPreview: preview }),
        selectTimingPoint: (id) => set({ selectedTimingPointId: id }),
        selectNotes: (ids) => {
            const noteIds = new Set(
                get().document.notes.map((note) => note.id)
            );
            set({
                selectedNoteIds: [...new Set(ids)].filter((id) =>
                    noteIds.has(id)
                ),
            });
        },
        toggleNoteSelection: (id) =>
            set((state) => ({
                selectedNoteIds: state.selectedNoteIds.includes(id)
                    ? state.selectedNoteIds.filter((value) => value !== id)
                    : [...state.selectedNoteIds, id],
            })),
        setCurrentTimeMs: (timeMs) =>
            set((state) => ({
                currentTimeMs: Math.min(
                    Math.max(0, timeMs),
                    getChartEditorNavigationDurationMs(state.document)
                ),
            })),
        setPlaybackRate: (playbackRate) => set({ playbackRate }),
        setSnapDivisor: (snapDivisor) => set({ snapDivisor }),
        setMetronomeEnabled: (metronomeEnabled) => set({ metronomeEnabled }),
        replaceTimingPoints: (points) => {
            if (get().readOnly) return;
            const state = get();
            const next = sortTimingPoints(points);
            if (
                JSON.stringify(state.document.timingPoints) ===
                JSON.stringify(next)
            ) {
                return;
            }
            set({
                document: { ...state.document, timingPoints: next },
                changeSerial: state.changeSerial + 1,
                saveStatus: "idle",
                saveMessage: null,
                undoStack: pushHistory(state.undoStack, {
                    kind: "timing",
                    before: state.document.timingPoints,
                    after: next,
                }),
                redoStack: [],
            });
        },
        replaceNotes: (notes, selectedNoteIds) => {
            const state = get();
            if (get().readOnly) {
                if (selectedNoteIds !== undefined) set({ selectedNoteIds });
                return;
            }
            if (
                JSON.stringify(state.document.notes) === JSON.stringify(notes)
            ) {
                if (selectedNoteIds !== undefined) {
                    set({ selectedNoteIds });
                }
                return;
            }
            if (
                hasNewChartNoteConflicts(
                    state.document.notes,
                    notes,
                    state.document.ticksPerQuarter
                )
            ) {
                toast.error(input.text.overlap, {
                    id: "chart-note-overlap",
                });
                return;
            }
            const existingIds = new Set(notes.map((note) => note.id));
            set({
                document: { ...state.document, notes },
                selectedNoteIds: (selectedNoteIds === undefined
                    ? state.selectedNoteIds
                    : selectedNoteIds
                ).filter((id) => existingIds.has(id)),
                changeSerial: state.changeSerial + 1,
                saveStatus: "idle",
                saveMessage: null,
                undoStack: pushHistory(state.undoStack, {
                    kind: "notes",
                    before: state.document.notes,
                    after: notes,
                }),
                redoStack: [],
            });
        },
        replaceDocument: (document) => {
            if (get().readOnly) return;
            const state = get();
            set({
                document,
                selectedTimingPointId: document.timingPoints[0].id,
                selectedNoteIds: [],
                currentTimeMs: Math.min(
                    state.currentTimeMs,
                    getChartEditorNavigationDurationMs(document)
                ),
                changeSerial: state.changeSerial + 1,
                saveStatus: "idle",
                saveMessage: null,
                undoStack: pushHistory(state.undoStack, {
                    kind: "document",
                    before: state.document,
                    after: document,
                }),
                redoStack: [],
            });
        },
        setDurationMs: (durationMs) => {
            if (get().readOnly) return;
            const state = get();
            const rounded = Math.max(0, Math.round(durationMs));
            if (state.document.durationMs === rounded) return;
            const next = { ...state.document, durationMs: rounded };
            set({
                document: next,
                changeSerial: state.changeSerial + 1,
                saveStatus: "idle",
                saveMessage: null,
                undoStack: pushHistory(state.undoStack, {
                    kind: "document",
                    before: state.document,
                    after: next,
                }),
                redoStack: [],
            });
        },
        undo: () => {
            if (get().readOnly) return;
            const state = get();
            const entry = state.undoStack.at(-1);
            if (!entry) return;
            set({
                document: applyHistoryDocument(state.document, entry, "before"),
                selectedNoteIds: [],
                changeSerial: state.changeSerial + 1,
                saveStatus: "idle",
                saveMessage: null,
                undoStack: state.undoStack.slice(0, -1),
                redoStack: pushHistory(state.redoStack, entry),
            });
        },
        redo: () => {
            if (get().readOnly) return;
            const state = get();
            const entry = state.redoStack.at(-1);
            if (!entry) return;
            set({
                document: applyHistoryDocument(state.document, entry, "after"),
                selectedNoteIds: [],
                changeSerial: state.changeSerial + 1,
                saveStatus: "idle",
                saveMessage: null,
                undoStack: pushHistory(state.undoStack, entry),
                redoStack: state.redoStack.slice(0, -1),
            });
        },
        markSaving: () =>
            set({
                saveStatus: "saving",
                saveMessage: input.text.saving,
            }),
        markSaveSuccess: ({
            draftVersion,
            savedRevision,
            publishedRevision,
            persistedSerial,
            message,
        }) =>
            set((state) => ({
                draftVersion,
                savedRevision: savedRevision ?? state.savedRevision,
                publishedRevision:
                    publishedRevision === undefined
                        ? state.publishedRevision
                        : publishedRevision,
                persistedSerial: Math.max(
                    state.persistedSerial,
                    persistedSerial
                ),
                saveStatus: "saved",
                saveMessage: message,
                lastSavedAt: new Date(),
            })),
        markSaveError: (message) =>
            set({
                saveStatus: "error",
                saveMessage: message,
            }),
    }));
}

const ChartEditorStoreContext =
    createContext<StoreApi<ChartEditorState> | null>(null);

export function ChartEditorStoreProvider({
    children,
    initialState,
}: {
    children: ReactNode;
    initialState: CreateChartEditorStoreInput;
}) {
    const [store] = useState(() => createChartEditorStore(initialState));

    return (
        <ChartEditorStoreContext.Provider value={store}>
            {children}
        </ChartEditorStoreContext.Provider>
    );
}

export function useChartEditorStore<T>(
    selector: (state: ChartEditorState) => T
) {
    const store = useContext(ChartEditorStoreContext);
    if (!store) {
        throw new Error(
            "useChartEditorStore must be used inside ChartEditorStoreProvider"
        );
    }
    return useStore(store, selector);
}

export function useChartEditorStoreApi() {
    const store = useContext(ChartEditorStoreContext);
    if (!store) {
        throw new Error(
            "useChartEditorStoreApi must be used inside ChartEditorStoreProvider"
        );
    }
    return store;
}
