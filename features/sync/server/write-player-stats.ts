import "server-only";

import type { Prisma } from "@prisma/client";

type PlayerStatsValues = Omit<
    Prisma.PlayerStatsUncheckedCreateInput,
    "userId" | "updatedAt"
>;

/**
 * 동기화가 계산한 사람별 값을 player_stats에 씁니다.
 * 지금은 User의 같은 열에도 같은 트랜잭션에서 씁니다(양쪽 쓰기). 읽기를 옮긴 뒤 User 쪽 쓰기를 뺍니다.
 */
export function writePlayerStats(
    tx: Prisma.TransactionClient,
    userId: number,
    values: PlayerStatsValues
) {
    return tx.playerStats.upsert({
        where: { userId },
        create: { userId, ...values },
        update: values,
    });
}
