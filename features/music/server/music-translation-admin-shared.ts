import "server-only";

import { revalidatePath, updateTag } from "next/cache";

import { CACHE_TAGS } from "@/lib/cache-tags";
import { logServerError } from "@/lib/observability/server";

export function logMusicTranslationError(
    error: unknown,
    event: string,
    routeType = "action"
) {
    logServerError(error, {
        event,
        routePath: "/admin/music",
        routeType,
    });
}

export function refreshMusicTranslations(musicIndex?: string) {
    updateTag(CACHE_TAGS.musicCatalog);
    updateTag(CACHE_TAGS.musicDetails);
    // 서열표 구간, 검정, 빙고도 번역 제목을 싣습니다.
    updateTag(CACHE_TAGS.tierLists);
    updateTag(CACHE_TAGS.exams);
    updateTag(CACHE_TAGS.bingos);
    revalidatePath("/admin/music");
    if (musicIndex) {
        revalidatePath("/admin/music/" + encodeURIComponent(musicIndex));
        revalidatePath("/music/" + encodeURIComponent(musicIndex));
    }
}
