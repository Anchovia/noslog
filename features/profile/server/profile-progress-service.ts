import "server-only";

import type { ProfileProgressQuery } from "@/features/profile/schemas/public-profile-schema";
import { profileProgressPayloadSchema } from "@/features/profile/schemas/public-profile-schema";
import {
    type ProfileVisibility,
    readProfileVisibility,
} from "@/features/profile/server/score-visibility";
import db from "@/lib/db";
import { statsGrade } from "@/lib/profile/player-stats";

export async function getPublicProfileProgress(
    userId: number,
    query: ProfileProgressQuery,
    /** 본인이 자기 프로필을 볼 때 숨긴 플레이 활동도 본인에게는 보입니다. */
    {
        owner = false,
        now = new Date(),
        visibility,
    }: { owner?: boolean; now?: Date; visibility?: ProfileVisibility } = {}
) {
    const user = visibility ?? (await readProfileVisibility(userId));
    if (!user) return null;
    // 플레이 활동이 비공개이면 날짜별 이력은 언제 플레이했는지를 드러내므로 남에게는 지금 값만 줍니다.
    const activityHidden = user.hidePlayActivity && !owner;
    const currentGrade = statsGrade(user.stats, query.mode);
    const since = new Date(now);
    if (query.range === "year")
        since.setUTCFullYear(since.getUTCFullYear() - 1);
    else if (query.range !== "all")
        since.setUTCDate(since.getUTCDate() - Number(query.range));
    const cutoff = query.range === "all" ? -Infinity : since.getTime();
    let points: { date: string; value: number }[];
    let current: number | null;
    if (query.metric === "rating") {
        const [rating, history] = await Promise.all([
            // 지금 값은 헤더와 랭킹과 같은 저장 레이팅입니다. 없으면(0 포함) 레이팅 없음으로 둡니다.
            db.playerRating.findUnique({
                where: { userId_mode: { userId: userId, mode: query.mode } },
                select: { rating: true },
            }),
            activityHidden
                ? []
                : db.userRatingHistory.findMany({
                      where: {
                          userId: userId,
                          mode: query.mode,
                          sync: { status: "completed" },
                          observedAt: {
                              ...(query.range === "all" ? {} : { gte: since }),
                              lte: now,
                          },
                      },
                      select: { observedAt: true, rating: true },
                      orderBy: [{ observedAt: "asc" }, { id: "asc" }],
                  }),
        ]);
        current = rating?.rating ?? null;
        points = history.map((row) => ({
            date: row.observedAt.toISOString(),
            value: row.rating,
        }));
    } else {
        const field = query.mode === "basic" ? "gradeBasic" : "gradeRecital";
        // 기간 앞 하루를 넉넉히 둔 날짜부터만 읽습니다. 정확한 경계는 아래에서 지금처럼 가립니다.
        // 날짜는 day(@db.Date, 서울 날짜)로 고릅니다.
        const lowerDay =
            query.range === "all"
                ? null
                : new Date(since.getTime() + 9 * 60 * 60 * 1000 - 86400000)
                      .toISOString()
                      .slice(0, 10);
        const history = activityHidden
            ? []
            : await db.userBestGrade.findMany({
                  where: {
                      userId: userId,
                      ...(lowerDay
                          ? { day: { gte: new Date(`${lowerDay}T00:00:00Z`) } }
                          : {}),
                  },
                  select: { day: true, gradeBasic: true, gradeRecital: true },
                  orderBy: [{ day: "asc" }, { id: "asc" }],
              });
        current = currentGrade && currentGrade > 0 ? currentGrade / 100 : null;
        points = history.flatMap((row) => {
            // 기존 이력은 한국 동기화 달력을 쓰고 읽는 사람의 시간대는 쓰지 않습니다.
            const date = new Date(
                `${row.day?.toISOString().slice(0, 10)}T00:00:00+09:00`
            );
            return Number.isFinite(date.getTime()) &&
                date.getTime() >= cutoff &&
                date <= now &&
                (row[field] ?? 0) > 0
                ? [{ date: date.toISOString(), value: row[field]! / 100 }]
                : [];
        });
    }
    // 실제로 관측한 값만 남깁니다. 지금 값은 따로 두는데,
    // 오늘의 티어 상수가 바뀌면 새 동기화 관측 없이도 레이팅이 달라질 수 있기 때문입니다.
    const daily = new Map<string, { date: string; value: number }>();
    for (const point of points) {
        const day = new Date(Date.parse(point.date) + 9 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10);
        daily.set(day, point);
    }
    const observations = [...daily.values()];
    const meaningful = observations.filter(
        (point, index) =>
            index === 0 ||
            index === observations.length - 1 ||
            point.value !== observations[index - 1].value ||
            point.value !== observations[index + 1].value
    );
    return profileProgressPayloadSchema.parse({
        query,
        status: current === null ? "unavailable" : "available",
        points: meaningful,
        current,
    });
}
