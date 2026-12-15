import "server-only";

import db from "@/lib/db";

/** 사이트맵에 싣는 공개 악곡, 검정, 오락실, 진행 중 빙고입니다(서열표 상세 주소는 목록으로 넘기는 이동이라 싣지 않습니다). */
export async function getSitemapSources(now: Date) {
    const [musics, exams, arcades, bingos] = await Promise.all([
        db.music.findMany({
            select: {
                index: true,
                updatedAt: true,
                charts: {
                    select: { difficulty: true, updatedAt: true },
                },
            },
        }),
        db.exam.findMany({
            where: { status: "published" },
            select: { slug: true, updatedAt: true },
        }),
        db.arcade.findMany({
            where: { isActive: true },
            select: {
                id: true,
                updatedAt: true,
                publicDetails: { select: { slug: true } },
            },
        }),
        db.bingo.findMany({
            where: {
                status: "published",
                AND: [
                    {
                        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
                    },
                    { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
                ],
            },
            select: { id: true, updatedAt: true },
        }),
    ]);
    return {
        musics,
        exams,
        // 공개 주소가 없는 오락실은 번호가 주소입니다(toPublicArcade와 같은 규칙입니다).
        arcades: arcades.map((arcade) => ({
            slug: arcade.publicDetails?.slug ?? String(arcade.id),
            updatedAt: arcade.updatedAt,
        })),
        bingos,
    };
}
