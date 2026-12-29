import "server-only";

import {
    ACHIEVEMENT_LAMPS,
    ACHIEVEMENT_SONG_SET_KEYS,
    type AchievementMetrics,
    type AchievementMetricValue,
    type AchievementSongSetMetric,
    isLampSongSet,
    songSetMetric,
} from "@/features/achievements/achievement-definitions";
import {
    ACHIEVEMENT_SONG_SETS,
    type AchievementSongSet,
} from "@/features/achievements/achievement-song-sets";

/** 채보 한 줄입니다. 그 사람의 기록이 없으면 셋 다 false입니다. */
export interface AchievementChartRow {
    musicIndex: string;
    difficulty: string;
    level: number;
    sRank: boolean;
    fullCombo: boolean;
    pianist: boolean;
}

function chartLamp(row: AchievementChartRow) {
    if (row.pianist) return ACHIEVEMENT_LAMPS.pianist;
    if (row.fullCombo) return ACHIEVEMENT_LAMPS.fullCombo;
    return row.sRank ? ACHIEVEMENT_LAMPS.s : 0;
}

/** 모든 채보와 그 사람의 램프로 곡 묶음, 한 곡 완주, 레벨 사다리 값을 냅니다. */
export function chartAchievementMetrics(
    rows: readonly AchievementChartRow[]
): Pick<
    AchievementMetrics,
    AchievementSongSetMetric | "allDifficultySongs" | "levelLadder"
> {
    const songs = new Map<string, AchievementChartRow[]>();
    for (const row of rows)
        songs.set(row.musicIndex, [...(songs.get(row.musicIndex) ?? []), row]);
    const songSets = Object.fromEntries(
        ACHIEVEMENT_SONG_SET_KEYS.map((key) => {
            const set: AchievementSongSet = ACHIEVEMENT_SONG_SETS[key];
            const charts = (musicIndex: string) =>
                (songs.get(musicIndex) ?? []).filter(
                    (row) =>
                        !set.difficulty || row.difficulty === set.difficulty
                );
            const passes = (row: AchievementChartRow) =>
                set.lamp === "fullCombo"
                    ? row.fullCombo || row.pianist
                    : row.sRank;
            const counts = (musicIndex: string) => {
                const list = charts(musicIndex);
                return set.everyChart
                    ? list.length > 0 && list.every(passes)
                    : list.some(passes);
            };
            const value = isLampSongSet(key)
                ? Math.max(0, ...charts(set.songs[0]).map(chartLamp))
                : set.songs.filter(counts).length;
            return [songSetMetric(key), { value }];
        })
    ) as Record<AchievementSongSetMetric, AchievementMetricValue>;
    const levels = new Set(
        rows
            .filter((row) => row.sRank && row.difficulty !== "Real")
            .map((row) => row.level)
    );
    let ladder = 0;
    while (levels.has(ladder + 1)) ladder += 1;
    return {
        ...songSets,
        allDifficultySongs: {
            value: [...songs.values()].filter((charts) =>
                charts.every((row) => row.sRank)
            ).length,
        },
        levelLadder: { value: ladder },
    };
}
