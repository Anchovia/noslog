import "server-only";

import type { Prisma } from "@prisma/client";

import { requireAdmin } from "@/lib/admin";
import db from "@/lib/db";

/** 관리자 서열표 목록입니다. 구간과 채보 수를 담습니다(화면에서 옮겼습니다) */
export async function listAdminTierLists() {
    await requireAdmin();
    return db.tierList.findMany({
        include: {
            _count: { select: { bands: true, entries: true } },
        },
        orderBy: [{ mode: "asc" }, { goal: "asc" }, { updatedAt: "desc" }],
    });
}

/** 편집할 서열표입니다. 구간과 구간별 채보 수를 담습니다. */
export async function getAdminTierList(tierListId: number) {
    await requireAdmin();
    return db.tierList.findUnique({
        where: { id: tierListId },
        include: {
            bands: {
                orderBy: { position: "asc" },
                include: { _count: { select: { entries: true } } },
            },
        },
    });
}

/** 서열표 편집 화면의 채보 한 쪽입니다(곡 이름, 난이도 순) */
export async function listAdminTierEntries(
    tierListId: number,
    chartWhere: Prisma.MusicChartWhereInput,
    page: number,
    pageSize: number
) {
    await requireAdmin();
    return db.tierEntry.findMany({
        where: { tierListId, chart: chartWhere },
        select: {
            id: true,
            tierBandId: true,
            chart: {
                select: {
                    difficulty: true,
                    level: true,
                    music: {
                        select: {
                            index: true,
                            title: true,
                            artist: true,
                            background: true,
                        },
                    },
                },
            },
        },
        orderBy: [
            { chart: { music: { title: "asc" } } },
            { chart: { difficulty: "asc" } },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
    });
}

/** 서열표 편집 화면 필터에 맞는 채보 수입니다. */
export async function countAdminTierEntries(
    tierListId: number,
    chartWhere: Prisma.MusicChartWhereInput
) {
    await requireAdmin();
    return db.tierEntry.count({
        where: { tierListId, chart: chartWhere },
    });
}

/** 보관 서열표(목표 없는 옛 표)입니다. 구간과 채보 전부를 담습니다. */
export async function getLegacyTierListWithEntries(tierListId: number) {
    await requireAdmin();
    return db.tierList.findUnique({
        where: { id: tierListId },
        include: {
            bands: {
                include: {
                    entries: {
                        include: {
                            chart: {
                                include: {
                                    music: {
                                        select: {
                                            index: true,
                                            title: true,
                                            artist: true,
                                            background: true,
                                        },
                                    },
                                },
                            },
                        },
                        orderBy: { position: "asc" },
                    },
                },
                orderBy: { position: "asc" },
            },
        },
    });
}
