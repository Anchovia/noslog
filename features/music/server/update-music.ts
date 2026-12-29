import "server-only";

import type { Prisma } from "@prisma/client";

import type { BemaniMusicCatalogInput } from "@/features/sync/schemas/sync-request-schema";
import {
    addChartsToCurrentTierLists,
    refreshTierListsAfterAutoEntry,
} from "@/features/tiers/server/tier-auto-entry";
import db from "@/lib/db";
import { musicJacketFallbackUrls } from "@/lib/music/jacket-fallback-urls";
import { getLocalJacketUrl, isManualJacketUrl } from "@/lib/music/jackets";

function bemaniMetadata(data: BemaniMusicCatalogInput) {
    return {
        // 공식 응답(snake)과 Prisma 이름을 맞춥니다.
        title: data.title,
        titleKana: data.title_kana,
        artist: data.artist,
        category: data.category,
        categoryShort: data.category_short,
        description: data.description,
        license: data.license,
        unlockType: data.unlock_type,
    };
}

export async function updateMusic(music: BemaniMusicCatalogInput[]) {
    const startTime = Date.now();

    const existingMusic = await db.music.findMany({
        where: {
            index: {
                in: music.map((data) => data["@index"]),
            },
        },
        select: {
            index: true,
            title: true,
            titleKana: true,
            artist: true,
            category: true,
            categoryShort: true,
            description: true,
            license: true,
            unlockType: true,
            background: true,
        },
    });
    const existingByIndex = new Map(
        existingMusic.map((item) => [item.index, item])
    );
    const newMusicData: Prisma.MusicCreateManyInput[] = [];
    const musicUpdatePromises: Promise<unknown>[] = [];

    for (const data of music) {
        const index = data["@index"];
        const existing = existingByIndex.get(index);
        const metadata = {
            ...bemaniMetadata(data),
            // 관리자가 직접 올린 자켓은 동기화가 로컬 주소로 덮어쓰지 않습니다.
            background:
                existing && isManualJacketUrl(existing.background)
                    ? existing.background
                    : getLocalJacketUrl(index) ||
                      existing?.background ||
                      musicJacketFallbackUrls[index] ||
                      null,
        };

        if (!existing) {
            newMusicData.push({ index, ...metadata });
            continue;
        }

        const changed = Object.entries(metadata).some(
            ([key, value]) => existing[key as keyof typeof existing] !== value
        );
        if (changed) {
            musicUpdatePromises.push(
                db.music.update({
                    where: { index },
                    data: metadata,
                })
            );
        }
    }

    await Promise.all([
        newMusicData.length > 0
            ? db.music.createMany({ data: newMusicData })
            : Promise.resolve(null),
        ...musicUpdatePromises,
    ]);

    // 악곡의 난이도별 채보를 정규화 테이블과 동기화합니다.
    const chartInputs = music.flatMap((data) =>
        data.sheet.map((sheet) => ({ data, sheet }))
    );
    // 이번에 만든 채보는 생성 시각이 이 값과 같습니다. 질의를 늘리지 않고 새 채보를 가립니다.
    const createdAt = new Date();
    const upsertChart = (
        transaction: Prisma.TransactionClient,
        { data, sheet }: (typeof chartInputs)[number]
    ) =>
        transaction.musicChart.upsert({
            where: {
                musicIdx_difficulty: {
                    musicIdx: data["@index"],
                    difficulty: sheet.difficulty,
                },
            },
            create: {
                musicIdx: data["@index"],
                difficulty: sheet.difficulty,
                level: sheet.level,
                // Real 상수는 마름모 레벨로 알 수 없어 비워 두고 나중에 채웁니다.
                levelConstant: sheet.difficulty === "Real" ? null : sheet.level,
                createdAt,
            },
            update: {
                level: sheet.level,
            },
        });

    // 새 채보와 서열표 배치가 한쪽만 남지 않게 한 트랜잭션에 둡니다.
    const tierListIds = await db.$transaction(
        async (transaction) => {
            const charts = [];
            for (const input of chartInputs)
                charts.push(await upsertChart(transaction, input));
            return addChartsToCurrentTierLists(
                transaction,
                charts.filter(
                    (chart) => chart.createdAt.getTime() === createdAt.getTime()
                )
            );
        },
        // 곡 목록 전체를 반영하면 upsert가 천 건을 넘어 기본 5초로는 모자랍니다.
        { timeout: 60_000 }
    );
    refreshTierListsAfterAutoEntry(tierListIds);
    console.info(`(5)악곡 채보 데이터 동기화 완료 (${chartInputs.length}개)`);

    const duration = Date.now() - startTime;

    console.info(`===[악곡 및 채보 데이터 동기화 성공(${duration}ms)]===`);
}
