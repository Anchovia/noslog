"use client";

import { useEffect, useState } from "react";

import { foundationButtonClass } from "@/components/ui/button";

const errorCopy = {
    ko: {
        title: "NosLog를 불러오지 못했습니다.",
        description: "잠시 후 다시 시도해주세요.",
        retry: "다시 시도",
    },
    ja: {
        title: "NosLogを読み込めませんでした。",
        description: "しばらくしてからもう一度お試しください。",
        retry: "再試行",
    },
    en: {
        title: "Could Not Load NosLog",
        description: "Please try again in a moment.",
        retry: "Try Again",
    },
} as const;

export default function GlobalError({ reset }: { reset: () => void }) {
    const [locale, setLocale] = useState<keyof typeof errorCopy>("en");

    useEffect(() => {
        const documentLocale = document.documentElement.lang;
        // 전역 오류 경계는 LocaleProvider 밖에 있어서 문서 언어를 마운트 뒤에 반영합니다
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLocale(
            documentLocale === "ko" || documentLocale === "ja"
                ? documentLocale
                : "en"
        );
    }, []);
    const copy = errorCopy[locale];

    return (
        <html lang={locale}>
            <body className="noslog-ui bg-nl-canvas text-nl-content">
                <main className="flex min-h-screen flex-col items-center justify-center gap-nl-16 px-nl-24 text-center">
                    <div>
                        <h1 className="nl-section-title">{copy.title}</h1>
                        <p className="nl-body-secondary mt-nl-8 text-nl-subdued">
                            {copy.description}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={reset}
                        className={foundationButtonClass({
                            variant: "secondary",
                        })}
                    >
                        {copy.retry}
                    </button>
                </main>
            </body>
        </html>
    );
}
