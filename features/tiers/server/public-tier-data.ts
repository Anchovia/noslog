import "server-only";

import { unstable_cache } from "next/cache";

import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";
import { approvedMusicTranslationsSelect } from "@/lib/i18n/music-title";

// 구간의 정적 채보 데이터는 구간마다 한 벌만 공유 캐시합니다. 난이도와 레벨 거르기는 읽은 값에서 합니다.
// 거르기 조합마다 항목을 만들지 않습니다. 한 구간이 전 곡을 담아도 약 1MB 라 캐시 한도(2MB) 안입니다.
export const getCachedTierBand = unstable_cache(
    async (slug: string, bandId: number) =>
        db.tierBand.findFirst({
            where: {
                id: bandId,
                tierList: { slug, status: "published", goal: { not: null } },
            },
            select: {
                id: true,
                value: true,
                position: true,
                entries: {
                    orderBy: { position: "asc" },
                    select: {
                        id: true,
                        chartId: true,
                        position: true,
                        chart: {
                            select: {
                                difficulty: true,
                                level: true,
                                music: {
                                    select: {
                                        index: true,
                                        title: true,
                                        titleKana: true,
                                        artist: true,
                                        background: true,
                                        translations:
                                            approvedMusicTranslationsSelect,
                                    },
                                },
                            },
                        },
                    },
                },
            },
        }),
    ["public-tier-band", "goal-v5"],
    {
        revalidate: 3600,
        tags: [CACHE_TAGS.tierLists],
    }
);
