import { describe, expect, it } from "vitest";

import altale from "./fixtures/vid2bmap-altale-real.json";
import {
    countChartJudgments,
    findChartNoteConflicts,
    getGlissandoSnapRenderPoints,
} from "@/lib/chart-pattern/editor";
import type { ChartNote, ChartTimingPoint } from "@/lib/chart-pattern/schema";
import { getBeatMarkers, tickToMilliseconds } from "@/lib/chart-pattern/timing";
import {
    collectVid2bmapNotes,
    convertVid2bmap,
    defaultVid2bmapFirstBarTick,
    groupVid2bmapGlissando,
    snapVid2bmapTick,
    suggestVid2bmapSnap,
    vid2bmapBeatPosition,
    vid2bmapTickAt,
} from "@/lib/chart-pattern/vid2bmapConvert";
import { diffChartNotes } from "@/lib/chart-pattern/vid2bmapDiff";
import {
    applyVid2bmapMerge,
    beatLengthLabel,
    chartPositionLabel,
    defaultVid2bmapChoice,
    planVid2bmapMerge,
} from "@/lib/chart-pattern/vid2bmapMerge";
import {
    applyVid2bmapTempoChanges,
    vid2bmapBarRestore,
    estimateVid2bmapMeter,
    vid2bmapMeterFirstBarTick,
} from "@/lib/chart-pattern/vid2bmapMeter";
import {
    alignVid2bmapFirstBarTick,
    vid2bmapTimingDrift,
    detectVid2bmapTempoChanges,
    applyVid2bmapStartTiming,
    estimateVid2bmapBpm,
    chooseVid2bmapBpm,
} from "@/lib/chart-pattern/vid2bmapTempo";
import {
    barRowsFromMask,
    matchBeatFrames,
    parseNpy,
    readVid2bmapZip,
    repairVid2bmapBarRows,
} from "@/lib/chart-pattern/vid2bmapFile";
import type { Vid2bmapResult } from "@/lib/chart-pattern/vid2bmapFile";

const point = (
    tick: number,
    timeMs: number,
    bpm: number,
    numerator = 4,
    denominator: 4 | 8 = 4
): ChartTimingPoint => ({
    id: `t${tick}`,
    tick,
    timeMs,
    bpm,
    numerator,
    denominator,
});

/** NumPy .npy 바이트(v1, C 순서)를 만듭니다. */
function npy(descr: string, shape: number[], values: number[]) {
    const shapeText =
        shape.length === 1 ? `(${shape[0]},)` : `(${shape.join(", ")})`;
    let header = `{'descr': '${descr}', 'fortran_order': False, 'shape': ${shapeText}, }`;
    const total = 10 + header.length + 1;
    header += " ".repeat((64 - (total % 64)) % 64) + "\n";
    const size = descr === "<i8" ? 8 : 1;
    const bytes = new Uint8Array(10 + header.length + values.length * size);
    bytes.set([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0]);
    new DataView(bytes.buffer).setUint16(8, header.length, true);
    bytes.set(new TextEncoder().encode(header), 10);
    const view = new DataView(bytes.buffer, 10 + header.length);
    values.forEach((value, index) => {
        if (size === 8) view.setBigInt64(index * 8, BigInt(value), true);
        else view.setUint8(index, value);
    });
    return bytes;
}

/** 저장(0)과 deflate(8) 방식이 섞인 zip을 만듭니다. */
async function zip(files: [string, Uint8Array<ArrayBuffer>, boolean][]) {
    const encoder = new TextEncoder();
    const locals: Uint8Array<ArrayBuffer>[] = [];
    const centrals: Uint8Array<ArrayBuffer>[] = [];
    let offset = 0;
    for (const [name, content, deflate] of files) {
        const data: Uint8Array<ArrayBuffer> = deflate
            ? new Uint8Array(
                  await new Response(
                      new Blob([content])
                          .stream()
                          .pipeThrough(new CompressionStream("deflate-raw"))
                  ).arrayBuffer()
              )
            : content;
        const nameBytes = encoder.encode(name);
        const local = new Uint8Array(30 + nameBytes.length + data.length);
        const lv = new DataView(local.buffer);
        lv.setUint32(0, 0x04034b50, true);
        lv.setUint16(8, deflate ? 8 : 0, true);
        lv.setUint32(18, data.length, true);
        lv.setUint32(22, content.length, true);
        lv.setUint16(26, nameBytes.length, true);
        local.set(nameBytes, 30);
        local.set(data, 30 + nameBytes.length);
        const central = new Uint8Array(46 + nameBytes.length);
        const cv = new DataView(central.buffer);
        cv.setUint32(0, 0x02014b50, true);
        cv.setUint16(10, deflate ? 8 : 0, true);
        cv.setUint32(20, data.length, true);
        cv.setUint32(24, content.length, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint32(42, offset, true);
        central.set(nameBytes, 46);
        locals.push(local);
        centrals.push(central);
        offset += local.length;
    }
    const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    return new Uint8Array(
        await new Blob([...locals, ...centrals, end]).arrayBuffer()
    );
}

describe("vid2bmap file reading", () => {
    it("reads int64 and bool NumPy arrays", () => {
        expect(parseNpy(npy("<i8", [2, 3], [5, 1, 3, -2, 0, 27]))).toEqual({
            shape: [2, 3],
            values: [5, 1, 3, -2, 0, 27],
        });
        expect(parseNpy(npy("|b1", [4], [0, 1, 1, 0])).values).toEqual([
            0, 1, 1, 0,
        ]);
        expect(() => parseNpy(new Uint8Array([1, 2, 3]))).toThrow();
    });

    it("merges thick bar rows into their middle row", () => {
        expect(barRowsFromMask([0, 1, 0, 0, 1, 1, 0, 1])).toEqual([1, 4.5, 7]);
    });

    it("finds result files by name inside any folder of a stored or deflated zip", async () => {
        const archive = await zip([
            [
                "result\\chart_bar.npy",
                npy("|b1", [6], [1, 0, 0, 1, 0, 0]),
                true,
            ],
            ["result/chart_simple.npy", npy("<i8", [1, 3], [2, 4, 6]), false],
            ["result/chart_tenuto.npy", npy("<i8", [0], []), true],
            [
                "meta/song.meta.json",
                new TextEncoder().encode('{"start":[11.5,60],"end":[20,60]}'),
                false,
            ],
        ]);
        const result = await readVid2bmapZip(archive);
        expect(result).toEqual({
            fps: 60,
            startSec: 11.5,
            barRows: [0, 3],
            simple: [[2, 4, 6]],
            tenuto: [],
            trill: [],
            glissando: [],
            beatFrames: null,
            barRepairs: [],
        });
    });

    it("reads the hand column the runner adds from the LR run", async () => {
        const archive = await zip([
            ["chart_bar.npy", npy("|b1", [2], [1, 0]), false],
            [
                "chart_simple.npy",
                npy("<i8", [2, 4], [2, 4, 6, 1, 3, 1, 2, -1]),
                true,
            ],
            ["chart_tenuto.npy", npy("<i8", [1, 5], [5, 9, 20, 22, 0]), true],
        ]);
        const result = await readVid2bmapZip(archive);
        expect(result.simple).toEqual([
            [2, 4, 6, 1],
            [3, 1, 2, -1],
        ]);
        expect(result.tenuto).toEqual([[5, 9, 20, 22, 0]]);

        const wrong = await zip([
            ["chart_bar.npy", npy("|b1", [2], [1, 0]), false],
            ["chart_simple.npy", npy("<i8", [1, 2], [2, 4]), false],
            ["chart_tenuto.npy", npy("<i8", [0], []), false],
        ]);
        await expect(readVid2bmapZip(wrong)).rejects.toThrow("3 · 4");
    });

    it("says which result file is missing", async () => {
        const archive = await zip([
            ["chart_bar.npy", npy("|b1", [2], [1, 1]), false],
        ]);
        await expect(readVid2bmapZip(archive)).rejects.toThrow(
            "chart_simple.npy"
        );
    });
});

describe("vid2bmap beat positions", () => {
    const rows = [100, 140, 180, 240];

    it("measures notes between neighbouring bar lines, not by video time", () => {
        expect(vid2bmapBeatPosition(rows, 120)).toBe(0.5);
        // 간격이 60으로 늘어난 구간도 프레임 드롭 보정의 흔들림이라 같은 한 박으로 봅니다.
        expect(vid2bmapBeatPosition(rows, 210)).toBe(2.5);
        expect(vid2bmapBeatPosition(rows, 90)).toBe(-0.25);
        expect(vid2bmapBeatPosition(rows, 270)).toBe(3.5);
    });

    it("follows the time signature of each section (a beat is the denominator unit)", () => {
        const points = [point(0, 0, 120, 4, 4), point(960, 1000, 120, 6, 8)];
        expect(vid2bmapTickAt(1, 0, points)).toBe(480);
        expect(vid2bmapTickAt(2, 0, points)).toBe(960);
        expect(vid2bmapTickAt(3, 0, points)).toBe(1200);
        expect(vid2bmapTickAt(2.5, 0, points)).toBe(1080);
        expect(vid2bmapTickAt(-1, 480, points)).toBe(0);
    });

    it("snaps to a beat subdivision from the active timing point", () => {
        const points = [point(0, 0, 90, 3, 4)];
        expect(snapVid2bmapTick(1205, 6, points)).toBe(1200);
        expect(snapVid2bmapTick(1225, 4, points)).toBe(1200);
        expect(snapVid2bmapTick(1265, 4, points)).toBe(1320);
    });
});

describe("vid2bmap Altale Real regression", () => {
    const result = altale as unknown as Vid2bmapResult & {
        expected: {
            firstBarTick: number;
            snapDivisor: number;
            timingPoint: ChartTimingPoint;
            notes: [number, number, number, string, number, string][];
        };
    };
    const { expected } = result;
    const timingPoints = [expected.timingPoint];
    const collected = collectVid2bmapNotes(result);
    let serial = 0;
    const conversion = convertVid2bmap(result, collected.notes, {
        timingPoints,
        firstBarTick: expected.firstBarTick,
        snapDivisor: expected.snapDivisor,
        include: { standard: true, tenuto: true, trill: true },
        createId: () => `n${serial++}`,
    });
    const lastTick = Math.max(...expected.notes.map((note) => note[0]));
    const inRange = conversion.notes.filter((note) => note.tick <= lastTick);

    it("merges notes read twice two frames apart", () => {
        expect(collected.counts.duplicates).toBeGreaterThan(0);
        const keys = collected.notes.map(
            (n) => `${n.kind}:${n.lane}:${n.width}:${n.y}`
        );
        expect(new Set(keys).size).toBe(keys.length);
    });

    it("matches all 232 checked notes by tick, lane, width and type", () => {
        const key = (tick: number, lane: number, width: number, type: string) =>
            `${tick}:${lane}:${width}:${type}`;
        const want = expected.notes
            .map(([tick, lane, width, type]) => key(tick, lane, width, type))
            .sort();
        const got = inRange
            .map((note) => key(note.tick, note.lane, note.width, note.type))
            .sort();
        expect(got).toEqual(want);
    });

    it("keeps most tenuto lengths exact and the rest within two grid steps", () => {
        const byKey = new Map(
            inRange.map((note) => [`${note.tick}:${note.lane}`, note])
        );
        const tenutos = expected.notes.filter((note) => note[3] === "tenuto");
        const diffs = tenutos.map(
            ([tick, lane, , , duration]) =>
                byKey.get(`${tick}:${lane}`)!.durationTicks - duration
        );
        expect(diffs.filter((diff) => diff === 0).length).toBe(50);
        expect(Math.max(...diffs.map(Math.abs))).toBeLessThanOrEqual(160);
    });

    it("guesses the hand by lane centre and flags the centre notes it got wrong", () => {
        const byKey = new Map(
            inRange.map((note) => [`${note.tick}:${note.lane}`, note])
        );
        const wrong = expected.notes.filter(
            ([tick, lane, , , , hand]) =>
                byKey.get(`${tick}:${lane}`)!.hand !== hand
        );
        expect(wrong.length).toBe(5);
        const flagged = new Set(conversion.handUncertainIds);
        expect(
            wrong.every(([tick, lane]) =>
                flagged.has(byKey.get(`${tick}:${lane}`)!.id)
            )
        ).toBe(true);
    });

    it("suggests the 1/6 beat grid and starts a few beats from the right place", () => {
        expect(
            suggestVid2bmapSnap(result.barRows, collected.notes).divisor
        ).toBe(6);
        const start = defaultVid2bmapFirstBarTick(
            result.barRows,
            collected.notes,
            timingPoints
        );
        expect(Number.isInteger((expected.firstBarTick - start) / 480)).toBe(
            true
        );
    });

    it("finds no bar-line gaps and agrees with the chart BPM", () => {
        const kinds = conversion.warnings.map((warning) => warning.kind);
        expect(kinds).not.toContain("missingBar");
        expect(kinds).not.toContain("extraBar");
        expect(kinds).not.toContain("bpmMismatch");
    });
});

describe("vid2bmap warnings", () => {
    const base: Vid2bmapResult = {
        fps: 60,
        startSec: 0,
        barRows: [0, 40, 80, 120, 200, 240, 280, 300, 320, 360],
        simple: [
            [10, 3, 5],
            [400, 20, 22],
        ],
        tenuto: [],
        trill: [[50, 60, 10, 15]],
        glissando: [[70, 1, 3]],
        beatFrames: null,
    };
    const collected = collectVid2bmapNotes(base);
    const conversion = convertVid2bmap(base, collected.notes, {
        timingPoints: [point(0, 0, 120)],
        firstBarTick: 0,
        snapDivisor: 4,
        include: { standard: true, tenuto: true, trill: true },
        createId: () => crypto.randomUUID(),
    });

    it("warns about a missed or extra bar line, BPM, and always asks to check the end", () => {
        const kinds = conversion.warnings.map((warning) => warning.kind);
        expect(kinds).toContain("missingBar");
        expect(kinds).toContain("extraBar");
        expect(kinds).toContain("endCheck");
        // 40프레임 간격 @60fps는 90 BPM이라 120과 다릅니다. 곡 전체가 한 구간이라 경고도 하나입니다.
        expect(kinds.filter((kind) => kind === "bpmMismatch")).toHaveLength(1);
    });

    it("never imports glissando pieces and splits a trill into two overlapping positions", () => {
        expect(conversion.notes.some((note) => note.type === "glissando")).toBe(
            false
        );
        const trill = conversion.notes.find((note) => note.type === "trill")!;
        expect([
            trill.lane,
            trill.width,
            trill.pairLane,
            trill.pairWidth,
            // 머리 10~15(폭 6)가 오고 10~14와 11~15가 번갈아 옵니다. 영상에서는 한 칸씩 겹쳐 번갈아 나옵니다.
        ]).toEqual([10, 5, 11, 5]);
        expect(conversion.warnings).toContainEqual({
            kind: "trillSplit",
            count: 1,
        });
    });
});

describe("chart note diff", () => {
    const note = (
        id: string,
        tick: number,
        lane: number,
        extra: Partial<ChartNote> = {}
    ): ChartNote => ({
        id,
        type: "standard",
        hand: "left",
        tick,
        durationTicks: 0,
        lane,
        width: 3,
        points: [],
        ...extra,
    });

    it("splits notes into same, changed, only current and only incoming", () => {
        const current = [
            note("a", 0, 3),
            note("b", 480, 10),
            note("c", 960, 20),
        ];
        const incoming = [
            note("x", 0, 3, { hand: "right" }),
            note("y", 480, 11),
            note("z", 1440, 5),
        ];
        const diff = diffChartNotes(current, incoming);
        expect(diff.same.map(([a, b]) => [a.id, b.id])).toEqual([["a", "x"]]);
        expect(
            diff.changed.map((c) => [c.current.id, c.incoming.id, c.fields])
        ).toEqual([["b", "y", ["lane"]]]);
        expect(diff.onlyCurrent.map((n) => n.id)).toEqual(["c"]);
        expect(diff.onlyIncoming.map((n) => n.id)).toEqual(["z"]);
    });
});

describe("vid2bmap hands from the LR run", () => {
    const result: Vid2bmapResult = {
        fps: null,
        startSec: null,
        barRows: [0, 40, 80, 120],
        simple: [
            // 가운데 칸이지만 영상에서는 왼손으로 읽습니다.
            [20, 13, 15, 0],
            // 처음에는 손을 모르지만 3프레임 뒤 중복이 왼손을 알려 줍니다.
            [20, 2, 4, -1],
            [22, 2, 4, 0],
            // 손 열이 없는 옛 zip 줄이라 가운데로 두고 확인이 필요합니다.
            [60, 13, 15],
        ],
        tenuto: [[40, 60, 20, 22, 1]],
        trill: [],
        glissando: [],
        beatFrames: null,
    };
    let next = 0;
    const collected = collectVid2bmapNotes(result);
    const conversion = convertVid2bmap(result, collected.notes, {
        timingPoints: [point(0, 0, 90, 4, 4)],
        firstBarTick: 0,
        snapDivisor: 4,
        include: { standard: true, tenuto: true, trill: true },
        createId: () => `n${(next += 1)}`,
    });
    const at = (tick: number, lane: number) =>
        conversion.notes.find(
            (note) => note.tick === tick && note.lane === lane
        )!;

    it("uses the hand read from the video before the lane-centre guess", () => {
        expect(collected.counts.duplicates).toBe(1);
        expect(at(240, 13).hand).toBe("left");
        expect(at(240, 2).hand).toBe("left");
        expect(at(480, 20).hand).toBe("right");
        expect(at(720, 13).hand).toBe("right");
    });

    it("asks to check only centre notes whose hand was guessed", () => {
        expect(conversion.handKnownIds).toEqual(
            [at(240, 2), at(240, 13), at(480, 20)].map((note) => note.id)
        );
        expect(conversion.handUncertainIds).toEqual([at(720, 13).id]);
    });

    it("counts a hand difference as a change only when the hand was read", () => {
        const incoming = at(240, 13);
        const current = { ...incoming, id: "mine", hand: "right" as const };
        expect(
            diffChartNotes([current], [incoming], new Set([incoming.id]))
                .changed[0].fields
        ).toEqual(["hand"]);
        expect(diffChartNotes([current], [incoming]).same).toHaveLength(1);
    });
});

describe("vid2bmap tenuto crossing a later note", () => {
    // 테누토(0~3박)가 같은 칸의 2박 노트를 가로지릅니다. AI가 끝을 뒤의 끝 모양과 짝지은 경우입니다.
    const result: Vid2bmapResult = {
        fps: null,
        startSec: null,
        barRows: [0, 40, 80, 120, 160],
        simple: [
            [80, 10, 12, 0],
            [80, 20, 22, 1],
        ],
        tenuto: [
            [0, 120, 10, 12, 0],
            [0, 120, 16, 18, 1],
        ],
        trill: [],
        glissando: [],
        beatFrames: null,
    };
    let next = 0;
    const conversion = convertVid2bmap(
        result,
        collectVid2bmapNotes(result).notes,
        {
            timingPoints: [point(0, 0, 120, 4, 4)],
            firstBarTick: 0,
            snapDivisor: 4,
            include: { standard: true, tenuto: true, trill: true },
            createId: () => `n${(next += 1)}`,
        }
    );
    const tenutoAt = (lane: number) =>
        conversion.notes.find(
            (note) => note.type === "tenuto" && note.lane === lane
        )!;

    it("ends the tenuto one grid step before the note it crossed", () => {
        expect(tenutoAt(10).durationTicks).toBe(960 - 120);
        expect(tenutoAt(16).durationTicks).toBe(1440);
        expect(findChartNoteConflicts(conversion.notes, 480)).toEqual([]);
        expect(conversion.warnings).toContainEqual({
            kind: "tenutoTrimmed",
            ticks: [0],
        });
    });
});

describe("vid2bmap notes the hand run did not see", () => {
    // 40프레임이 1박(90 BPM 4/4)이고 첫 박자선이 틱 0입니다.
    const rows = {
        // 손을 읽은 테누토(1박, 1/2박)에서 머리 1/4박 뒤 칸 안의 손 없는 일반 노트는 몸통을 다시 읽은 것입니다.
        heldHalf: [40, 60, 20, 22, 1],
        ghost: [50, 21, 22, -1],
        // 손을 읽은 2박 테누토에서 1박 뒤 칸 안의 손 없는 노트는 진짜일 수 있어 남깁니다.
        heldTwo: [120, 200, 5, 7, 0],
        oneBeatLater: [160, 6, 7, -1],
        // 손 없는 9박 테누토는 다른 노트와 겹치고 영상에도 없던 테누토입니다.
        phantom: [240, 600, 12, 15, -1],
        underPhantom: [280, 13, 14, 0],
        // 손을 읽은 9박 테누토는 겹쳐도 남깁니다. 길이만 틀린 진짜 테누토이기 때문입니다.
        longRead: [240, 600, 1, 3, 0],
        underLongRead: [320, 2, 3, 0],
    };
    const others = [0, 80, 360, 440, 520].map((y) => [y, 25, 26, 1]);
    const build = (withHands: boolean): Vid2bmapResult => {
        const strip = (row: number[]) => (withHands ? row : row.slice(0, -1));
        return {
            fps: null,
            startSec: null,
            barRows: Array.from({ length: 20 }, (_, index) => index * 40),
            simple: [
                rows.ghost,
                rows.oneBeatLater,
                rows.underPhantom,
                rows.underLongRead,
                ...others,
            ].map(strip),
            tenuto: [
                rows.heldHalf,
                rows.heldTwo,
                rows.phantom,
                rows.longRead,
            ].map(strip),
            trill: [],
            glissando: [],
            beatFrames: null,
        };
    };
    const convert = (result: Vid2bmapResult) => {
        let next = 0;
        return convertVid2bmap(result, collectVid2bmapNotes(result).notes, {
            timingPoints: [point(0, 0, 90, 4, 4)],
            firstBarTick: 0,
            snapDivisor: 4,
            include: { standard: true, tenuto: true, trill: true },
            createId: () => `n${(next += 1)}`,
        });
    };
    const has = (notes: ChartNote[], tick: number, lane: number) =>
        notes.some((note) => note.tick === tick && note.lane === lane);

    it("drops a standard note inside a held tenuto just after its head", () => {
        const { notes } = convert(build(true));
        expect(has(notes, 600, 21)).toBe(false);
        expect(has(notes, 480, 20)).toBe(true);
    });

    it("keeps a note a full beat after the head", () => {
        expect(has(convert(build(true)).notes, 1920, 6)).toBe(true);
    });

    it("drops a long overlapping tenuto whose hand was not read, not one whose hand was", () => {
        const { notes, warnings } = convert(build(true));
        expect(has(notes, 2880, 12)).toBe(false);
        expect(has(notes, 3360, 13)).toBe(true);
        expect(has(notes, 2880, 1)).toBe(true);
        expect(warnings[0]).toEqual({
            kind: "phantomDropped",
            tenutoTicks: [2880],
            headTicks: [600],
        });
    });

    it("leaves an old zip without a hand column alone", () => {
        const { notes, warnings } = convert(build(false));
        expect(has(notes, 600, 21)).toBe(true);
        expect(has(notes, 2880, 12)).toBe(true);
        expect(
            warnings.some((warning) => warning.kind === "phantomDropped")
        ).toBe(false);
    });
});

describe("chart judgment count", () => {
    it("counts one per note and one per glissando rung", () => {
        const base = { hand: "left" as const, lane: 1, width: 2, points: [] };
        const notes: ChartNote[] = [
            { ...base, id: "s", type: "standard", tick: 0, durationTicks: 0 },
            { ...base, id: "t", type: "tenuto", tick: 480, durationTicks: 960 },
            {
                ...base,
                id: "g",
                type: "glissando",
                tick: 1920,
                durationTicks: 480,
                glissandoSnapDivisor: 16,
            },
        ];
        expect(countChartJudgments(notes, 480)).toBe(2 + 5);
    });
});

describe("chart note diff for notes moved to a nearby beat", () => {
    const note = (
        id: string,
        tick: number,
        lane: number,
        extra: Partial<ChartNote> = {}
    ): ChartNote => ({
        id,
        type: "standard",
        hand: "left",
        tick,
        durationTicks: 0,
        lane,
        width: 3,
        points: [],
        ...extra,
    });

    it("pairs the same lane moved within 1/8 of a quarter as a tick change, not remove + add", () => {
        // 예전 1/6박 초안의 1/3박(160)과 5/6박(400), 박마다 격자의 1/4박(120)과 3/4박(360)입니다.
        const current = [
            note("a", 160, 8),
            note("b", 400, 8),
            note("c", 960, 3),
        ];
        const incoming = [
            note("x", 120, 8),
            note("y", 360, 8),
            note("z", 880, 3, { type: "tenuto", durationTicks: 80 }),
        ];
        const diff = diffChartNotes(current, incoming);
        expect(
            diff.changed.map((c) => [c.current.id, c.incoming.id, c.fields])
        ).toEqual([
            ["a", "x", ["tick"]],
            ["b", "y", ["tick"]],
        ]);
        // 종류가 다르면 옮겨진 것으로 보지 않습니다.
        expect(diff.onlyCurrent.map((n) => n.id)).toEqual(["c"]);
        expect(diff.onlyIncoming.map((n) => n.id)).toEqual(["z"]);
    });
});

describe("vid2bmap merge plan with draft notes in the way", () => {
    it("defaults to removing a draft-only note an incoming note would overlap", () => {
        const base = {
            hand: "left" as const,
            points: [],
        };
        // 초안은 가로대를 일반 노트로 읽은 것(1박 뒤 4번 칸)이고, 가져올 것은 0번과 8번 칸의 글리산도(1박 길이 2박)입니다.
        const current: ChartNote[] = [
            {
                ...base,
                id: "rung",
                type: "standard",
                tick: 720,
                durationTicks: 0,
                lane: 4,
                width: 3,
            },
            {
                ...base,
                id: "far",
                type: "standard",
                tick: 2400,
                durationTicks: 0,
                lane: 20,
                width: 3,
            },
        ];
        const incoming: ChartNote[] = [
            {
                ...base,
                id: "g",
                type: "glissando",
                tick: 480,
                durationTicks: 480,
                lane: 0,
                width: 3,
                points: [{ tickOffset: 480, lane: 8, width: 3 }],
            },
        ];
        const plan = planVid2bmapMerge(
            current,
            diffChartNotes(current, incoming)
        );
        const rung = plan.items.find((item) => item.current[0]?.id === "rung")!;
        const far = plan.items.find((item) => item.current[0]?.id === "far")!;
        expect([rung.blocksIncoming, defaultVid2bmapChoice(rung)]).toEqual([
            true,
            "incoming",
        ]);
        expect(defaultVid2bmapChoice(far)).toBe("current");
    });
});

describe("chart note diff for glissando rungs", () => {
    it("counts a changed rung spacing as a path change", () => {
        const glissando: ChartNote = {
            id: "g",
            type: "glissando",
            hand: "left",
            tick: 480,
            durationTicks: 480,
            lane: 0,
            width: 3,
            glissandoSnapDivisor: 24,
            points: [{ tickOffset: 480, lane: 8, width: 3 }],
        };
        const diff = diffChartNotes(
            [glissando],
            [{ ...glissando, id: "n", glissandoSnapDivisor: 32 }]
        );
        expect(diff.changed.map((change) => change.fields)).toEqual([["path"]]);
    });
});

describe("chart position label", () => {
    const altalePoints = [point(0, 60, 90, 3, 4)];

    it("names measures and beats with fraction glyphs, before the first point as measure 0", () => {
        expect(chartPositionLabel(-480, altalePoints)).toBe("0마디 3박");
        expect(chartPositionLabel(1200, altalePoints)).toBe("1마디 3½박");
        expect(chartPositionLabel(1360, altalePoints)).toBe("1마디 3⅚박");
        expect(chartPositionLabel(1440, altalePoints)).toBe("2마디 1박");
    });

    it("restarts measures at each timing point", () => {
        const points = [point(0, 0, 120, 4, 4), point(1920, 1000, 120, 6, 8)];
        expect(chartPositionLabel(1920, points)).toBe("2마디 1박");
        expect(chartPositionLabel(1920 + 240 * 6 + 120, points)).toBe(
            "3마디 1½박"
        );
    });
});

describe("vid2bmap merge plan", () => {
    const note = (
        id: string,
        tick: number,
        lane: number,
        extra: Partial<ChartNote> = {}
    ): ChartNote => ({
        id,
        type: "standard",
        hand: "left",
        tick,
        durationTicks: 0,
        lane,
        width: 3,
        points: [],
        ...extra,
    });
    const current = [
        note("a", 0, 3),
        note("b", 480, 10),
        note("c", 960, 20),
        note("d", 1440, 5),
    ];
    const incoming = [
        note("w", 0, 3),
        note("x", 480, 11),
        note("y", 960, 16),
        note("z", 1200, 8),
        note("n", 3000, 1),
    ];
    const plan = planVid2bmapMerge(current, diffChartNotes(current, incoming));

    it("groups a moved note at one tick and keeps notes after the draft as a new section", () => {
        expect(plan.sameCount).toBe(1);
        expect(plan.items.map((item) => [item.kind, item.tick])).toEqual([
            ["changed", 480],
            ["moved", 960],
            ["onlyIncoming", 1200],
            ["onlyCurrent", 1440],
        ]);
        expect(plan.newSection.map((n) => n.id)).toEqual(["n"]);
        expect(plan.items.map(defaultVid2bmapChoice)).toEqual([
            "incoming",
            "incoming",
            "incoming",
            "current",
        ]);
    });

    it("applies choices without duplicating same notes", () => {
        const byDefault = applyVid2bmapMerge(current, plan, {}, true);
        expect(byDefault.notes.map((n) => n.id).sort()).toEqual([
            "a",
            "d",
            "n",
            "x",
            "y",
            "z",
        ]);
        expect(byDefault.removedIds.sort()).toEqual(["b", "c"]);
        const keepMine = applyVid2bmapMerge(
            current,
            plan,
            Object.fromEntries(plan.items.map((item) => [item.key, "current"])),
            false
        );
        expect(keepMine.notes.map((n) => n.id).sort()).toEqual([
            "a",
            "b",
            "c",
            "d",
        ]);
        expect(keepMine.addedIds).toEqual([]);
    });
});

describe("vid2bmap labels", () => {
    it("writes lengths in beats", () => {
        expect(beatLengthLabel(80, 480)).toBe("⅙박");
        expect(beatLengthLabel(720, 480)).toBe("1½박");
        expect(beatLengthLabel(960, 480)).toBe("2박");
    });

    it("estimates the song BPM from the median bar interval", () => {
        const rows = [0, 40, 80, 121, 160, 199, 240];
        expect(
            estimateVid2bmapBpm(
                {
                    fps: 60,
                    startSec: 0,
                    barRows: rows,
                    simple: [],
                    tenuto: [],
                    trill: [],
                    glissando: [],
                    beatFrames: null,
                },
                [point(0, 0, 90, 3, 4)]
            )
        ).toBe(90);
    });
});

describe("vid2bmap alignment with an existing draft", () => {
    const result = altale as unknown as Vid2bmapResult & {
        expected: {
            timingPoint: ChartTimingPoint;
            notes: [number, number, number, string, number, string][];
        };
    };
    const timingPoints = [result.expected.timingPoint];
    const draft: ChartNote[] = result.expected.notes.map(
        ([tick, lane, width, type, durationTicks, hand], index) => ({
            id: `d${index}`,
            type: type as ChartNote["type"],
            hand: hand as ChartNote["hand"],
            tick,
            durationTicks,
            lane,
            width,
            points: [],
        })
    );
    const { notes } = collectVid2bmapNotes(result);

    it("finds the first bar line the draft agrees with, from a default a few beats off", () => {
        const start = defaultVid2bmapFirstBarTick(
            result.barRows,
            notes,
            timingPoints
        );
        const aligned = alignVid2bmapFirstBarTick(
            result,
            notes,
            {
                timingPoints,
                snapDivisor: 6,
                include: { standard: true, tenuto: true, trill: true },
            },
            draft,
            start
        );
        expect(aligned?.tick).toBe(-480);
        expect(aligned?.matches).toBe(232);
    });

    it("does nothing for an empty draft", () => {
        expect(
            alignVid2bmapFirstBarTick(
                result,
                notes,
                {
                    timingPoints,
                    snapDivisor: 6,
                    include: { standard: true, tenuto: true, trill: true },
                },
                [],
                0
            )
        ).toBeNull();
    });
});

describe("vid2bmap very fast staircase", () => {
    it("keeps a one-frame staircase apart instead of clashing (Gaia 1마디)", () => {
        // 20프레임이 1박입니다. 박자선 120과 140 사이의 136, 137, 138에 17, 19, 21번 칸을 두고(칸이 겹칩니다) 140에 23번 칸을 둡니다.
        const stairs: Vid2bmapResult = {
            fps: 60,
            startSec: 0,
            barRows: [0, 20, 40, 60, 80, 100, 120, 140, 160],
            simple: [
                [136, 17, 19],
                [137, 19, 21],
                [138, 21, 23],
                [140, 23, 25],
            ],
            tenuto: [],
            trill: [],
            glissando: [],
            beatFrames: null,
        };
        const conversion = convertVid2bmap(
            stairs,
            collectVid2bmapNotes(stairs).notes,
            {
                timingPoints: [point(0, 0, 180, 4, 4)],
                firstBarTick: 0,
                snapDivisor: 4,
                include: { standard: true, tenuto: true, trill: true },
            }
        );
        expect(findChartNoteConflicts(conversion.notes, 480)).toEqual([]);
        expect(new Set(conversion.notes.map((note) => note.tick)).size).toBe(4);
    });
});

describe("vid2bmap dense passages", () => {
    it("re-snaps only the notes a coarse grid squeezes onto one spot", () => {
        const dense: Vid2bmapResult = {
            fps: 60,
            startSec: 0,
            barRows: [0, 40, 80, 120],
            // 박자선 간격이 40이라 1박은 한 프레임 12틱입니다. 1.5박과 1.55박(칸이 겹치고 1/6박 허용 안입니다), 2와 1/3박 근처를 둡니다.
            simple: [
                [60, 5, 7],
                [62, 6, 8],
                [93, 20, 22],
            ],
            tenuto: [],
            trill: [],
            glissando: [],
            beatFrames: null,
        };
        const { notes } = collectVid2bmapNotes(dense);
        const conversion = convertVid2bmap(dense, notes, {
            timingPoints: [point(0, 0, 90, 3, 4)],
            firstBarTick: 0,
            snapDivisor: 6,
            include: { standard: true, tenuto: true, trill: true },
        });
        const ticks = conversion.notes
            .map((note) => note.tick)
            .sort((a, b) => a - b);
        // 1/6박(80)으로는 둘 다 720이라 겹칩니다. 겹친 둘만 1/12박(40)으로 720과 760에 두고 나머지는 그대로 1120에 둡니다.
        expect(ticks).toEqual([720, 760, 1120]);
        expect(conversion.warnings).toContainEqual({
            kind: "denseSnap",
            count: 1,
            tick: 760,
        });
    });
});

describe("vid2bmap grid per beat", () => {
    const convert = (barRows: number[], simple: number[][]) => {
        const result: Vid2bmapResult = {
            fps: 60,
            startSec: 0,
            barRows,
            simple,
            tenuto: [],
            trill: [],
            glissando: [],
            beatFrames: null,
        };
        let next = 0;
        return convertVid2bmap(result, collectVid2bmapNotes(result).notes, {
            timingPoints: [point(0, 0, 90, 3, 4)],
            firstBarTick: 0,
            snapDivisor: 6,
            include: { standard: true, tenuto: true, trill: true },
            createId: () => `n${(next += 1)}`,
        });
    };

    it("keeps a 1/8-beat run in a 1/6-beat song apart instead of pairing it (Altale 35마디)", () => {
        // 40프레임이 1박이고 5프레임이 1/8박입니다. 오른손이 20번과 17번 칸을 번갈아 칩니다.
        const run = Array.from({ length: 8 }, (_, index) => [
            40 + index * 5,
            index % 2 === 0 ? 20 : 17,
            (index % 2 === 0 ? 20 : 17) + 2,
        ]);
        const conversion = convert([0, 40, 80, 120], [...run, [100, 4, 6]]);
        const ticks = conversion.notes.map((note) => note.tick);
        expect(ticks).toEqual([480, 540, 600, 660, 720, 780, 840, 900, 1200]);
        expect(conversion.warnings).toContainEqual({
            kind: "localGrid",
            count: 1,
            tick: 480,
            divisors: [8],
        });
        // 확인 대상은 1/6박으로 맞췄을 때와 자리가 달라진 것뿐입니다(0과 240은 같고 다음 박 노트도 아닙니다).
        expect(conversion.gridCheckIds).toEqual([
            "n2",
            "n3",
            "n4",
            "n6",
            "n7",
            "n8",
        ]);
    });

    it("ends a tenuto on the grid of the beat it ends in", () => {
        // 0박에서 시작한 테누토가 1/8박 연타 박(1박)의 3/8 자리(프레임 55)에서 끝나며 660틱입니다(1/6박 격자면 640입니다).
        const result: Vid2bmapResult = {
            fps: 60,
            startSec: 0,
            barRows: [0, 40, 80, 120],
            simple: [
                [40, 20, 22],
                [45, 17, 19],
                [50, 20, 22],
                [55, 17, 19],
            ],
            tenuto: [[0, 55, 4, 6]],
            trill: [],
            glissando: [],
            beatFrames: null,
        };
        const conversion = convertVid2bmap(
            result,
            collectVid2bmapNotes(result).notes,
            {
                timingPoints: [point(0, 0, 90, 3, 4)],
                firstBarTick: 0,
                snapDivisor: 6,
                include: { standard: true, tenuto: true, trill: true },
            }
        );
        const tenuto = conversion.notes.find((note) => note.type === "tenuto")!;
        expect([tenuto.tick, tenuto.durationTicks]).toEqual([0, 660]);
    });

    it("leaves a note no grid fits at its video position for the snap check", () => {
        // 120프레임이 1박입니다(한 프레임 4틱, 허용 10틱). 16틱은 어느 격자(1/16 = 30틱)에서도 10틱 넘게 벗어납니다.
        const conversion = convert(
            [0, 120, 240, 360],
            [
                [120, 4, 6],
                [124, 20, 22],
            ]
        );
        expect(conversion.notes.map((note) => note.tick)).toEqual([480, 496]);
        expect(conversion.warnings).toContainEqual({
            kind: "offGrid",
            count: 1,
            tick: 496,
        });
        expect(conversion.gridCheckIds).toEqual([conversion.notes[1].id]);
    });
});

describe("vid2bmap default first bar", () => {
    it("puts a first note read a frame before a bar line on that bar line's beat", () => {
        const notes = collectVid2bmapNotes({
            fps: 60,
            startSec: 0,
            barRows: [32, 56, 82, 108, 132],
            // アルストロメリア Real은 첫 노트 107이 박자선 108보다 1프레임 앞입니다(2.96박).
            simple: [[107, 3, 5]],
            tenuto: [],
            trill: [],
            glissando: [],
            beatFrames: null,
        }).notes;
        // 첫 노트가 첫 타이밍 포인트(0틱)의 박 안에 있어서 첫 박자선은 3박 앞입니다.
        expect(
            defaultVid2bmapFirstBarTick([32, 56, 82, 108, 132], notes, [
                point(0, 0, 144),
            ])
        ).toBe(-1440);
    });
});

describe("vid2bmap meter from accents", () => {
    // 박자선 40프레임마다 48개를 만듭니다. 마디 첫 박에는 화음과 테누토를 두고 나머지 박에는 노트 하나를 둡니다.
    const build = (numerator: number, phase: number, firstBeat = 0) => {
        const barRows = Array.from({ length: 48 }, (_, index) => index * 40);
        const simple: number[][] = [];
        const tenuto: number[][] = [];
        for (let beat = firstBeat; beat < 47; beat += 1) {
            simple.push([beat * 40, 10, 12]);
            if (beat % numerator === phase) {
                simple.push([beat * 40, 20, 22]);
                tenuto.push([beat * 40, beat * 40 + 20, 2, 4]);
            }
        }
        const result: Vid2bmapResult = {
            fps: 60,
            startSec: 0,
            barRows,
            simple,
            tenuto,
            trill: [],
            glissando: [],
            beatFrames: null,
        };
        return { result, notes: collectVid2bmapNotes(result).notes };
    };

    it("tells 3/4 from 4/4 and finds the downbeat", () => {
        const three = build(3, 1);
        expect(estimateVid2bmapMeter(three.result, three.notes)).toMatchObject({
            numerator: 3,
            clear: true,
            phase: 1,
        });
        const four = build(4, 3);
        expect(estimateVid2bmapMeter(four.result, four.notes)).toMatchObject({
            numerator: 4,
            clear: true,
            phase: 3,
        });
    });

    it("starts measure 1 at the last downbeat before the first note (Altale: first note on beat 3½)", () => {
        // 3/4박자이고 마디 첫 박은 박자선 1, 4, 7 ...입니다. 첫 노트는 박자선 3이고 1마디는 박자선 1이므로 첫 박자선이 2박 앞입니다.
        const song = build(3, 1, 3);
        const meter = estimateVid2bmapMeter(song.result, song.notes)!;
        expect(
            vid2bmapMeterFirstBarTick(song.result.barRows, song.notes, meter, [
                point(0, 0, 120, 4, 4),
            ])
        ).toBe(-480);
    });

    it("calls weak accents weak", () => {
        const flat = build(4, 0);
        // 모든 박을 같게 두므로 강세가 없습니다.
        const even: Vid2bmapResult = {
            ...flat.result,
            simple: flat.result.barRows.map((row) => [row, 10, 12]),
            tenuto: [],
        };
        const meter = estimateVid2bmapMeter(
            even,
            collectVid2bmapNotes(even).notes
        );
        expect(meter === null || meter.clear === false).toBe(true);
    });
});

describe("vid2bmap glissando", () => {
    // 40프레임이 1박입니다. 1박부터 5프레임마다 한 칸씩 오르는 조각 9개(0, 8번 칸)와 멀리 떨어진 조각 하나를 둡니다.
    const pieces = Array.from({ length: 9 }, (_, index) => [
        40 + index * 5,
        index,
        index + 2,
    ]);
    const result: Vid2bmapResult = {
        fps: 60,
        startSec: 0,
        barRows: [0, 40, 80, 120, 160],
        // 경로 위 일반 노트는 가로대를 두 번 읽은 것입니다.
        simple: [[60, 4, 6]],
        tenuto: [],
        trill: [],
        glissando: [...pieces, [150, 20, 22]],
        beatFrames: null,
    };
    const collected = collectVid2bmapNotes(result);

    it("joins pieces into chains and drops a lone piece", () => {
        const { chains, dropped } = groupVid2bmapGlissando(collected.notes);
        expect(chains.map((chain) => chain.length)).toEqual([9]);
        expect(dropped).toBe(1);
    });

    it("imports a chain as one glissando with a simplified path and drops rung reads", () => {
        let next = 0;
        const conversion = convertVid2bmap(result, collected.notes, {
            timingPoints: [point(0, 0, 90, 3, 4)],
            firstBarTick: 0,
            snapDivisor: 6,
            include: {
                standard: true,
                tenuto: true,
                trill: true,
                glissando: true,
            },
            createId: () => `n${(next += 1)}`,
        });
        expect(conversion.notes).toHaveLength(1);
        const [glissando] = conversion.notes;
        expect(glissando).toMatchObject({
            type: "glissando",
            hand: "left",
            tick: 480,
            durationTicks: 480,
            lane: 0,
            width: 3,
            // 5프레임(= 1/8박)마다 조각을 두고 가로대는 1/32입니다.
            glissandoSnapDivisor: 32,
            points: [{ tickOffset: 480, lane: 8, width: 3 }],
        });
        expect(conversion.glissandoIds).toEqual([glissando.id]);
        expect(conversion.warnings).toContainEqual({
            kind: "glissandoJoined",
            count: 1,
            dropped: 1,
            rungNotes: 1,
        });
    });

    it("makes one rung per piece even when the game spacing is off the grid (Gaia: 10 pieces in a beat)", () => {
        // 20프레임이 1박(180 BPM)입니다. 조각 10개가 2~3프레임 간격으로 한 박에 있어 판정이 10개입니다.
        const ys = [0, 2, 5, 8, 10, 12, 14, 16, 18, 21];
        const gaia: Vid2bmapResult = {
            ...result,
            barRows: [0, 20, 40, 60],
            simple: [],
            glissando: ys.map((y, index) => [20 + y, 25 - index, 27 - index]),
        };
        const conversion = convertVid2bmap(
            gaia,
            collectVid2bmapNotes(gaia).notes,
            {
                timingPoints: [point(0, 0, 180, 4, 4)],
                firstBarTick: 0,
                snapDivisor: 4,
                include: {
                    standard: true,
                    tenuto: true,
                    trill: true,
                    glissando: true,
                },
            }
        );
        const [glissando] = conversion.notes;
        expect(getGlissandoSnapRenderPoints(glissando, 480)).toHaveLength(10);
        expect(glissando.glissandoSnapDivisor).toBe(36);
    });

    it("fills a rung the extraction skipped (Altale 34마디: 11 · 4 · 11 · 4 frames)", () => {
        const ys = [0, 11, 15, 26, 30];
        const skipped: Vid2bmapResult = {
            ...result,
            simple: [],
            glissando: ys.map((y, index) => [
                40 + y,
                12 - index * 3,
                14 - index * 3,
            ]),
        };
        const conversion = convertVid2bmap(
            skipped,
            collectVid2bmapNotes(skipped).notes,
            {
                timingPoints: [point(0, 0, 90, 3, 4)],
                firstBarTick: 0,
                snapDivisor: 6,
                include: {
                    standard: true,
                    tenuto: true,
                    trill: true,
                    glissando: true,
                },
            }
        );
        // 조각 5개에 11프레임 간격마다 하나를 더해 7개입니다.
        expect(
            getGlissandoSnapRenderPoints(conversion.notes[0], 480)
        ).toHaveLength(7);
    });

    it("does not fill gaps in a fast glissando whose spacing is uneven by nature (2026-10-19)", () => {
        // 2~3프레임 간격 사이에 5프레임이 있어도 빠른 글리산도는 간격이 원래 들쭉날쭉하므로 건너뛴 가로대로 보지 않습니다(조각 수와 판정 수가 같습니다).
        const ys = [0, 2, 4, 7, 12, 14, 16, 19];
        const fast: Vid2bmapResult = {
            ...result,
            simple: [],
            glissando: ys.map((y, index) => [40 + y, index, index + 2]),
        };
        const conversion = convertVid2bmap(
            fast,
            collectVid2bmapNotes(fast).notes,
            {
                timingPoints: [point(0, 0, 90, 3, 4)],
                firstBarTick: 0,
                snapDivisor: 6,
                include: {
                    standard: true,
                    tenuto: true,
                    trill: true,
                    glissando: true,
                },
            }
        );
        expect(
            getGlissandoSnapRenderPoints(conversion.notes[0], 480)
        ).toHaveLength(8);
    });

    it("leaves glissando out unless asked", () => {
        const conversion = convertVid2bmap(result, collected.notes, {
            timingPoints: [point(0, 0, 90, 3, 4)],
            firstBarTick: 0,
            snapDivisor: 6,
            include: { standard: true, tenuto: true, trill: true },
        });
        expect(conversion.notes.map((note) => note.type)).toEqual(["standard"]);
    });
});

describe("vid2bmap bar line repair", () => {
    // 160 BPM(22.5프레임) 80박입니다. AI 박자선(y)은 원본 프레임에 9를 더한 값입니다(격자 12번 줄, 판정선, 22줄)
    const beats = Array.from({ length: 80 }, (_, beat) =>
        Math.round(30 + beat * 22.5)
    );
    const frames = (skip: number[] = []) => ({
        frames: beats.filter((_, beat) => !skip.includes(beat)),
        row: 12,
        gridRows: 22,
    });
    const rowsOf = (list: number[]) => list.map((frame) => frame + 9);

    it("fills a bar line the AI missed from the raw frames, like 海神 Real 18마디", () => {
        const rows = rowsOf(beats.filter((_, beat) => beat !== 40));
        const repaired = repairVid2bmapBarRows(rows, frames());
        expect(repaired.rows).toEqual(rowsOf(beats));
        expect(repaired.repairs).toEqual([
            { row: beats[40] + 9, kind: "inserted", evidence: "frames" },
        ]);
    });

    it("fills by spacing only when neither has the line, and keeps a fermata", () => {
        const missing = repairVid2bmapBarRows(
            rowsOf(beats.filter((_, beat) => beat !== 40)),
            frames([40])
        );
        expect(missing.rows).toHaveLength(80);
        expect(missing.repairs[0]).toMatchObject({
            kind: "inserted",
            evidence: "spacing",
        });
        // 한 박을 1.55배로 끄는 페르마타는 원본에도 선이 없으면 그대로 한 박으로 봅니다.
        const fermata = beats.map((frame, beat) =>
            beat > 40 ? frame + 12 : frame
        );
        const kept = repairVid2bmapBarRows(rowsOf(fermata), {
            ...frames(),
            frames: fermata,
        });
        expect(kept.rows).toEqual(rowsOf(fermata));
        expect(kept.repairs).toEqual([]);
    });

    it("drops a line read twice and matches every line to its raw frame", () => {
        const doubled = [...rowsOf(beats), beats[30] + 9 + 2].sort(
            (left, right) => left - right
        );
        const repaired = repairVid2bmapBarRows(doubled, frames());
        expect(repaired.rows).toHaveLength(80);
        expect(repaired.repairs).toMatchObject([
            { kind: "removed", evidence: "spacing" },
        ]);
        // 원본 프레임에 없는 박(20번째)만 짝이 없습니다.
        const matched = matchBeatFrames(rowsOf(beats), frames([20]));
        expect(matched.filter((frame) => frame === null)).toHaveLength(1);
        expect(matched[20]).toBeNull();
        expect(matched[21]).toBe(beats[21]);
    });

    it("keeps the tempo on the same beats as the notes after a missed bar line", () => {
        const rows = repairVid2bmapBarRows(
            rowsOf(beats.filter((_, beat) => beat !== 40)),
            frames()
        ).rows;
        const song = {
            fps: 60,
            startSec: 0,
            barRows: rows,
            simple: [],
            tenuto: [],
            trill: [],
            glissando: [],
            beatFrames: frames(),
        } satisfies Vid2bmapResult;
        const base = [point(0, 0, 160, 4, 4)];
        const tempo = detectVid2bmapTempoChanges(song, 0, base);
        expect(tempo?.changes).toEqual([]);
        expect(tempo?.startMismatch).toBeNull();
        expect(vid2bmapTimingDrift(song, 0, base)?.onVideo).toBe(true);
    });
});

describe("vid2bmap tempo changes from raw beat frames", () => {
    // 60fps에서 90 BPM은 40프레임이고 83 BPM은 43.37프레임입니다. 박자선은 격자 12번 줄(22줄)이고 판정선까지 9프레임입니다.
    const build = (drop?: number) => {
        const frames: number[] = [];
        let frame = 30;
        for (let beat = 0; beat < 90; beat += 1) {
            frames.push(Math.round(frame * 100) / 100);
            frame += beat < 60 ? 40 : 3600 / 83;
        }
        const barRows = frames.map((value) => Math.round(value + 9));
        const beatFrames =
            drop === undefined
                ? frames
                : frames.filter((_, index) => index !== drop);
        return {
            fps: 60,
            startSec: 11.5,
            barRows,
            simple: [],
            tenuto: [],
            trill: [],
            glissando: [],
            beatFrames: { frames: beatFrames, row: 12, gridRows: 22 },
        } satisfies Vid2bmapResult;
    };
    const altalePoints = [point(0, 60, 90, 3, 4)];

    it("proposes one timing point at the beat where the tempo drops", () => {
        const tempo = detectVid2bmapTempoChanges(build(), -480, altalePoints);
        expect(tempo?.startMismatch).toBeNull();
        expect(tempo?.changes).toHaveLength(1);
        const [change] = tempo!.changes;
        // 60번째 박자선은 -480 + 60 * 480입니다.
        expect(change.tick).toBe(28320);
        expect(change.bpm).toBe(83);
        expect(change.fromBpm).toBe(90);
        expect(Math.abs(change.measuredBpm - 83)).toBeLessThan(0.2);
    });

    it("recovers a missed bar line instead of seeing a tempo change", () => {
        const tempo = detectVid2bmapTempoChanges(build(20), -480, altalePoints);
        expect(
            tempo?.changes.map((change) => [change.tick, change.bpm])
        ).toEqual([[28320, 83]]);
    });

    it("proposes the start BPM measured over the whole first section", () => {
        // 144 BPM(25프레임) 곡은 영상처럼 정수 프레임입니다. 처음 16박은 조금씩 앞당겨졌다 되돌아옵니다(최대 1.5프레임).
        // 구간 전체 직선 맞춤은 143.98이지만 정수 144가 끝까지 흔들림 안에 듭니다. 새 초안은 기본 120입니다.
        const frames = Array.from({ length: 120 }, (_, beat) =>
            Math.round(30 + 25 * beat - (beat < 16 ? beat * 0.1 : 0))
        );
        const song = {
            ...build(),
            barRows: frames.map((value) => Math.round(value + 9)),
            beatFrames: { frames, row: 12, gridRows: 22 },
        };
        const tempo = detectVid2bmapTempoChanges(song, -1440, [
            point(0, 0, 120, 4, 4),
        ]);
        expect(tempo?.changes).toEqual([]);
        expect(tempo?.startMismatch).toMatchObject({
            bpm: 144,
            chartBpm: 120,
            beats: frames.length - 1,
        });
    });

    it("changes only the start timing's BPM and meter, like editing it in the editor", () => {
        const points = [point(0, 60, 120, 4, 4), point(1920, 2000, 100, 3, 4)];
        expect(applyVid2bmapStartTiming(points, { bpm: 144 })).toEqual([
            { ...points[0], bpm: 144 },
            points[1],
        ]);
        expect(
            applyVid2bmapStartTiming(points, { bpm: null, numerator: 3 })
        ).toEqual([{ ...points[0], numerator: 3 }, points[1]]);
        // 시작 시각(음원 오프셋)을 옮기면 뒤 포인트도 같은 만큼 움직이고 박 사이 간격은 그대로입니다.
        expect(applyVid2bmapStartTiming(points, { timeMs: 500 })).toEqual([
            { ...points[0], timeMs: 500 },
            { ...points[1], timeMs: 2440 },
        ]);
    });

    it("picks the simplest BPM that stays on the video's beats to the end of the section", () => {
        // 60fps에서 박 위치를 영상처럼 정수 프레임으로 둡니다. 흔들림은 반올림뿐입니다.
        const beatsAt = (bpm: number, count: number) =>
            Array.from({ length: count }, (_, index) =>
                Math.round((index * 3600) / bpm)
            );
        const toBpm = (framesPerBeat: number) => 3600 / framesPerBeat;
        // 222.22에 300박이면 정수 222는 끝에서 어긋나므로 소수 첫째 자리까지 맞춥니다.
        const long = chooseVid2bmapBpm(beatsAt(222.22, 300), toBpm);
        expect(long.bpm).toBe(222.2);
        expect(long.integerDriftFrames).toBeGreaterThan(long.noiseFrames + 0.5);
        // 정수 곡은 정수 그대로 두고 반 BPM 곡은 0.5 단위로 둡니다.
        expect(chooseVid2bmapBpm(beatsAt(180, 300), toBpm).bpm).toBe(180);
        expect(chooseVid2bmapBpm(beatsAt(150.5, 200), toBpm).bpm).toBe(150.5);
        // 짧은 구간이면 그 안에서 222와 222.22가 구분되지 않습니다.
        expect(chooseVid2bmapBpm(beatsAt(222.22, 40), toBpm).bpm).toBe(222);
        // 160 곡 180박에서 70박째부터 박 위치가 3프레임 밀린 계단(녹화 프레임 누락처럼)은 앞뒤를 따로 맞춰 160으로 만듭니다.
        const stepped = beatsAt(160, 180).map((frame, index) =>
            index >= 70 ? frame + 3 : frame
        );
        expect(chooseVid2bmapBpm(stepped, toBpm).bpm).toBe(160);
    });

    it("follows a tempo that moves beat by beat so every beat stays on the video's beat lines", () => {
        // 곡마다 규칙을 맞추지 않아도 두 박 멈칫, 12박 리타르단도, 곡 전체 박마다 흔들림(유비트 채보처럼)을 모두 다룹니다.
        const cases = {
            dip: (beat: number) => (beat === 60 || beat === 61 ? 140 : 160),
            ritardando: (beat: number) =>
                beat >= 100 && beat < 112
                    ? 160 - 70 * Math.sin((Math.PI * (beat - 100)) / 12)
                    : 160,
            wobble: (beat: number) =>
                160 + 6 * Math.sin(beat * 1.3) + 4 * Math.sin(beat * 0.31),
        };
        const results = Object.fromEntries(
            Object.entries(cases).map(([name, bpmAt]) => {
                // 60fps 정수 프레임으로 둡니다(영상처럼)
                const frames: number[] = [];
                let frame = 30;
                for (let beat = 0; beat < 200; beat += 1) {
                    frames.push(Math.round(frame));
                    frame += 3600 / bpmAt(beat);
                }
                const song = {
                    ...build(),
                    barRows: frames.map((value) => value + 9),
                    beatFrames: { frames, row: 12, gridRows: 22 },
                };
                const base = [point(0, 0, 160, 4, 4)];
                const tempo = detectVid2bmapTempoChanges(song, 0, base)!;
                const timing = applyVid2bmapTempoChanges(
                    applyVid2bmapStartTiming(base, {
                        bpm: tempo.startMismatch?.bpm,
                    }),
                    tempo.changes
                );
                // 박자선 n번째는 n * 480틱입니다. 영상 박자선과의 차이는 60fps 2.5프레임인 42ms 안입니다.
                const worst = Math.max(
                    ...frames.map((value, beat) =>
                        Math.abs(
                            tickToMilliseconds(beat * 480, timing, 480) -
                                ((value - frames[0]) / 60) * 1000
                        )
                    )
                );
                return [
                    name,
                    {
                        tempo,
                        worst,
                        // 가져오기 창의 기존 타이밍 포인트를 영상 타이밍으로 맞추면 넣기 전은 어긋나고 넣은 뒤는 맞습니다.
                        before: vid2bmapTimingDrift(song, 0, base),
                        after: vid2bmapTimingDrift(song, 0, timing),
                    },
                ];
            })
        );
        for (const { worst, before, after } of Object.values(results)) {
            expect(worst).toBeLessThanOrEqual(42);
            expect(before?.onVideo).toBe(false);
            expect(after?.onVideo).toBe(true);
        }
        // 멈칫은 한 카드에 포인트 둘(느려졌다 160으로 돌아옵니다)과 영상 박 간격을 함께 담습니다.
        const [dip] = results.dip.tempo.changes;
        expect(results.dip.tempo.changes).toHaveLength(1);
        expect(dip.points).toHaveLength(2);
        expect(dip.points[1].bpm).toBe(160);
        expect(dip.beatFrames.length).toBeGreaterThan(0);
        // 꾸준한 곡에서 한 번 바뀌는 곳은 지금처럼 포인트 하나입니다(아래 Altale 테스트)
    });

    it("puts the bar lines back on the song's downbeat after a card ending mid-bar, like osu! mappers do", () => {
        // 4/4박자에 160 BPM입니다. 2마디 3박부터 120이 되고 3마디 2박에 160으로 돌아오며(마디 중간) 4마디 1박에 160이 한 번 더 나옵니다.
        const base = [point(0, 0, 160, 4, 4)];
        const card = (ticks: [number, number][]) => ({
            tick: ticks[0][0],
            points: ticks.map(([tick, bpm]) => ({ tick, bpm })),
            bpm: ticks[ticks.length - 1][1],
            measuredBpm: 0,
            beats: 3,
            fromBpm: 160,
            integerDriftFrames: 0,
            beatFrames: [30, 30, 30],
        });
        const ritardando = card([
            [6 * 480, 120],
            [9 * 480, 160],
        ]);
        expect(vid2bmapBarRestore(ritardando, base, [ritardando])).toEqual({
            tick: 12 * 480,
            bpm: 160,
        });
        const timing = applyVid2bmapTempoChanges(base, [ritardando]);
        expect(timing.map((entry) => [entry.tick / 480, entry.bpm])).toEqual([
            [0, 160],
            [6, 120],
            [9, 160],
            [12, 160],
        ]);
        // 4마디부터 마디선(강박)이 곡의 마디 첫 박에 다시 옵니다.
        const accents = getBeatMarkers(timing, 480, 0, 12000)
            .filter((marker) => marker.accent && marker.tick >= 12 * 480)
            .map((marker) => (marker.tick / 480) % 4);
        expect(new Set(accents)).toEqual(new Set([0]));
        // 마지막 포인트가 마디 첫 박이거나 다음 마디 첫 박까지 다른 포인트가 있으면 더하지 않습니다.
        const dip = card([
            [6 * 480, 150],
            [8 * 480, 160],
        ]);
        expect(vid2bmapBarRestore(dip, base, [dip])).toBeNull();
        const next = card([[11 * 480, 140]]);
        expect(
            vid2bmapBarRestore(ritardando, base, [ritardando, next])
        ).toBeNull();
    });

    it("stays quiet for a steady song and without beat frames", () => {
        const steady = {
            ...build(),
            beatFrames: {
                frames: Array.from(
                    { length: 60 },
                    (_, index) => 30 + index * 40
                ),
                row: 12,
                gridRows: 22,
            },
        };
        expect(
            detectVid2bmapTempoChanges(steady, -480, altalePoints)?.changes
        ).toEqual([]);
        expect(
            detectVid2bmapTempoChanges(
                { ...build(), beatFrames: null },
                -480,
                altalePoints
            )
        ).toBeNull();
    });

    it("turns proposals into timing points continuing the time and signature", () => {
        // 3/4박자의 마디 첫 박(60박째)이라 마디선 맞춤 포인트는 붙지 않습니다.
        const points = applyVid2bmapTempoChanges(
            altalePoints,
            [
                {
                    tick: 28800,
                    points: [{ tick: 28800, bpm: 83 }],
                    bpm: 83,
                    measuredBpm: 83.02,
                    beats: 30,
                    fromBpm: 90,
                    integerDriftFrames: 0,
                    beatFrames: [],
                },
            ],
            () => "t-new"
        );
        expect(points).toEqual([
            altalePoints[0],
            {
                id: "t-new",
                tick: 28800,
                timeMs:
                    Math.round((60 + (28800 / 480) * (60000 / 90)) * 1000) /
                    1000,
                bpm: 83,
                numerator: 3,
                denominator: 4,
            },
        ]);
    });

    it("leaves the bar-interval BPM warning to the proposal when beat frames exist", () => {
        const result = build();
        const { notes } = collectVid2bmapNotes(result);
        const kinds = convertVid2bmap(result, notes, {
            timingPoints: altalePoints,
            firstBarTick: -480,
            snapDivisor: 6,
            include: { standard: true, tenuto: true, trill: true },
        }).warnings.map((warning) => warning.kind);
        expect(kinds).not.toContain("bpmMismatch");
    });
});
