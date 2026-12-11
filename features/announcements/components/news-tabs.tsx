"use client";

import Link from "next/link";
import { useRef } from "react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import useTabIndicator from "@/lib/hooks/use-tab-indicator";

/**
 * 소식 입구 탭은 공지사항과 이벤트 두 게시판을 한 입구로 잇습니다.
 * 게시판과 주소(/announcements, /events)는 따로 두고 두 목록 머리에 같은 1단 탭만 둡니다.
 * 그 아래 거르기는 두 쪽 모두 필터 칩(공지 분류, 이벤트 상태)입니다.
 */
export default function NewsTabs({
    current,
}: {
    current: "announcements" | "events";
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const row = useRef<HTMLElement>(null);
    useTabIndicator(row, current, "news-tabs");
    const items = [
        { key: "announcements", label: t("home.announcements") },
        { key: "events", label: t("events.title") },
    ] as const;
    return (
        <nav
            ref={row}
            className="nl-tabs nl-tabs--primary"
            aria-label={t("news.tabs")}
        >
            {items.map((item) => (
                <Link
                    key={item.key}
                    prefetch={false}
                    href={href(`/${item.key}`)}
                    className="nl-tabs__item nl-control"
                    data-state={item.key === current ? "active" : "inactive"}
                    aria-current={item.key === current ? "page" : undefined}
                >
                    {item.label}
                </Link>
            ))}
        </nav>
    );
}
