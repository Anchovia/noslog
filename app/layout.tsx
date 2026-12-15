import "./globals.css";

import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Script from "next/script";

import { LocaleProvider } from "@/components/i18n/locale-provider";
import ScrollbarReveal from "@/components/layout/scrollbar-reveal";
import { AppProviders } from "@/components/providers/app-providers";
import AppToaster from "@/components/ui/app-toaster";
import { serverEnv } from "@/lib/env/server";
import { getMessages } from "@/lib/i18n/messages";
import {
    DEFAULT_LOCALE,
    isLocale,
    LOCALE_REQUEST_HEADER,
} from "@/lib/i18n/routing";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/metadata/site";

import AccountResultNotice from "./account-result-notice";

const themeScript =
    process.env.NEXT_PUBLIC_ENABLE_THEME_SWITCHING === "true"
        ? `
    try {
        var theme = localStorage.getItem("noslog-theme");
        document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
    } catch (_) {
        document.documentElement.dataset.theme = "dark";
    }
`
        : 'document.documentElement.dataset.theme = "dark";';

const motionScript = `
    try {
        if (localStorage.getItem("noslog-motion") === "reduce") document.documentElement.dataset.motion = "reduce";
    } catch (_) {
        // 저장소 접근이 막히면 기본 움직임으로 둡니다.
    }
`;

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    applicationName: SITE_NAME,
    title: {
        default: SITE_NAME,
        template: `%s | ${SITE_NAME}`,
    },
    description: SITE_DESCRIPTION,
    authors: [{ name: SITE_NAME, url: SITE_URL }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    category: "game",
    referrer: "strict-origin-when-cross-origin",
    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
        },
    },
    // url은 페이지마다 정합니다(createPageMetadata). 여기 두면 404 같은 페이지가 홈 주소를 공유 주소로 내보냅니다.
    openGraph: {
        type: "website",
        locale: "ko_KR",
        siteName: SITE_NAME,
        title: SITE_NAME,
        description: SITE_DESCRIPTION,
    },
    twitter: {
        card: "summary_large_image",
        title: SITE_NAME,
        description: SITE_DESCRIPTION,
    },
    verification: serverEnv.GOOGLE_SITE_VERIFICATION
        ? { google: serverEnv.GOOGLE_SITE_VERIFICATION }
        : undefined,
    manifest: "/manifest.webmanifest",
};

// 다크 전용이라 주소창 색은 바탕 토큰 surface/canvas로 두고 color-scheme으로 스크롤바와 기본 컨트롤도 어둡게 합니다.
export const viewport: Viewport = {
    themeColor: "#000000",
    colorScheme: "dark",
};

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const requestHeaders = await headers();
    const requestLocale = requestHeaders.get(LOCALE_REQUEST_HEADER);
    const locale = isLocale(requestLocale) ? requestLocale : DEFAULT_LOCALE;

    return (
        <html lang={locale} data-theme="dark" suppressHydrationWarning>
            <head>
                <Script
                    id="noslog-theme"
                    strategy="beforeInteractive"
                    nonce={requestHeaders.get("x-nonce") ?? undefined}
                    dangerouslySetInnerHTML={{
                        __html: themeScript + motionScript,
                    }}
                />
            </head>
            <body className="font-sans">
                <LocaleProvider locale={locale} messages={getMessages(locale)}>
                    <AppProviders>
                        <ScrollbarReveal />
                        {children}
                        <AccountResultNotice>
                            <AppToaster />
                        </AccountResultNotice>
                    </AppProviders>
                </LocaleProvider>
            </body>
        </html>
    );
}
