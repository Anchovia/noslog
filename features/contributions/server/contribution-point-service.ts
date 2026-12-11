import "server-only";

import type { Prisma } from "@prisma/client";
import { updateTag } from "next/cache";

import {
    CABINET_CHECK_MAX_POINTS,
    CONTRIBUTION_KINDS,
    type ContributionKind,
    type ContributionTotals,
    type NameLabel,
    nameLabelFor,
} from "@/features/contributions/contribution-level";
import { getUserProfileTag } from "@/lib/cache-tags";
import db from "@/lib/db";
import { logServerError } from "@/lib/observability/server";

export interface ContributionAward {
    userId: number;
    kind: ContributionKind;
    sourceKey: string;
    points?: number;
}

/** 적립 한 줄입니다. 트랜잭션에 넣을 때 쓰고(대화형 트랜잭션이면 그 tx를 넘깁니다) 같은 기여는 한 번만 적립합니다(유일 키). */
export function contributionAwardQuery(
    awards: ContributionAward[],
    client: Pick<Prisma.TransactionClient, "contributionPoint"> = db
) {
    return client.contributionPoint.createMany({
        data: awards.map((award) => ({
            userId: award.userId,
            kind: award.kind,
            sourceKey: award.sourceKey,
            points: award.points ?? 1,
        })),
        skipDuplicates: true,
    });
}

/**
 * 적립 뒤 그 사람 프로필 캐시를 갱신해서 라벨이 바로 바뀌게 합니다.
 * 랭킹 캐시에는 기여 정보가 없고 라벨은 캐시 밖에서 읽으므로(global-ranking-data) 랭킹은 비우지 않습니다.
 */
export function refreshContributionViews(userIds: number[]) {
    for (const userId of new Set(userIds)) updateTag(getUserProfileTag(userId));
}

/**
 * 원래 동작과 떼어 적립합니다. 적립이 실패해도 제보 처리와 기체 확인은 그대로 성공시킵니다(로그만 남깁니다)
 */
export async function awardContribution(award: ContributionAward) {
    try {
        const result = await contributionAwardQuery([award]);
        if (result.count) refreshContributionViews([award.userId]);
    } catch (error) {
        logServerError(error, {
            event: "contribution.points.award.failed",
            routePath: "/",
            routeType: "action",
        });
    }
}

export type { ContributionTotals };

function emptyTotals(): ContributionTotals {
    return {
        points: 0,
        chart_field: 0,
        chart: 0,
        chart_comment: 0,
        arcade_report: 0,
        cabinet_check: 0,
    };
}

/** 여러 사람의 점수와 종류별 수를 한 번에 가져옵니다. 랭킹이나 의견 목록처럼 이름이 여럿 나오는 곳에 씁니다. */
async function getContributionTotals(
    userIds: readonly number[]
): Promise<Map<number, ContributionTotals>> {
    const ids = [...new Set(userIds)].filter(
        (id) => Number.isSafeInteger(id) && id > 0
    );
    const totals = new Map<number, ContributionTotals>();
    if (!ids.length) return totals;
    const rows = await db.contributionPoint.groupBy({
        by: ["userId", "kind"],
        where: { userId: { in: ids } },
        _sum: { points: true },
        _count: { _all: true },
    });
    for (const row of rows) {
        const current = totals.get(row.userId) ?? emptyTotals();
        const points = row._sum.points ?? 0;
        current.points +=
            row.kind === "cabinet_check"
                ? Math.min(points, CABINET_CHECK_MAX_POINTS)
                : points;
        if (CONTRIBUTION_KINDS.includes(row.kind as ContributionKind)) {
            current[row.kind as ContributionKind] += row._count._all;
        }
        totals.set(row.userId, current);
    }
    return totals;
}

export async function getContributionTotal(userId: number) {
    return (await getContributionTotals([userId])).get(userId) ?? emptyTotals();
}

/**
 * 이름 옆 라벨을 여러 사람 몫으로 한 번에 구합니다. minLevel 이상의 기여 Lv.N이 대상입니다.
 * 라벨이 없는 사람은 Map에 null로 넣습니다.
 */
export async function getNameLabels(
    userIds: readonly number[],
    minLevel?: number
): Promise<Map<number, NameLabel | null>> {
    const ids = [...new Set(userIds)].filter(
        (id) => Number.isSafeInteger(id) && id > 0
    );
    const labels = new Map<number, NameLabel | null>();
    if (!ids.length) return labels;
    const [users, totals] = await Promise.all([
        db.user.findMany({
            where: { id: { in: ids } },
            select: { id: true },
        }),
        getContributionTotals(ids),
    ]);
    for (const user of users) {
        labels.set(
            user.id,
            nameLabelFor(totals.get(user.id)?.points ?? 0, minLevel)
        );
    }
    return labels;
}
