"use client";

import { useEffect, useEffectEvent, useState } from "react";

import { listMyFeedback } from "@/app/(site)/(home)/feedback-actions";
import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import { StatusMessage } from "@/components/ui/status-message";
import type { MyFeedbackItem } from "@/features/feedback/server/my-feedback-service";
import { formatProfileDate } from "@/features/profile/profile-utils";

function formatDate(value: string, locale: string) {
    if (locale === "ko") {
        return formatProfileDate(value, "ko", undefined, "Asia/Seoul");
    }
    return new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: locale === "en" ? "short" : "numeric",
        day: "numeric",
        timeZone: "Asia/Seoul",
    }).format(new Date(value));
}

// 피드백 창 내 제보는 상태 태그, 날짜, 종류, 간격 4, 내용, 간격 8, 답변 상자 순서입니다.
export default function MyFeedbackList({
    onLoaded,
}: {
    /** 불러오면서 새 답변을 읽음으로 바꿨을 때 호출합니다. 헤더 점을 끕니다. */
    onLoaded?: () => void;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const [items, setItems] = useState<MyFeedbackItem[] | null>(null);
    const [failed, setFailed] = useState(false);
    // 부모가 렌더마다 새 콜백을 넘겨도 다시 불러오지 않게 효과 밖 이벤트로 둡니다.
    const loaded = useEffectEvent(() => onLoaded?.());
    // 탭을 열 때 한 번만 불러옵니다.
    useEffect(() => {
        let active = true;
        listMyFeedback()
            .then((result) => {
                if (!active) return;
                setItems(result ?? []);
                loaded();
            })
            .catch(() => active && setFailed(true));
        return () => {
            active = false;
        };
    }, []);

    if (failed)
        return (
            <StatusMessage
                tone="quiet"
                severity="danger"
                title={t("feedback.mine.failed")}
            />
        );
    if (!items)
        // 불러오는 동안에는 같은 목록 줄 틀(상태, 날짜 줄, 간격 4, 내용)의 스켈레톤을 보이고 안내는 화면 읽기에만 둡니다.
        return (
            <div aria-busy="true">
                <LoadingStatus label={t("feedback.mine.loading")} />
                <ul aria-hidden="true">
                    {[0, 1, 2].map((index) => (
                        <li key={index} className="nl-feedback-mine__row">
                            <SkeletonText className="nl-metadata" width="m" />
                            <SkeletonText className="nl-control" width="l" />
                        </li>
                    ))}
                </ul>
            </div>
        );
    if (!items.length)
        return (
            <p className="nl-control nl-muted">{t("feedback.mine.empty")}</p>
        );
    return (
        <ul>
            {items.map((item) => (
                <li key={item.id} className="nl-feedback-mine__row">
                    <div className="nl-announcement-meta">
                        <span
                            className="nl-tag nl-tag--status nl-metadata"
                            data-tone={
                                item.status === "resolved"
                                    ? "success"
                                    : "warning"
                            }
                        >
                            {t(`feedback.status.${item.status}`)}
                        </span>
                        <span className="nl-metadata nl-muted">
                            {[
                                formatDate(item.createdAt, locale),
                                item.arcade
                                    ? t("feedback.mine.arcade")
                                    : item.category === "idea" ||
                                        item.category === "bug"
                                      ? t(`feedback.category.${item.category}`)
                                      : null,
                            ]
                                .filter(Boolean)
                                .join(" · ")}
                        </span>
                    </div>
                    <p className="nl-control nl-feedback-mine__content">
                        {item.content}
                    </p>
                    {item.reply ? (
                        <div className="nl-feedback-mine__reply">
                            <p className="nl-metadata nl-muted">
                                {t("feedback.mine.replyLabel")}
                                {item.repliedAt
                                    ? ` · ${formatDate(item.repliedAt, locale)}`
                                    : ""}
                                {item.unread ? (
                                    <span
                                        className="nl-unread-dot"
                                        role="img"
                                        aria-label={t("feedback.newReply")}
                                    />
                                ) : null}
                            </p>
                            <p className="nl-control">{item.reply}</p>
                        </div>
                    ) : null}
                </li>
            ))}
        </ul>
    );
}
