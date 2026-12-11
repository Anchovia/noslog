import "server-only";

import type { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";

import type { OfficialXPostContent } from "@/features/home/official-x-post-content";
import { officialXPostSchema } from "@/features/home/schemas/official-x-post-schema";
import {
    dispatchSocialAfterResponse,
    queueOfficialXSocial,
} from "@/features/social/server/social-publish";
import db from "@/lib/db";
import { serverEnv } from "@/lib/env/server";

import {
    OFFICIAL_X_CACHE_TAG,
    OFFICIAL_X_FEED_ID,
} from "./official-x-post-service";
import { translateOfficialXPost } from "./official-x-post-translation";
import {
    fetchOfficialXLatestPost,
    type OfficialXNewPost,
} from "./official-x-timeline";

const OFFICIAL_X_SYNC_INTERVAL_MS = 12 * 60 * 60 * 1000;
// 경로의 최대 실행 시간보다 길게 잡아 슬롯 경계 직전에 시작한 실행을 지킵니다.
const RUN_GUARD_MS = 3 * 60 * 1000;

type ClaimedFeed = { content: Prisma.JsonValue; lastSuccessAt: Date | null };
export type OfficialXSyncResult = {
    status: "skipped" | "unchanged" | "updated" | "translation-pending";
};

export async function syncOfficialXFeed(): Promise<OfficialXSyncResult> {
    if (!serverEnv.X_BEARER_TOKEN)
        throw new Error("X_BEARER_TOKEN is not configured");
    const now = new Date();
    const slot = new Date(
        Math.floor(now.getTime() / OFFICIAL_X_SYNC_INTERVAL_MS) *
            OFFICIAL_X_SYNC_INTERVAL_MS
    );
    const guard = new Date(now.getTime() - RUN_GUARD_MS);
    // 프로세스와 배포를 가로질러 DB에서 한 번만 선점하며 중복 전달도 포함합니다.
    // 실패도 이 슬롯을 쓴 것으로 세므로 다음 슬롯 전에는 유료 재시도를 자동으로 하지 않습니다.
    const [feed] = await db.$queryRaw<ClaimedFeed[]>`
        INSERT INTO official_x_feeds ("id", "last_attempt_at")
        VALUES (${OFFICIAL_X_FEED_ID}, ${now})
        ON CONFLICT ("id") DO UPDATE SET "last_attempt_at" = EXCLUDED."last_attempt_at"
        WHERE official_x_feeds."last_attempt_at" IS NULL
            OR (official_x_feeds."last_attempt_at" < ${slot}
                AND official_x_feeds."last_attempt_at" < ${guard})
        RETURNING "content", "last_success_at" AS "lastSuccessAt"
    `;
    if (!feed) return { status: "skipped" };
    const previous = feed.content
        ? officialXPostSchema.parse(feed.content)
        : null;
    let newPosts: OfficialXNewPost[] = [];
    const incoming = await fetchOfficialXLatestPost(previous?.id, (posts) => {
        newPosts = posts;
    });
    let post = incoming ?? previous;
    let changed = false;

    async function save(content: OfficialXPostContent) {
        const result = await db.officialXFeed.updateMany({
            // 낡은 워커를 막습니다. 더 새로운 실행의 내용을 덮어쓰면 안 됩니다.
            where: { id: OFFICIAL_X_FEED_ID, lastAttemptAt: now },
            data: { content, lastSuccessAt: new Date() },
        });
        if (result.count !== 1)
            throw new Error("Official X sync ownership lost");
        changed = true;
        revalidateTag(OFFICIAL_X_CACHE_TAG, { expire: 0 });
    }

    if (
        incoming &&
        (!previous ||
            incoming.id !== previous.id ||
            incoming.text !== previous.text ||
            JSON.stringify(incoming.links) !== JSON.stringify(previous.links))
    ) {
        // 처음 받는 것(기준 글이 없다)은 지난 글 5개일 수 있어 자동 게시하지 않습니다.
        // 보낼 줄은 기준 글을 옮기기 전에 넣습니다. 저장이 실패해 다시 받아도 같은 글은 한 번만 들어갑니다.
        if (previous && newPosts.length > 0) {
            await db.$transaction(async (tx) => {
                for (const newPost of newPosts) {
                    await queueOfficialXSocial(tx, newPost);
                }
            });
            dispatchSocialAfterResponse();
        }
        // Gemini 호출 전에 커서와 원문 글을 먼저 남기므로 번역이 실패해도 이 글을 다시 가져오지 않습니다.
        post = { ...incoming, translations: null };
        await save(post);
    } else if (previous) {
        post = previous;
    }

    if (post && !post.translations && serverEnv.GEMINI_API_KEY) {
        const translations = await translateOfficialXPost(
            post.text,
            post.links
        );
        if (!translations) return { status: "translation-pending" };
        await save({ ...post, translations });
    } else if (!post && !feed.lastSuccessAt) {
        // 처음 응답이 성공했지만 비어 있는 것은 초기화 전이나 오류와 다릅니다.
        const result = await db.officialXFeed.updateMany({
            where: { id: OFFICIAL_X_FEED_ID, lastAttemptAt: now },
            data: { lastSuccessAt: new Date() },
        });
        if (result.count !== 1)
            throw new Error("Official X sync ownership lost");
    }
    // 앞선 캐시 무효화 실패도 고치며, 바뀌지 않은 내용은 다시 쓰지 않습니다.
    revalidateTag(OFFICIAL_X_CACHE_TAG, { expire: 0 });
    return { status: changed ? "updated" : "unchanged" };
}
