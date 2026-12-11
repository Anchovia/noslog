import "server-only";

import { getProfileRatingStanding } from "@/features/rankings/server/global-ranking-data";
import db from "@/lib/db";

/** 개요는 기록이 하나라도 있는지만 봅니다(화면이 쓰지 않던 레이팅, 판정 합계, 동기화 상태 계산은 뺐습니다). */
export async function getProfileOverviewContext(userId: number) {
    const record = await db.playData.findFirst({
        where: { userId: userId, playCount: { gt: 0 } },
        select: { id: true },
    });
    return { hasRecords: record !== null };
}
/** 동기화된 기록이 없는 프로필인지 봅니다. 기록, 업적, 활동 탭 맨 위 빈 상태 상자의 조건입니다(개요, 통계와 같은 기준입니다). */
export async function isProfileSyncEmpty(user: {
    id: number;
    grade_basic: number | null;
    grade_recital: number | null;
}) {
    if (user.grade_basic || user.grade_recital) return false;
    return !(await getProfileOverviewContext(user.id)).hasRecords;
}
export type ProfileOverviewContext = Awaited<
    ReturnType<typeof getProfileOverviewContext>
>;

/** 프로필 머리에 필요한 값을 한 번에 모읍니다. 모드별 레이팅, 레이팅 순위(랭킹 캐시), 본인에게만 보이는 마지막 동기화 상태입니다. */
export async function getProfileHeaderContext(
    userId: number,
    isOwner: boolean,
    country: string | null = null
) {
    // 레이팅 값은 순위 상자가 랭킹 캐시에서 함께 받습니다. 따로 계산하지 않습니다.
    const [basicStanding, recitalStanding, sync] = await Promise.all([
        // 수치 상자의 레이팅 순위는 랭킹 페이지 캐시에서 가져옵니다.
        getProfileRatingStanding(userId, "basic", country),
        getProfileRatingStanding(userId, "recital", country),
        isOwner
            ? db.dataSync.findFirst({
                  where: { userId: userId },
                  orderBy: [{ startedAt: "desc" }, { id: "desc" }],
                  select: {
                      status: true,
                      startedAt: true,
                      completedAt: true,
                      errorMessage: true,
                  },
              })
            : null,
    ]);
    return {
        ratingStandings: { basic: basicStanding, recital: recitalStanding },
        sync: sync
            ? {
                  status:
                      sync.status === "completed" && sync.errorMessage
                          ? "partial"
                          : sync.status,
                  startedAt: sync.startedAt.toISOString(),
                  completedAt: sync.completedAt?.toISOString() ?? null,
              }
            : null,
    };
}
export type ProfileHeaderContext = Awaited<
    ReturnType<typeof getProfileHeaderContext>
>;
