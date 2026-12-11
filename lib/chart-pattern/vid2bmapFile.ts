/**
 * vid2bmap(김영훈, 최성희, KAIST, MIT) 추출 결과 zip을 읽습니다. 브라우저와 Node에서 함께 쓰고 새 의존성은 없습니다.
 * zip은 중앙 디렉터리만 읽고(ZIP64와 암호화는 없습니다), 압축은 내장 DecompressionStream(deflate-raw)으로 풉니다.
 * .npy는 NumPy 고정 형식(v1~v3, C 순서) 중 vid2bmap이 쓰는 정수, 불리언, 실수만 읽습니다.
 */

export interface NpyArray {
    shape: number[];
    values: number[];
}

export interface Vid2bmapResult {
    /** 영상 fps와 추출 시작 시각(초)입니다. meta JSON이 없으면 null입니다. */
    fps: number | null;
    startSec: number | null;
    /** 박자선이 있는 줄(y)입니다. 붙어 있는 줄은 하나로 합친 가운데 값입니다. */
    barRows: number[];
    /**
     * [y, x1, x2, 손?]입니다. 손 열은 실행 스크립트가 LR_classification 결과에서 붙인 것입니다(0은 왼손, 1은 오른손, -1은 모름).
     * 옛 zip에는 없습니다.
     */
    simple: number[][];
    /** [y1, y2, x1, x2, 손?] */
    tenuto: number[][];
    /** [y1, y2, x1, x2, 손?] */
    trill: number[][];
    /** [y, x1, x2, 손?]이며 대각선 노트를 조각으로 읽은 것입니다. */
    glissando: number[][];
    /**
     * 박자선이 격자 한 줄(row)을 지난 실제 영상 프레임입니다(시작 프레임 기준, vid2bmap 보정 전). 템포 측정에 씁니다.
     * 실행 스크립트가 labels.npy에서 뽑아 넣습니다. 옛 zip에는 없습니다(null)
     */
    beatFrames: { frames: number[]; row: number; gridRows: number } | null;
    /** 읽을 때 바로잡은 박자선입니다. AI가 놓친 선을 메우거나 두 번 잡은 선을 뺀 자리(y)입니다. */
    barRepairs?: Vid2bmapBarRepair[];
}

export interface Vid2bmapBarRepair {
    row: number;
    kind: "inserted" | "removed";
    /** frames는 원본 프레임 박자선에 그 선이 있었다는 뜻이고 spacing은 둘 다 없어 간격 배수로 채웠다는 뜻입니다. */
    evidence: "frames" | "spacing";
}

type BeatFrames = NonNullable<Vid2bmapResult["beatFrames"]>;

const localMedian = (values: number[], index: number) => {
    const window = values
        .slice(Math.max(0, index - 4), index + 5)
        .filter((_, position) => position !== Math.min(index, 4));
    const sorted = [...(window.length > 0 ? window : [values[index]])].sort(
        (left, right) => left - right
    );
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** 원본 프레임 박자선과 이만큼(박 간격 비율) 안이면 같은 선으로 봅니다. */
const BEAT_MATCH_RATIO = 0.35;

/**
 * AI 박자선(보정된 시간축의 y)마다 짝이 되는 원본 프레임 박자선(beat_frames)을 찾습니다. 없으면 null입니다.
 * 첫 짝은 격자 줄에서 판정선 줄까지 줄 수만큼(한 줄이 한 프레임) 뒤에 있고, 그다음은 앞 짝의 차이(프레임 빠짐 보정으로 조금씩 변합니다)를 따라갑니다.
 */
export function matchBeatFrames(
    rows: number[],
    beatFrames: BeatFrames | null
): (number | null)[] {
    const matched: (number | null)[] = rows.map(() => null);
    if (!beatFrames || beatFrames.frames.length === 0 || rows.length < 2) {
        return matched;
    }
    const frames = beatFrames.frames;
    const intervals = rows.slice(1).map((row, index) => row - rows[index]);
    const expected = frames[0] + (beatFrames.gridRows - 1 - beatFrames.row);
    let first = 0;
    rows.forEach((row, index) => {
        if (Math.abs(row - expected) < Math.abs(rows[first] - expected)) {
            first = index;
        }
    });
    if (Math.abs(rows[first] - expected) > 20) return matched;
    let offset = rows[first] - frames[0];
    /** 마지막 짝 다음의 원본 박자선입니다. */
    let next = 0;
    for (let index = first; index < rows.length; index += 1) {
        const local = localMedian(
            intervals,
            Math.min(index, intervals.length - 1)
        );
        const predicted = rows[index] - offset;
        let cursor = next;
        while (
            cursor + 1 < frames.length &&
            Math.abs(frames[cursor + 1] - predicted) <=
                Math.abs(frames[cursor] - predicted)
        ) {
            cursor += 1;
        }
        if (cursor >= frames.length) break;
        const found: number | null =
            Math.abs(frames[cursor] - predicted) <= local * BEAT_MATCH_RATIO
                ? cursor
                : null;
        if (found !== null) {
            matched[index] = frames[found];
            offset = rows[index] - frames[found];
            next = found + 1;
        }
    }
    return matched;
}

/**
 * 짝이 없는 줄의 원본 프레임 시각은 앞뒤 짝 사이 원본 시간을 박 수로 고르게 나눠 구합니다(AI 박자선 위치는 +-8프레임 흔들려서
 * 그대로 쓰면 템포가 튑니다. Towards the TOWER 48마디가 427 BPM이 됩니다). 처음과 마지막 짝 바깥은 가장 가까운 짝의 차이를 씁니다.
 */
export function beatFrameTimes(rows: number[], matched: (number | null)[]) {
    const known = matched
        .map((frame, index) => (frame === null ? null : index))
        .filter((index): index is number => index !== null);
    if (known.length === 0) return null;
    return rows.map((row, index) => {
        const frame = matched[index];
        if (frame !== null) return frame;
        const before = [...known]
            .reverse()
            .find((candidate) => candidate < index);
        const after = known.find((candidate) => candidate > index);
        if (before === undefined)
            return row - (rows[after!] - (matched[after!] as number));
        if (after === undefined)
            return row - (rows[before] - (matched[before] as number));
        const start = matched[before] as number;
        const end = matched[after] as number;
        return start + ((end - start) * (index - before)) / (after - before);
    });
}

/**
 * AI 박자선을 바로잡아 노트 배치와 템포와 박자 추정이 같은 박자선을 쓰게 합니다.
 * 간격이 주변의 1.5배 넘으면 그 안에 원본 프레임 박자선이 있을 때 그 자리에 메우고, 둘 다 없으면 1.8배 넘을 때만
 * 고르게 메웁니다(그 아래는 한 박을 길게 끄는 페르마타일 수 있어 그대로 둡니다). 절반 아래로 붙은 선은 두 번 잡은 것으로 보고 뺍니다.
 */
export function repairVid2bmapBarRows(
    rows: number[],
    beatFrames: BeatFrames | null
): { rows: number[]; repairs: Vid2bmapBarRepair[] } {
    const repairs: Vid2bmapBarRepair[] = [];
    if (rows.length < 3) return { rows, repairs };
    // 두 번 잡은 선은 짧은 간격 둘을 합쳐 한 박에 가까우면 가운데 선을 뺍니다. 원본 프레임에 짝이 있는 선은 빼지 않습니다.
    const matched = matchBeatFrames(rows, beatFrames);
    let kept = [...rows];
    let keptMatched = [...matched];
    for (let index = 1; index + 1 < kept.length; index += 1) {
        const intervals = kept.slice(1).map((row, at) => row - kept[at]);
        const local = localMedian(intervals, index);
        const before = kept[index] - kept[index - 1];
        const after = kept[index + 1] - kept[index];
        if (
            Math.min(before, after) < local * 0.6 &&
            before + after < local * 1.4 &&
            keptMatched[index] === null
        ) {
            repairs.push({
                row: kept[index],
                kind: "removed",
                evidence: "spacing",
            });
            kept = kept.filter((_, at) => at !== index);
            keptMatched = keptMatched.filter((_, at) => at !== index);
            index -= 1;
        }
    }
    const times = beatFrameTimes(kept, keptMatched);
    const frames = beatFrames?.frames ?? [];
    const intervals = kept.slice(1).map((row, index) => row - kept[index]);
    const repaired: number[] = [kept[0]];
    intervals.forEach((interval, index) => {
        const local = localMedian(intervals, index);
        const ratio = interval / local;
        if (ratio >= 1.5) {
            const start = kept[index];
            const end = kept[index + 1];
            const inside =
                times === null
                    ? []
                    : frames
                          .map((frame) => {
                              // 앞 줄의 시간 차이로 원본 프레임의 y를 구합니다.
                              const offset = start - times[index];
                              return frame + offset;
                          })
                          .filter(
                              (row) =>
                                  row > start + local * 0.25 &&
                                  row < end - local * 0.25
                          );
            if (inside.length > 0) {
                for (const row of inside) {
                    repaired.push(row);
                    repairs.push({ row, kind: "inserted", evidence: "frames" });
                }
            } else if (ratio >= 1.8) {
                const count = Math.round(ratio);
                for (let step = 1; step < count; step += 1) {
                    const row = start + (interval * step) / count;
                    repaired.push(row);
                    repairs.push({
                        row,
                        kind: "inserted",
                        evidence: "spacing",
                    });
                }
            }
        }
        repaired.push(kept[index + 1]);
    });
    return { rows: repaired, repairs };
}

const NPY_MAGIC = [0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59];

export function parseNpy(bytes: Uint8Array): NpyArray {
    if (NPY_MAGIC.some((value, index) => bytes[index] !== value)) {
        throw new Error("NumPy(.npy) 파일이 아닙니다.");
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const major = bytes[6];
    const headerLength =
        major === 1 ? view.getUint16(8, true) : view.getUint32(8, true);
    const headerStart = major === 1 ? 10 : 12;
    const header = new TextDecoder("latin1").decode(
        bytes.subarray(headerStart, headerStart + headerLength)
    );
    const descr = /'descr'\s*:\s*'([^']+)'/.exec(header)?.[1];
    const fortran = /'fortran_order'\s*:\s*(True|False)/.exec(header)?.[1];
    const shapeText = /'shape'\s*:\s*\(([^)]*)\)/.exec(header)?.[1];
    if (!descr || !fortran || shapeText === undefined) {
        throw new Error("NumPy 헤더를 읽을 수 없습니다.");
    }
    if (fortran === "True") {
        throw new Error("Fortran 순서 배열은 지원하지 않습니다.");
    }
    const shape = shapeText
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        .map(Number);
    const count = shape.reduce((product, size) => product * size, 1);
    const dataStart = headerStart + headerLength;
    // 형식별로 읽습니다. 정렬이 맞지 않을 수 있어 필요한 만큼 새 버퍼로 복사합니다.
    const data = bytes.slice(dataStart);
    const dataView = new DataView(data.buffer);
    const values: number[] = new Array(count);
    const readers: Record<string, [number, (offset: number) => number]> = {
        "<i8": [8, (offset) => Number(dataView.getBigInt64(offset, true))],
        "<u8": [8, (offset) => Number(dataView.getBigUint64(offset, true))],
        "<i4": [4, (offset) => dataView.getInt32(offset, true)],
        "<u4": [4, (offset) => dataView.getUint32(offset, true)],
        "<i2": [2, (offset) => dataView.getInt16(offset, true)],
        "<u2": [2, (offset) => dataView.getUint16(offset, true)],
        "|i1": [1, (offset) => dataView.getInt8(offset)],
        "|u1": [1, (offset) => dataView.getUint8(offset)],
        "|b1": [1, (offset) => (dataView.getUint8(offset) ? 1 : 0)],
        "<f4": [4, (offset) => dataView.getFloat32(offset, true)],
        "<f8": [8, (offset) => dataView.getFloat64(offset, true)],
    };
    const reader = readers[descr];
    if (!reader) throw new Error(`지원하지 않는 NumPy 형식입니다: ${descr}`);
    const [size, read] = reader;
    if (data.byteLength < count * size) {
        throw new Error("NumPy 데이터가 잘려 있습니다.");
    }
    for (let index = 0; index < count; index += 1) {
        values[index] = read(index * size);
    }
    return { shape, values };
}

/** 2차원 배열을 줄 목록으로 바꿉니다. np.empty((0, n))이 (0,)으로 저장된 경우도 빈 목록으로 읽습니다. columns는 받을 수 있는 열 수입니다. */
function npyRows(array: NpyArray, columns: number[]): number[][] {
    if (array.values.length === 0) return [];
    const width = array.shape[1];
    if (array.shape.length !== 2 || !columns.includes(width)) {
        throw new Error(
            `열 ${columns.join(" · ")}개짜리 배열이어야 합니다(지금 ${array.shape.join("×")}).`
        );
    }
    const rows: number[][] = [];
    for (let index = 0; index < array.values.length; index += width) {
        rows.push(array.values.slice(index, index + width));
    }
    return rows;
}

interface ZipEntry {
    name: string;
    method: number;
    compressedSize: number;
    localOffset: number;
}

function listZipEntries(bytes: Uint8Array): ZipEntry[] {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (
        let offset = bytes.byteLength - 22;
        offset >= Math.max(0, bytes.byteLength - 22 - 0xffff);
        offset -= 1
    ) {
        if (view.getUint32(offset, true) === 0x06054b50) {
            end = offset;
            break;
        }
    }
    if (end < 0) throw new Error("zip 파일이 아닙니다.");
    const count = view.getUint16(end + 10, true);
    let offset = view.getUint32(end + 16, true);
    if (offset === 0xffffffff) throw new Error("ZIP64 는 지원하지 않습니다.");
    const decoder = new TextDecoder("utf-8");
    const entries: ZipEntry[] = [];
    for (let index = 0; index < count; index += 1) {
        if (view.getUint32(offset, true) !== 0x02014b50) {
            throw new Error("zip 목록이 손상되었습니다.");
        }
        const flags = view.getUint16(offset + 8, true);
        if (flags & 0x1)
            throw new Error("암호가 걸린 zip 은 읽을 수 없습니다.");
        const nameLength = view.getUint16(offset + 28, true);
        const extraLength = view.getUint16(offset + 30, true);
        const commentLength = view.getUint16(offset + 32, true);
        entries.push({
            // Windows에서 만든 zip은 경로 구분이 \ 일 수 있습니다.
            name: decoder
                .decode(bytes.subarray(offset + 46, offset + 46 + nameLength))
                .replaceAll("\\", "/"),
            method: view.getUint16(offset + 10, true),
            compressedSize: view.getUint32(offset + 20, true),
            localOffset: view.getUint32(offset + 42, true),
        });
        offset += 46 + nameLength + extraLength + commentLength;
    }
    return entries;
}

async function readZipEntry(bytes: Uint8Array, entry: ZipEntry) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const local = entry.localOffset;
    if (view.getUint32(local, true) !== 0x04034b50) {
        throw new Error(`zip 항목이 손상되었습니다: ${entry.name}`);
    }
    const start =
        local +
        30 +
        view.getUint16(local + 26, true) +
        view.getUint16(local + 28, true);
    const raw = bytes.subarray(start, start + entry.compressedSize);
    if (entry.method === 0) return raw.slice();
    if (entry.method !== 8) {
        throw new Error(`지원하지 않는 압축 방식입니다: ${entry.name}`);
    }
    const stream = new Blob([raw.slice()])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** 붙어 있는 true 줄(두꺼운 선)은 가운데 줄 하나로 줄입니다. */
export function barRowsFromMask(mask: number[]) {
    const rows: number[] = [];
    let runStart = -1;
    for (let index = 0; index <= mask.length; index += 1) {
        const on = index < mask.length && mask[index] !== 0;
        if (on && runStart < 0) runStart = index;
        if (!on && runStart >= 0) {
            rows.push((runStart + index - 1) / 2);
            runStart = -1;
        }
    }
    return rows;
}

const RESULT_FILES = {
    bar: "chart_bar.npy",
    simple: "chart_simple.npy",
    tenuto: "chart_tenuto.npy",
    trill: "chart_trill.npy",
    glissando: "chart_glissando.npy",
} as const;

/** 데스크탑 결과 zip(폴더 구조와 무관하게 파일 이름으로 찾습니다)에서 추출 결과를 읽습니다. */
export async function readVid2bmapZip(
    input: ArrayBuffer | Uint8Array
): Promise<Vid2bmapResult> {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const entries = listZipEntries(bytes);
    const find = (fileName: string) =>
        entries.find(
            (entry) =>
                entry.name === fileName || entry.name.endsWith(`/${fileName}`)
        );
    const load = async (fileName: string, required: boolean) => {
        const entry = find(fileName);
        if (!entry) {
            if (required) {
                throw new Error(`zip 안에 ${fileName} 이 없습니다.`);
            }
            return null;
        }
        return parseNpy(await readZipEntry(bytes, entry));
    };

    const bar = await load(RESULT_FILES.bar, true);
    const simple = await load(RESULT_FILES.simple, true);
    const tenuto = await load(RESULT_FILES.tenuto, true);
    const trill = await load(RESULT_FILES.trill, false);
    const glissando = await load(RESULT_FILES.glissando, false);

    let beatFrames: Vid2bmapResult["beatFrames"] = null;
    const beatEntry = entries.find((entry) =>
        entry.name.endsWith("beat_frames.json")
    );
    if (beatEntry) {
        try {
            const data = JSON.parse(
                new TextDecoder("utf-8").decode(
                    await readZipEntry(bytes, beatEntry)
                )
            ) as { frames?: unknown; row?: unknown; gridRows?: unknown };
            if (
                Array.isArray(data.frames) &&
                data.frames.every((value) => typeof value === "number") &&
                typeof data.row === "number" &&
                typeof data.gridRows === "number"
            ) {
                beatFrames = {
                    frames: data.frames as number[],
                    row: data.row,
                    gridRows: data.gridRows,
                };
            }
        } catch {
            // 없거나 깨졌으면 템포 제안 없이 넘어갑니다(예전처럼 경고만 냅니다)
        }
    }

    let fps: number | null = null;
    let startSec: number | null = null;
    const metaEntry = entries.find((entry) => entry.name.endsWith("meta.json"));
    if (metaEntry) {
        try {
            const meta = JSON.parse(
                new TextDecoder("utf-8").decode(
                    await readZipEntry(bytes, metaEntry)
                )
            ) as { start?: [number, number] };
            if (Array.isArray(meta.start) && meta.start.length === 2) {
                startSec = Number(meta.start[0]);
                fps = Number(meta.start[1]) || null;
            }
        } catch {
            // 메타가 깨져 있어도 노트 변환에는 필요 없습니다(BPM 추정만 빠집니다)
        }
    }

    const repaired = repairVid2bmapBarRows(
        barRowsFromMask(bar!.values),
        beatFrames
    );
    return {
        fps,
        startSec,
        barRows: repaired.rows,
        barRepairs: repaired.repairs,
        simple: npyRows(simple!, [3, 4]),
        tenuto: npyRows(tenuto!, [4, 5]),
        trill: trill ? npyRows(trill, [4, 5]) : [],
        glissando: glissando ? npyRows(glissando, [3, 4]) : [],
        beatFrames,
    };
}
