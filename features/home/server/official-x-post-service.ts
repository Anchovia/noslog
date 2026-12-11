import "server-only";

import { unstable_cache } from "next/cache";

import type { OfficialXPostContent } from "@/features/home/official-x-post-content";
import { officialXPostSchema } from "@/features/home/schemas/official-x-post-schema";
import db from "@/lib/db";
import { logServerError } from "@/lib/observability/server";

export const OFFICIAL_X_CACHE_TAG = "official-x-feed";
export const OFFICIAL_X_FEED_ID = "NOSTALGIA_573";
export type OfficialXPost =
    | { status: "ready"; post: OfficialXPostContent }
    | { status: "empty" }
    | { status: "error" };

// 홈은 저장된 데이터만 읽습니다. 캐시 무효화가 X나 Gemini를 부르는 일은 없습니다.
const readStoredPost = unstable_cache(
    async (): Promise<OfficialXPost> => {
        const feed = await db.officialXFeed.findUnique({
            where: { id: OFFICIAL_X_FEED_ID },
            select: { content: true, lastSuccessAt: true },
        });
        if (!feed || (!feed.content && !feed.lastSuccessAt)) {
            // 초기화되지 않은 피드나 빠진 마이그레이션을 빈 계정으로 캐시하지 않습니다.
            throw new Error("Official X feed has not been initialized");
        }
        return feed.content
            ? { status: "ready", post: officialXPostSchema.parse(feed.content) }
            : { status: "empty" };
    },
    ["official-x-stored-feed-v1"],
    {
        tags: [OFFICIAL_X_CACHE_TAG],
        revalidate: false,
    }
);

export async function getOfficialXLatestPost(): Promise<OfficialXPost> {
    try {
        return await readStoredPost();
    } catch (error) {
        logServerError(error, {
            event: "official-x.read.failed",
            routePath: "/",
            routeType: "page",
        });
        return { status: "error" };
    }
}
