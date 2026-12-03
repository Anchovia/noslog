import type { MetadataRoute } from "next";

import { SUPPORTED_LOCALES } from "@/lib/i18n/routing";
import { SITE_URL } from "@/lib/metadata/site";

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: "SemrushBot",
                disallow: "/",
            },
            {
                userAgent: "*",
                allow: "/",
                disallow: [
                    "/admin/",
                    "/api/",
                    "/discord/",
                    "/oauth/",
                    "/login",
                    "/onboarding",
                    "/authorize",
                    "/settings",
                    "/profile/settings",
                    ...SUPPORTED_LOCALES.flatMap((locale) => [
                        `/${locale}/login`,
                        `/${locale}/onboarding`,
                        `/${locale}/authorize`,
                        `/${locale}/settings`,
                        `/${locale}/profile/settings`,
                    ]),
                ],
            },
        ],
        sitemap: `${SITE_URL}/sitemap.xml`,
        host: SITE_URL,
    };
}
