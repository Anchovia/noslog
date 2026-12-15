import "server-only";

import type { Metadata } from "next";

import { profileIdSchema } from "@/features/profile/schemas/public-profile-schema";
import { getCachedProfileData } from "@/features/profile/server/public-profile-data";
import { type Locale, localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";

type ProfileTab =
    "overview" | "records" | "stats" | "achievements" | "activity";

/**
 * 프로필 다섯 탭의 메타데이터입니다. 제목은 이름과 탭이고(이름은 머리와 같은 규칙),
 * 공유 이미지는 공개 프로필의 Basic 카드입니다(점수 비공개면 사이트 기본 이미지이고, 설명에서도 점수 말을 뺍니다). og:type은 profile 입니다.
 * 검색 노출은 지금처럼 막습니다(noindex)
 */
export function createProfileMetadata({
    id,
    profile,
    tab,
    locale,
    t,
}: {
    id: number | null;
    profile: Awaited<ReturnType<typeof getCachedProfileData>>;
    tab: ProfileTab;
    locale: Locale;
    t: Awaited<ReturnType<typeof getServerI18n>>["t"];
}): Metadata {
    if (id === null || !profile)
        return createPageMetadata({
            title: t("profile.fallbackTitle"),
            path: localizePath(
                id === null ? "/profile" : `/profile/${id}`,
                locale
            ),
            noIndex: true,
        });
    const name = profile.user.username || t("common.unnamedUser");
    const tabLabel = {
        overview: t("profile.tabs.overview"),
        records: t("profile.tabs.records"),
        stats: t("profile.tabs.stats"),
        achievements: t("profile.tabs.achievements"),
        activity: t("profile.tabs.activity"),
    }[tab];
    const scoresPublic = !profile.user.hide_play_scores;
    return createPageMetadata({
        title: `${name} · ${tabLabel}`,
        description: scoresPublic
            ? t("profile.metaDescription", { name })
            : t("profile.metaDescriptionPrivate", { name }),
        path: localizePath(
            tab === "overview" ? `/profile/${id}` : `/profile/${id}/${tab}`,
            locale
        ),
        noIndex: true,
        type: "profile",
        image: scoresPublic
            ? {
                  url: localizePath(`/profile/${id}/share-image`, locale),
                  width: 1200,
                  height: 630,
                  alt: t("profile.shareImageAlt", { name }),
              }
            : undefined,
    });
}

/** 탭 page가 `export const generateMetadata`로 그대로 내보내는 탭별 메타데이터 함수입니다. */
export function profileTabMetadata(tab: ProfileTab) {
    return async ({
        params,
    }: {
        params: Promise<{ id: string }>;
    }): Promise<Metadata> => {
        const [{ id: rawId }, { locale, t }] = await Promise.all([
            params,
            getServerI18n(),
        ]);
        const id = profileIdSchema.safeParse(rawId);
        const profile = id.success ? await getCachedProfileData(id.data) : null;
        return createProfileMetadata({
            id: id.success ? id.data : null,
            profile,
            tab,
            locale,
            t,
        });
    };
}
