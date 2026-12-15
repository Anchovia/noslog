import type { MetadataRoute } from "next";

import { getPublicAnnouncements } from "@/features/announcements/server/public-announcement-service";
import { getSitemapEvents } from "@/features/events/server/event-service";
import { getSitemapSources } from "@/features/home/server/sitemap-data";
import { localizePath, SUPPORTED_LOCALES } from "@/lib/i18n/routing";
import { SITE_URL } from "@/lib/metadata/site";

export const revalidate = 3600;

const staticRoutes: Array<{
    path: string;
    changeFrequency: "daily" | "weekly" | "monthly";
    priority: number;
}> = [
    { path: "", changeFrequency: "daily", priority: 1 },
    { path: "/music", changeFrequency: "daily", priority: 0.9 },
    { path: "/rankings", changeFrequency: "daily", priority: 0.8 },
    { path: "/tiers", changeFrequency: "weekly", priority: 0.8 },
    { path: "/bingo", changeFrequency: "weekly", priority: 0.8 },
    { path: "/exams", changeFrequency: "weekly", priority: 0.8 },
    { path: "/gamecenter", changeFrequency: "weekly", priority: 0.8 },
    { path: "/bookmarklet", changeFrequency: "monthly", priority: 0.6 },
    { path: "/privacy", changeFrequency: "monthly", priority: 0.3 },
    { path: "/terms", changeFrequency: "monthly", priority: 0.3 },
    { path: "/announcements", changeFrequency: "weekly", priority: 0.6 },
    { path: "/events", changeFrequency: "weekly", priority: 0.6 },
];

function absoluteUrl(path: string) {
    return `${SITE_URL}${path}`;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const localizedEntries = (
        path: string,
        options: Omit<MetadataRoute.Sitemap[number], "url" | "alternates">
    ): MetadataRoute.Sitemap =>
        SUPPORTED_LOCALES.map((locale) => ({
            ...options,
            url: absoluteUrl(localizePath(path || "/", locale)),
            alternates: {
                languages: Object.fromEntries(
                    SUPPORTED_LOCALES.map((item) => [
                        item,
                        absoluteUrl(localizePath(path || "/", item)),
                    ])
                ),
            },
        }));

    const staticEntries: MetadataRoute.Sitemap = staticRoutes.flatMap((route) =>
        localizedEntries(route.path, {
            changeFrequency: route.changeFrequency,
            priority: route.priority,
        })
    );

    try {
        const now = new Date();
        const [{ musics, exams, arcades, bingos }, announcements] =
            await Promise.all([
                getSitemapSources(now),
                getPublicAnnouncements(),
            ]);

        const musicEntries: MetadataRoute.Sitemap = musics.flatMap((music) =>
            music.charts.flatMap((chart) =>
                localizedEntries(
                    `/music/${encodeURIComponent(music.index)}/${chart.difficulty.toLowerCase()}`,
                    {
                        lastModified:
                            chart.updatedAt > music.updatedAt
                                ? chart.updatedAt
                                : music.updatedAt,
                        changeFrequency: "monthly",
                        priority: 0.7,
                    }
                )
            )
        );
        const examEntries: MetadataRoute.Sitemap = exams.flatMap((exam) =>
            localizedEntries(`/exams/${encodeURIComponent(exam.slug)}`, {
                lastModified: exam.updatedAt,
                changeFrequency: "weekly",
                priority: 0.6,
            })
        );
        const arcadeEntries: MetadataRoute.Sitemap = arcades.flatMap((arcade) =>
            localizedEntries(`/gamecenter/${encodeURIComponent(arcade.slug)}`, {
                lastModified: arcade.updatedAt,
                changeFrequency: "weekly",
                priority: 0.6,
            })
        );
        const bingoEntries: MetadataRoute.Sitemap = bingos.flatMap((bingo) =>
            localizedEntries(`/bingo/${bingo.id}`, {
                lastModified: bingo.updatedAt,
                changeFrequency: "weekly",
                priority: 0.7,
            })
        );

        return [
            ...staticEntries,
            ...musicEntries,
            ...examEntries,
            ...arcadeEntries,
            ...bingoEntries,
            ...announcements.flatMap((item) =>
                localizedEntries(`/announcements/${item.publicSlug}`, {
                    lastModified: new Date(
                        Math.max(
                            item.publishedAt.getTime(),
                            ...item.translations.map(
                                (translation) =>
                                    translation.modifiedAt?.getTime() ?? 0
                            )
                        )
                    ),
                    changeFrequency: "monthly",
                    priority: 0.5,
                })
            ),
            // 이벤트 조회가 실패해도 나머지 사이트맵은 살립니다.
            ...(await getSitemapEvents().catch(() => [])).flatMap((item) =>
                localizedEntries(`/events/${item.id}`, {
                    lastModified: item.lastModified,
                    changeFrequency: "weekly",
                    priority: 0.5,
                })
            ),
        ];
    } catch (error) {
        console.error("동적 사이트맵 생성에 실패했습니다.", error);
        return staticEntries;
    }
}
