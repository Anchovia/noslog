import "server-only";

import type { ChartPlayHistory, PlayData } from "@prisma/client";

import {
    type BasicGradeChart,
    calculateBasicGrade,
} from "@/lib/music/basic-grade";

export type RecordValues = Omit<
    PlayData,
    "id" | "userId" | "chartId" | "createdAt" | "updatedAt" | "gradeRecital"
> & { gradeRecital: number | null };
export type RecentRecordPlay = Pick<
    ChartPlayHistory,
    | "score"
    | "rank"
    | "level"
    | "gradeBasic"
    | "maxCombo"
    | "playedAt"
    | "judgeSjust"
    | "judgeJust"
    | "judgeGood"
    | "judgeMiss"
    | "judgeNear"
> & { isOnehand?: boolean | null };

// BEMANI 시각은 분 단위이고 한국과 일본 달력을 씁니다.
export function recentPlayTimestamp(value: string): number | null {
    const match =
        /^(\d{4})[-/.](\d{2})[-/.](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
            value
        );
    if (!match) return null;
    const [, year, month, day, hour, minute, second = "00"] = match;
    const iso = `${year}-${month}-${day}T${hour}:${minute}:${second}+09:00`;
    const timestamp = Date.parse(iso);
    if (!Number.isFinite(timestamp)) return null;
    // Date.parse는 없는 달력 날짜를 보정하므로 그런 값은 세지 않습니다.
    if (
        new Date(timestamp + 9 * 3600000).toISOString().slice(0, 19) !==
        `${year}-${month}-${day}T${hour}:${minute}:${second}`
    )
        return null;
    return timestamp;
}

// 기록 시각을 timestamptz로 바꿉니다. 모르면 null이고, `1970-01-01 09:00`(= 0)은 시각이 없다는 자리표시입니다.
export function recordBestAt(besttime: string): Date | null {
    const timestamp = recentPlayTimestamp(besttime);
    return timestamp === null || timestamp <= 0 ? null : new Date(timestamp);
}

export function isAfterFullRecord(playedAt: Date, fullAt: Date | null) {
    return fullAt === null || playedAt.getTime() > fullAt.getTime();
}

export function mergeRecentRecord(
    previous: RecordValues | null,
    play: RecentRecordPlay,
    chart: { level: number } & BasicGradeChart
): RecordValues {
    const pianist = play.score === 1_000_000 || play.rank === "P";
    const comboKept =
        pianist ||
        (chart.noteCount !== null &&
            chart.noteCount > 0 &&
            play.maxCombo >= chart.noteCount);
    // 공식 램프와 같게 NEAR가 섞이면 1(노란 F, FC로 세지 않습니다)이고 없으면 2(무지개 F)입니다.
    const nearFullCombo = comboKept && !pianist && (play.judgeNear ?? 0) > 0;
    const fullCombo = comboKept && !nearFullCombo;
    const improved = previous === null || play.score > previous.score;
    return {
        level: previous?.level ?? play.level ?? chart.level,
        score: Math.max(previous?.score ?? 0, play.score),
        rank: improved ? play.rank : previous!.rank,
        fcType: Math.max(
            previous?.fcType ?? 0,
            pianist ? 3 : fullCombo ? 2 : nearFullCombo ? 1 : 0
        ),
        playCount: (previous?.playCount ?? 0) + 1,
        clearCount: previous?.clearCount ?? null,
        clearFlag: previous?.clearFlag ?? null,
        fullcomboCount: (previous?.fullcomboCount ?? 0) + Number(fullCombo),
        pianisticCount: (previous?.pianisticCount ?? 0) + Number(pianist),
        maxCombo: Math.max(previous?.maxCombo ?? 0, play.maxCombo),
        gradeBasic: Math.max(
            previous?.gradeBasic ?? 0,
            play.gradeBasic > 0
                ? play.gradeBasic
                : (calculateBasicGrade(play, chart) ?? 0)
        ),
        gradeRecital: previous?.gradeRecital ?? null,
        judgeSjust: improved ? play.judgeSjust : previous!.judgeSjust,
        judgeJust: improved ? play.judgeJust : previous!.judgeJust,
        judgeGood: improved ? play.judgeGood : previous!.judgeGood,
        judgeMiss: improved ? play.judgeMiss : previous!.judgeMiss,
        judgeNear: improved ? play.judgeNear : previous!.judgeNear,
        noteRateStandard: previous?.noteRateStandard ?? null,
        noteRateTenuto: previous?.noteRateTenuto ?? null,
        noteRateGlissando: previous?.noteRateGlissando ?? null,
        noteRateTrill: previous?.noteRateTrill ?? null,
        // 기록 시각은 timestamptz 하나로 씁니다(문자열 besttime은 쓰지 않습니다)
        bestAt: improved ? play.playedAt : previous!.bestAt,
    };
}

export interface PendingRecordPlay extends RecentRecordPlay {
    id: number;
    chartId: number;
    recordApplied: boolean;
    chart: { level: number } & BasicGradeChart;
}

/** 순수 투영 계획입니다. 호출하는 쪽이 값과 영수증을 함께 저장해야 합니다. */
export function planRecentRecordMerge(
    previous: ReadonlyMap<number, RecordValues>,
    history: readonly PendingRecordPlay[],
    fullAt: Date | null
) {
    const pending = [
        ...new Map(
            history
                .filter((play) => !play.recordApplied)
                .map((play) => [play.id, play])
        ).values(),
    ];
    pending.sort(
        (a, b) => a.playedAt.getTime() - b.playedAt.getTime() || a.id - b.id
    );
    const changes = new Map<number, RecordValues>();
    for (const play of pending) {
        if (!isAfterFullRecord(play.playedAt, fullAt)) continue;
        const record =
            changes.get(play.chartId) ?? previous.get(play.chartId) ?? null;
        changes.set(play.chartId, mergeRecentRecord(record, play, play.chart));
    }
    // 이미 센 Grd 0 시도는 횟수와 점수 갱신을 다시 돌리지 않고 바로잡습니다.
    // 전체 가져오기 기준값은 Pass 갱신 뒤에도 그대로 정본입니다.
    for (const play of history) {
        if (
            !play.recordApplied ||
            play.gradeBasic !== 0 ||
            !isAfterFullRecord(play.playedAt, fullAt)
        )
            continue;
        const record = changes.get(play.chartId) ?? previous.get(play.chartId);
        if (!record) continue;
        const grade = calculateBasicGrade(play, play.chart);
        if (grade !== null && grade > record.gradeBasic) {
            changes.set(play.chartId, { ...record, gradeBasic: grade });
        }
    }
    return { changes, appliedIds: pending.map((play) => play.id) };
}
