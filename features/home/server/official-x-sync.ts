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
// Longer than the route's hard duration; protects a run just before a slot boundary.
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
    // One atomic DB claim across processes/deployments, including duplicate deliveries.
    // Failures consume this slot too: no automatic paid retries until the next slot.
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
            // Fence a stale worker: it must not overwrite a newer run's content.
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
        // 처음 받는 것(기준 글이 없다)은 지난 글 5개일 수 있어 자동 게시하지 않는다.
        // 보낼 줄은 기준 글을 옮기기 전에 넣는다. 저장이 실패해 다시 받아도 같은 글은 한 번만 들어간다
        if (previous && newPosts.length > 0) {
            await db.$transaction(async (tx) => {
                for (const newPost of newPosts) {
                    await queueOfficialXSocial(tx, newPost);
                }
            });
            dispatchSocialAfterResponse();
        }
        // Persist the cursor/raw post BEFORE Gemini: translation failures never refetch this post.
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
        // A successful empty initial response is distinct from uninitialized/error.
        const result = await db.officialXFeed.updateMany({
            where: { id: OFFICIAL_X_FEED_ID, lastAttemptAt: now },
            data: { lastSuccessAt: new Date() },
        });
        if (result.count !== 1)
            throw new Error("Official X sync ownership lost");
    }
    // Also heals a prior cache-invalidation failure; unchanged content is never rewritten.
    revalidateTag(OFFICIAL_X_CACHE_TAG, { expire: 0 });
    return { status: changed ? "updated" : "unchanged" };
}
