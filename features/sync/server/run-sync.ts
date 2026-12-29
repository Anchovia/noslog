import "server-only";

import { evaluateUserAchievements } from "@/features/achievements/server/achievement-service";
import { updateDummy } from "@/features/bingos/server/seed-default-bingos";
import { processBemaniCatalogUpdates } from "@/features/music/server/catalog-sync";
import { recordProfileRatings } from "@/features/profile/server/profile-rating-history-service";
import { refreshUserPlayerRatings } from "@/features/rankings/server/player-rating-service";
import type {
    SyncMusicInput,
    SyncPlayerProfile,
    SyncRecentHistoryItem,
} from "@/features/sync/schemas/sync-request-schema";
import {
    type ChartIdMap,
    loadChartIds,
} from "@/features/sync/server/chart-ids";
import {
    type ChartLimitMap,
    selectKeptChartIds,
} from "@/features/sync/server/chart-limits";
import {
    completeSyncAttempt,
    type SyncAttemptResult,
} from "@/features/sync/server/sync-attempt-data";
import {
    dropOutOfRangeSheets,
    filterKnownMusic,
    formatOutOfRange,
    formatSkippedCharts,
    joinNotices,
} from "@/features/sync/server/sync-filters";
import {
    keepTodayGrade,
    updateGrade,
} from "@/features/sync/server/update-grade";
import { updatePlayData } from "@/features/sync/server/update-play-data";
import { updatePlayerProfile } from "@/features/sync/server/update-player-profile";
import { updateRecentBestRecords } from "@/features/sync/server/update-recent-best-records";
import { updateRecentPlay } from "@/features/sync/server/update-recent-play";

type SyncRunInput = {
    userId: number;
    syncAttempt: Extract<SyncAttemptResult, { allowed: true }>;
    player: SyncPlayerProfile;
    history: SyncRecentHistoryItem[];
    historyInRange: SyncRecentHistoryItem[];
    music: SyncMusicInput[] | null;
    chartLimits: ChartLimitMap;
    adminSync: boolean;
};

export async function runSync({
    userId,
    syncAttempt,
    player,
    history,
    historyInRange,
    music,
    chartLimits,
    adminSync,
}: SyncRunInput) {
    let outOfRange = history.length - historyInRange.length;
    const syncId = syncAttempt.syncId;
    // 바뀐 기록이 없고 직전 동기화가 끝까지 됐으면 Grd와 랭킹 레이팅을 다시 세지 않습니다.
    // 직전 시도가 실패로 끝났으면 기록만 커밋되고 파생 계산 전에 멈췄을 수 있어서 예전처럼 다시 셉니다.
    // 랭킹 레이팅은 서열표를 저장할 때 전원 다시 세므로(rebuildStalePlayerRatings) 기록이 그대로면 값도 그대로입니다.
    // 프로필 레이팅 이력은 그래프 점이라 예전처럼 동기화마다 남기고, Grd 하루 한 줄은 지금 값으로 남깁니다.
    const refreshDerived = async (changed: number[]) => {
        if (changed.length === 0 && syncAttempt.previousCompleted) {
            await keepTodayGrade(userId);
            await recordProfileRatings(userId, syncId);
            return null;
        }
        const result = await updateGrade(userId);
        // 랭킹용 저장 레이팅은 이 사람만 다시 세고 그 값을 이력에도 씁니다.
        // 랭킹 저장이 실패해도 이력은 남깁니다.
        let ratings;
        try {
            ratings = await refreshUserPlayerRatings(userId);
        } catch (error) {
            await recordProfileRatings(userId, syncId);
            throw error;
        }
        await recordProfileRatings(userId, syncId, ratings);
        return result;
    };

    await updatePlayerProfile(userId, player);

    // 라우트가 값 검사용으로 읽은 채보를 저장에도 씁니다.
    let chartIds: ChartIdMap = new Map(
        [...chartLimits].map(([key, { id }]) => [key, id])
    );
    const { insertedPlays, skippedCharts: skippedRecentCharts } =
        await updateRecentPlay(userId, historyInRange, syncId, chartIds);
    let changedRecords = 0;
    let changedChartIds: number[] = [];
    let grades: Awaited<ReturnType<typeof updateGrade>> | null = null;
    let syncNotice = formatSkippedCharts(skippedRecentCharts);
    let catalogUpdates = { detected: 0, pending: 0, applied: 0 };
    if (music) {
        const { overLimit, ...catalogCounts } =
            await processBemaniCatalogUpdates(music, adminSync, userId);
        catalogUpdates = catalogCounts;
        if (overLimit > 0)
            console.warn("BEMANI catalog candidates over limit", {
                userId,
                syncId,
                candidates: overLimit,
            });
        // 곡 목록 반영으로 채보가 바뀌었을 수 있을 때만 다시 읽습니다.
        if (catalogUpdates.applied > 0) chartIds = await loadChartIds();
        const { knownMusic: registeredMusic, skippedCharts } = filterKnownMusic(
            music,
            chartIds
        );
        syncNotice = formatSkippedCharts([
            ...skippedRecentCharts,
            ...skippedCharts,
        ]);
        const { kept: knownMusic, rejectedChartIds } = dropOutOfRangeSheets(
            registeredMusic,
            chartLimits,
            chartIds
        );
        outOfRange += rejectedChartIds.length;

        if (knownMusic.length > 0) {
            ({ changedRecords, changedChartIds } = await updatePlayData(
                userId,
                knownMusic,
                syncId,
                chartIds,
                rejectedChartIds.length > 0
                    ? await selectKeptChartIds(userId, rejectedChartIds)
                    : []
            ));
            grades = await refreshDerived(changedChartIds);
            await updateDummy();
        }
    } else {
        ({ changedRecords, changedChartIds } = await updateRecentBestRecords(
            userId,
            syncId
        ));
        grades = await refreshDerived(changedChartIds);
    }

    // 업적 판정은 실패해도 동기화 결과는 그대로입니다. 새 단계는 동기화 결과 화면이 달성 시각으로 모아 보여 줍니다.
    const newAchievements = await evaluateUserAchievements(userId).catch(
        (error) => {
            console.error("Achievement evaluation failed", error);
            return [];
        }
    );

    if (outOfRange > 0)
        console.warn("BEMANI sync values out of chart range", {
            userId,
            syncId,
            rows: outOfRange,
        });
    await completeSyncAttempt(syncId, {
        insertedPlays,
        changedRecords,
        notice: joinNotices(syncNotice, formatOutOfRange(outOfRange)),
    });

    return {
        insertedPlays,
        changedRecords,
        changedChartIds,
        grades,
        catalogUpdates,
        newAchievements,
    };
}
