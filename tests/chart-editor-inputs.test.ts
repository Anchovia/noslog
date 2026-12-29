// @vitest-environment jsdom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import NoteInspector from "@/components/admin/chart-pattern/noteInspector";
import ChartTimingEditor from "@/components/admin/chart-pattern/chartTimingEditor";
import {
    ChartEditorStoreProvider,
    useChartEditorStore,
} from "@/components/admin/chart-pattern/chartEditorStore";
import {
    createDefaultChartDocument,
    type ChartNote,
} from "@/lib/chart-pattern/schema";

vi.mock("@/components/i18n/locale-provider", () => ({
    useLocale: () => "ko",
    useTranslations: () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/app/(site)/music/[index]/[difficulty]/draft-actions", () => ({}));
vi.mock("@/app/admin/contributions/actions", () => ({}));
vi.mock("@/app/admin/music/[index]/[difficulty]/pattern/actions", () => ({}));
// 캔버스, 파형, 소리는 jsdom에 없어 편집 화면에서 뺍니다.
// 노트를 고르고 지금 값을 읽는 단추로 캔버스를 대신합니다.
vi.mock("@/components/admin/chart-pattern/pixiNoteEditor", async () => {
    const { createElement } = await import("react");
    const { useChartEditorStore } =
        await import("@/components/admin/chart-pattern/chartEditorStore");
    return {
        default: function PixiStub() {
            const select = useChartEditorStore((state) => state.selectNotes);
            const note = useChartEditorStore(
                (state) => state.document.notes[0]
            );
            return createElement(
                "button",
                {
                    "data-note": JSON.stringify(note),
                    onClick: () => select(["note"]),
                },
                "select"
            );
        },
    };
});
vi.mock("@/components/admin/chart-pattern/waveformTimeline", () => ({
    default: () => null,
}));
vi.mock("@/components/admin/chart-pattern/timingRuler", () => ({
    default: () => null,
}));
vi.mock("@/components/admin/chart-pattern/timingInspector", () => ({
    default: () => null,
}));
vi.mock("@/components/admin/chart-pattern/vid2bmapImportPanel", () => ({
    default: () => null,
}));
vi.mock("@/components/admin/chart-pattern/chartReviewPanel", () => ({
    default: () => null,
    useDraftComments: () => ({ comments: [] }),
}));

afterEach(cleanup);

const trill: ChartNote = {
    id: "note",
    type: "trill",
    hand: "right",
    tick: 960,
    durationTicks: 960,
    lane: 5,
    width: 3,
    pairLane: 9,
    pairWidth: 3,
    trillSnapDivisor: 8,
    points: [],
};
const chart = {
    ...createDefaultChartDocument({ bpm: 120, durationMs: 60_000 }),
    notes: [trill],
};
const tenuto: ChartNote = {
    id: "note",
    type: "tenuto",
    hand: "right",
    tick: 960,
    durationTicks: 480,
    lane: 11,
    width: 3,
    points: [],
};

describe("노트 검사기의 빈 숫자 칸", () => {
    it("비우고 벗어나도 값이 0이나 1로 바뀌지 않는다", () => {
        let current = trill;
        function Probe() {
            current = useChartEditorStore((state) => state.document.notes[0]);
            const select = useChartEditorStore((state) => state.selectNotes);
            return createElement("button", {
                onClick: () => select(["note"]),
                "aria-label": "선택",
            });
        }
        const { container } = render(
            createElement(
                ChartEditorStoreProvider,
                {
                    initialState: {
                        text: { overlap: "", saving: "" },
                        document: chart,
                        draftVersion: 1,
                        savedRevision: 0,
                        publishedRevision: null,
                        updatedAt: null,
                    },
                } as never,
                createElement(Probe),
                createElement(NoteInspector)
            )
        );
        fireEvent.click(screen.getByLabelText("선택"));

        const inputs = container.querySelectorAll<HTMLInputElement>(
            'input[type="number"]'
        );
        expect(inputs.length).toBe(6);
        for (let index = 0; index < 6; index += 1) {
            const input = container.querySelectorAll<HTMLInputElement>(
                'input[type="number"]'
            )[index];
            fireEvent.change(input, { target: { value: "" } });
            fireEvent.blur(input);
        }

        expect(current).toEqual(trill);
    });
});

describe("채보 에디터의 되돌리기 단축키", () => {
    it("글 입력칸에서는 브라우저에 맡기고 밖에서만 채보를 되돌린다", () => {
        render(
            createElement(ChartTimingEditor, {
                metadata: {
                    chartId: 1,
                    musicIndex: "music-1",
                    title: "title",
                    artist: null,
                    difficulty: "Expert",
                    level: 12,
                },
                initialDocument: chart,
                draftVersion: 1,
                savedRevision: 0,
                publishedRevision: null,
                updatedAt: null,
                mode: { kind: "admin", revisions: [] },
            } as never)
        );
        const comment = document.body.appendChild(
            document.createElement("textarea")
        );
        const undo = (target: Element) => ({
            z: fireEvent.keyDown(target, { key: "z", ctrlKey: true }),
            y: fireEvent.keyDown(target, { key: "y", ctrlKey: true }),
        });

        // fireEvent는 기본 동작이 막히면 false를 돌려줍니다.
        expect(undo(comment)).toEqual({ z: true, y: true });
        expect(undo(document.body)).toEqual({ z: false, y: false });
        comment.remove();
    });
});

/** 편집 화면을 띄워 노트를 고른 뒤, 노트와 칸을 읽는 도구를 돌려줍니다. 칸 순서는 레인, 너비, 틱입니다. */
function openNote() {
    const { container } = render(
        createElement(ChartTimingEditor, {
            metadata: {
                chartId: 1,
                musicIndex: "music-1",
                title: "title",
                artist: null,
                difficulty: "Expert",
                level: 12,
            },
            initialDocument: { ...chart, notes: [tenuto] },
            draftVersion: 1,
            savedRevision: 0,
            publishedRevision: null,
            updatedAt: null,
            mode: { kind: "admin", revisions: [] },
        } as never)
    );
    fireEvent.click(screen.getByText("editor.tab.notes"));
    fireEvent.click(screen.getByText("select"));
    const input = (index: number) =>
        container.querySelectorAll<HTMLInputElement>('input[type="number"]')[
            index
        ];
    const note = () =>
        JSON.parse(screen.getByText("select").dataset.note!) as ChartNote;
    const type = (index: number, value: string) => {
        input(index).focus();
        fireEvent.change(input(index), { target: { value } });
    };
    // 기본 동작이 막히면 채보를 되돌린 것이고, 막히지 않으면 브라우저에 맡긴 것입니다.
    const undo = (target: Element) =>
        fireEvent.keyDown(target, { key: "z", ctrlKey: true });
    const redo = (target: Element) =>
        fireEvent.keyDown(target, { key: "y", ctrlKey: true });
    return { input, note, type, undo, redo };
}

describe("레인과 너비 칸을 지우고 다시 치기", () => {
    it.each([
        ["레인을 모두 지우고 5", 0, [""], 5],
        ["레인을 한 글자씩 지우고 5", 0, ["1", ""], 5],
        ["너비를 지우고 5", 1, [""], 5],
    ])("%s를 치면 5다", (_, index, erased, expected) => {
        const { input, note, type } = openNote();

        for (const value of erased) type(index, value);
        expect(input(index).value).toBe("");
        type(index, "5");

        expect(index === 0 ? note().lane + 1 : note().width).toBe(expected);
        expect(input(index).value).toBe("5");
    });

    it("비운 채 벗어나거나 되돌리면 저장된 값을 다시 보인다", () => {
        const { input, note, type, undo } = openNote();

        type(0, "");
        fireEvent.blur(input(0));
        expect(input(0).value).toBe("12");

        type(0, "5");
        type(0, "");
        fireEvent.click(screen.getByLabelText("editor.undo"));
        fireEvent.click(screen.getByText("select"));

        expect(note().lane + 1).toBe(12);
        expect(input(0).value).toBe("12");
        undo(document.body);
    });
});

describe("숫자칸의 되돌리기와 다시 실행", () => {
    it("틱을 바꾸고 벗어난 뒤 다음 칸에서 되돌리면 960이다", () => {
        const { input, note, type, undo, redo } = openNote();

        type(2, "1200");
        act(() => input(3).focus());
        expect(note().tick).toBe(1200);
        undo(input(3));
        expect(note().tick).toBe(960);
        fireEvent.click(screen.getByText("select"));
        redo(input(3));
        expect(note().tick).toBe(1200);
    });

    it.each([
        ["레인", 0, "13", 12],
        ["너비", 1, "4", 3],
        ["레인", 0, "5", 12],
    ])(
        "%s 칸(%i)에 %s 값을 반영하고 되돌리면 %i이 된다",
        (_, index, value, before) => {
            const { input, note, type, undo } = openNote();

            type(index, value);
            undo(input(index));

            expect(index === 0 ? note().lane + 1 : note().width).toBe(before);
        }
    );

    it("아직 반영하지 않은 글자가 있는 숫자칸은 브라우저에 맡긴다", () => {
        const { input, note, type, undo, redo } = openNote();

        type(2, "1200");

        expect(undo(input(2))).toBe(true);
        expect(redo(input(2))).toBe(true);
        expect(note().tick).toBe(960);
    });
});
