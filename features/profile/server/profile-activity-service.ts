import "server-only";

import { profileActivitySchema } from "@/features/profile/schemas/profile-stats-schema";
import db from "@/lib/db";
import { formatProfilePlayTime } from "@/lib/profile/profile-play-time";

const DAY = 86_400_000;
const KST = 9 * 60 * 60 * 1000;
/** 달력은 53주(1년)이고 첫 열은 일요일부터 시작합니다. */
const PROFILE_ACTIVITY_WEEKS = 53;

/** 플레이 시각(가져온 문자열, 한국 시각)과 한국 날짜 `YYYY-MM-DD`를 다룹니다. */
export function playDay(source: string) {
    const time = formatProfilePlayTime(source, "ko")?.dateTime;
    return time
        ? new Date(Date.parse(time) + KST).toISOString().slice(0, 10)
        : null;
}

/** 지금 이어지는 연속 플레이 일수를 구합니다. 오늘부터 거꾸로 세고 오늘 아직 안 쳤으면 어제부터 셉니다(오늘은 아직 끊긴 게 아닙니다). */
export function currentStreak(days: readonly { count: number }[]) {
    let index = days.length - 1;
    if (index >= 0 && days[index].count === 0) index -= 1;
    let streak = 0;
    for (; index >= 0 && days[index].count > 0; index -= 1) streak += 1;
    return streak;
}

/**
 * 활동 탭에 쓸 최근 1년(53주) 날짜별 플레이 수와 요약(최근 1년, 이번 달, 지금 연속, 가장 긴 연속)을 구합니다.
 * 플레이 기록은 북마클릿 연동 뒤부터라 그 전 날짜는 0입니다. 날짜는 게임과 같은 한국 날짜입니다.
 */
export async function getProfileActivity(userId: number, now = new Date()) {
    const today = new Date(now.getTime() + KST);
    today.setUTCHours(0, 0, 0, 0);
    const start = new Date(
        today.getTime() -
            (today.getUTCDay() + (PROFILE_ACTIVITY_WEEKS - 1) * 7) * DAY
    );
    const day = (value: Date) => value.toISOString().slice(0, 10);
    const first = day(start);
    const last = day(today);
    // 플레이한 서울 날짜로 DB에서 묶어 셉니다(문자열 시각 대신 played_at을 씁니다).
    // 그 주 첫날 0시(KST)부터만 읽습니다.
    const rows = await db.$queryRaw<{ date: string; count: number }[]>`
        SELECT to_char(played_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS date,
            count(*)::int AS count
        FROM chart_play_histories
        WHERE user_id = ${userId}
            AND played_at >= ${new Date(start.getTime() - KST)}
        GROUP BY 1
    `;
    // 오늘 뒤 날짜는 아래에서 첫날부터 오늘까지만 읽어 빠집니다.
    const counts = new Map(rows.map((row) => [row.date, row.count]));
    const days: { date: string; count: number }[] = [];
    let streak = 0;
    let longestStreak = 0;
    for (let time = start.getTime(); time <= today.getTime(); time += DAY) {
        const date = day(new Date(time));
        const count = counts.get(date) ?? 0;
        days.push({ date, count });
        streak = count ? streak + 1 : 0;
        longestStreak = Math.max(longestStreak, streak);
    }
    const month = last.slice(0, 7);
    return profileActivitySchema.parse({
        start: first,
        end: last,
        days,
        summary: {
            year: days.reduce((sum, item) => sum + item.count, 0),
            month: days
                .filter((item) => item.date.startsWith(month))
                .reduce((sum, item) => sum + item.count, 0),
            currentStreak: currentStreak(days),
            longestStreak,
        },
    });
}
