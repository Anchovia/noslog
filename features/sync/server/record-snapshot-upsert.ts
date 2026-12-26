import "server-only";

import { Prisma } from "@prisma/client";

// 한 문장에 넣는 줄 수입니다. 줄마다 값 25개라 Postgres 인자 한도(65535) 안에 넉넉히 듭니다.
const SNAPSHOT_CHUNK = 500;

type SnapshotRow = Prisma.ChartRecordSnapshotCreateManyInput;

/** 바뀐 기록의 스냅샷을 (sync_id, chart_id) 기준으로 넣거나 고칩니다. id와 created_at은 그대로 남습니다. */
export async function upsertRecordSnapshots(
    tx: Prisma.TransactionClient,
    rows: SnapshotRow[]
) {
    const sorted = [...rows].sort((a, b) => a.chartId - b.chartId);
    for (let start = 0; start < sorted.length; start += SNAPSHOT_CHUNK) {
        const values = sorted.slice(start, start + SNAPSHOT_CHUNK).map(
            (row) => Prisma.sql`(
                ${row.syncId}::int, ${row.userId}::int, ${row.chartId}::int,
                ${row.level}::int, ${row.score}::int, ${row.rank}::text, ${row.fcType}::int,
                ${row.playCount}::int, ${row.clearCount ?? null}::int, ${row.clearFlag ?? null}::int,
                ${row.fullcomboCount}::int, ${row.pianisticCount}::int, ${row.maxCombo}::int,
                ${row.gradeBasic}::int, ${row.gradeRecital ?? null}::int,
                ${row.judgeSjust ?? null}::int, ${row.judgeJust ?? null}::int, ${row.judgeGood ?? null}::int,
                ${row.judgeMiss ?? null}::int, ${row.judgeNear ?? null}::int,
                ${row.noteRateStandard ?? null}::int, ${row.noteRateTenuto ?? null}::int,
                ${row.noteRateGlissando ?? null}::int, ${row.noteRateTrill ?? null}::int,
                ${row.bestAt ?? null}::timestamptz
            )`
        );
        await tx.$executeRaw`
            INSERT INTO chart_record_snapshots (
                "sync_id", "user_id", "chart_id",
                "level", "score", "rank", "fc_type",
                "play_count", "clear_count", "clear_flag",
                "fullcombo_count", "pianistic_count", "max_combo",
                "grade_basic", "grade_recital",
                "judge_sjust", "judge_just", "judge_good", "judge_miss", "judge_near",
                "note_rate_standard", "note_rate_tenuto", "note_rate_glissando", "note_rate_trill",
                "best_at"
            )
            VALUES ${Prisma.join(values)}
            ON CONFLICT ("sync_id", "chart_id") DO UPDATE SET
                "level" = EXCLUDED."level",
                "score" = EXCLUDED."score",
                "rank" = EXCLUDED."rank",
                "fc_type" = EXCLUDED."fc_type",
                "play_count" = EXCLUDED."play_count",
                "clear_count" = EXCLUDED."clear_count",
                "clear_flag" = EXCLUDED."clear_flag",
                "fullcombo_count" = EXCLUDED."fullcombo_count",
                "pianistic_count" = EXCLUDED."pianistic_count",
                "max_combo" = EXCLUDED."max_combo",
                "grade_basic" = EXCLUDED."grade_basic",
                "grade_recital" = EXCLUDED."grade_recital",
                "judge_sjust" = EXCLUDED."judge_sjust",
                "judge_just" = EXCLUDED."judge_just",
                "judge_good" = EXCLUDED."judge_good",
                "judge_miss" = EXCLUDED."judge_miss",
                "judge_near" = EXCLUDED."judge_near",
                "note_rate_standard" = EXCLUDED."note_rate_standard",
                "note_rate_tenuto" = EXCLUDED."note_rate_tenuto",
                "note_rate_glissando" = EXCLUDED."note_rate_glissando",
                "note_rate_trill" = EXCLUDED."note_rate_trill",
                "best_at" = EXCLUDED."best_at"`;
    }
}
