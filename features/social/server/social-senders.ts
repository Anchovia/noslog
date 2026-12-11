import "server-only";

import {
    deleteDiscordMessage,
    editDiscordMessage,
    isDiscordConfigured,
    sendDiscordMessage,
} from "@/features/social/server/discord-webhook";
import type { SocialDeliveryResult } from "@/features/social/server/social-delivery";
import {
    buildDiscordMessage,
    buildXPost,
} from "@/features/social/server/social-message-format";
import type { ClaimedSocialMessage } from "@/features/social/server/social-outbox";
import {
    createXPost,
    deleteXPost,
    repostOnX,
} from "@/features/social/server/x-client";
import { isXConfigured } from "@/features/social/server/x-token-store";
import type { SocialContent } from "@/features/social/types/social-content";
import { SITE_URL } from "@/lib/metadata/site";

const NOT_CONFIGURED: SocialDeliveryResult = {
    kind: "dead",
    status: null,
    error: "not_configured",
};
const NO_CONTENT: SocialDeliveryResult = {
    kind: "dead",
    status: null,
    error: "invalid_payload",
};

async function sendToDiscord(
    message: ClaimedSocialMessage,
    content: SocialContent | null
): Promise<SocialDeliveryResult> {
    if (!isDiscordConfigured()) return NOT_CONFIGURED;
    const { action, post } = message;
    if (action === "delete") {
        return post.externalId
            ? deleteDiscordMessage(post.externalId)
            : { kind: "skipped", reason: "nothing_to_delete" };
    }
    // 올리기 뒤에 내림이 이미 들어 있으면(deletedAt) 올리지 않습니다. 곧 지울 글입니다.
    if (post.deletedAt) return { kind: "skipped", reason: "removed" };
    if (!content) return NO_CONTENT;
    const body = buildDiscordMessage(content, SITE_URL);
    if (action === "update" && post.externalId) {
        return editDiscordMessage(post.externalId, body);
    }
    // 고치기인데 올라간 글이 없으면(앞선 올리기가 실패로 닫힘) 지금 내용으로 새로 올립니다.
    return post.externalId
        ? { kind: "skipped", reason: "already_posted" }
        : sendDiscordMessage(body);
}

async function sendToX(
    message: ClaimedSocialMessage,
    content: SocialContent | null
): Promise<SocialDeliveryResult> {
    if (!isXConfigured()) return NOT_CONFIGURED;
    const { action, post } = message;
    if (action === "delete") {
        return post.externalId
            ? deleteXPost(post.externalId)
            : { kind: "skipped", reason: "nothing_to_delete" };
    }
    if (post.deletedAt) return { kind: "skipped", reason: "removed" };
    if (!content) return NO_CONTENT;
    if (action === "repost") {
        return content.kind === "official_x"
            ? repostOnX(content.postId)
            : NO_CONTENT;
    }
    // X 글은 고치지 않습니다. 고치기 줄은 만들지 않지만 들어와도 올리지 않습니다.
    if (action !== "create" || post.externalId) {
        return { kind: "skipped", reason: "x_edit_not_supported" };
    }
    return createXPost(buildXPost(content, SITE_URL));
}

export function sendSocialMessage(
    message: ClaimedSocialMessage,
    content: SocialContent | null
) {
    return message.post.channel === "discord"
        ? sendToDiscord(message, content)
        : sendToX(message, content);
}
