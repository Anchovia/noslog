import "server-only";

import db from "@/lib/db";

// 합격 기록은 랭킹과 프로필 명판에 이미 공개라 이름을 따로 거르지 않고 목록 길이만 제한합니다.
const PASSER_LIST_LIMIT = 100;

export type ExamPassers = {
    total: number;
    first: {
        userId: number;
        username: string | null;
        achievedAt: string;
    } | null;
    steps: { date: string; count: number }[];
    list: { userId: number; username: string | null; achievedAt: string }[];
};

const seoulDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
});

export async function getExamPassers(examId: number): Promise<ExamPassers> {
    // 서버 액션 인자는 타입과 다른 값으로도 옵니다. 객체가 오면 Prisma가 조건으로 읽어 모든 검정의 합격 기록을 돌려주므로 양의 정수만 받습니다.
    if (!Number.isSafeInteger(examId) || examId < 1) {
        return { total: 0, first: null, steps: [], list: [] };
    }
    const rows = await db.examAchievement.findMany({
        where: { examId, exam: { status: "published" } },
        orderBy: [{ achievedAt: "asc" }, { id: "asc" }],
        select: {
            achievedAt: true,
            user: { select: { id: true, username: true } },
        },
    });
    const people = rows.map((row) => ({
        userId: row.user.id,
        username: row.user.username,
        achievedAt: row.achievedAt.toISOString(),
    }));
    const byDate = new Map<string, number>();
    for (const person of people) {
        const date = seoulDate.format(new Date(person.achievedAt));
        byDate.set(date, (byDate.get(date) ?? 0) + 1);
    }
    let running = 0;
    const steps = [...byDate].map(([date, count]) => {
        running += count;
        return { date, count: running };
    });
    return {
        total: people.length,
        first: people[0] ?? null,
        steps,
        list: [...people].reverse().slice(0, PASSER_LIST_LIMIT),
    };
}
