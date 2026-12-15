"use client";

import { Heart } from "lucide-react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import IntentLink from "@/components/ui/intent-link";

/**
 * 좋아요는 의견과 답글 본문 아래 동작 줄에 있습니다. 윤곽 하트이고 누르면 채운 하트가 됩니다(모양으로도 말합니다). 수도 함께 보입니다.
 * 0이면 `좋아요` 글자를 씁니다. 이름은 `좋아요`와 수로 두고 눌림은 aria-pressed가 말합니다(W3C APG).
 * 누를 수 없는 사람(내 글, 이 채보 기록이 없는 사람)은 수만 보고, 로그아웃은 로그인으로 보냅니다.
 */
export default function OpinionLike({
    count,
    pressed,
    canReact,
    signedIn,
    loginHref,
    pending,
    onToggle,
}: {
    count: number;
    pressed: boolean;
    canReact: boolean;
    signedIn: boolean;
    loginHref: string;
    pending: boolean;
    onToggle: (next: boolean) => void;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const content = count ? (
        <>
            <span className="sr-only">{t("community.like")} </span>
            <span>{count.toLocaleString(locale)}</span>
        </>
    ) : (
        <span>{t("community.like")}</span>
    );
    const icon = (
        <Heart
            className="nl-icon-small"
            fill={pressed ? "currentColor" : "none"}
            aria-hidden
        />
    );
    if (!signedIn)
        return (
            <IntentLink
                href={loginHref}
                className="nl-opinion-like nl-metadata"
                title={t("community.likeLogin")}
            >
                {icon}
                {content}
            </IntentLink>
        );
    if (!canReact)
        return count ? (
            <span className="nl-opinion-like nl-metadata" data-static="">
                {icon}
                {content}
            </span>
        ) : null;
    return (
        <button
            type="button"
            className="nl-opinion-like nl-metadata"
            aria-pressed={pressed}
            disabled={pending}
            onClick={() => onToggle(!pressed)}
        >
            {icon}
            {content}
        </button>
    );
}
