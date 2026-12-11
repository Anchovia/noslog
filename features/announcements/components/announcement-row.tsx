import { Pin } from "lucide-react";
import Link from "next/link";

import { SkeletonText } from "@/components/ui/skeleton";
import type { PublicAnnouncementSummary } from "@/features/announcements/schemas/public-announcement-schema";
import { formatProfileDate } from "@/features/profile/profile-utils";
import type { Locale } from "@/lib/i18n/routing";
import { localizePath } from "@/lib/i18n/routing";

import AnnouncementCategoryTag from "./announcement-category-tag";

export function announcementDate(date: string, locale: Locale) {
    if (locale === "ko") return formatProfileDate(date, "ko", "", "Asia/Seoul");
    return new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: locale === "en" ? "short" : locale === "ja" ? "long" : "numeric",
        day: "numeric",
        timeZone: "Asia/Seoul",
    }).format(new Date(date));
}
export default function AnnouncementRow({
    announcement,
    locale,
    categoryLabel,
    pinned = false,
    pinnedLabel,
}: {
    announcement: PublicAnnouncementSummary;
    locale: Locale;
    categoryLabel: string;
    // 활성 중대 공지로 목록 최상단에 고정된 행입니다. 홈은 면 없이 고정 표시만, 전체 목록은 면 카드로 보입니다.
    pinned?: boolean;
    // 고정 표시는 날짜 앞 핀 아이콘 16이고 이름은 화면 읽기로만 보입니다.
    pinnedLabel?: string;
}) {
    return (
        <div
            className="nl-announcement-row"
            data-pinned={pinned ? "" : undefined}
        >
            {/* 한 줄에 분류 태그, 제목, 오른쪽에 고정 핀과 날짜를 둡니다. 폰은 태그와 날짜가 위, 제목이 아래입니다. */}
            <div className="nl-announcement-meta">
                <AnnouncementCategoryTag
                    category={announcement.category}
                    label={categoryLabel}
                />
            </div>
            <p className="nl-announcement-row__title nl-entity-title">
                <Link
                    prefetch={false}
                    href={localizePath(
                        `/announcements/${announcement.slug}`,
                        locale
                    )}
                >
                    {announcement.title}
                </Link>
            </p>
            <span className="nl-announcement-row__date nl-metadata">
                {pinnedLabel ? (
                    <>
                        <Pin className="nl-icon-small" aria-hidden />
                        <span className="sr-only">{pinnedLabel}</span>
                    </>
                ) : null}
                <time dateTime={announcement.publishedAt}>
                    {announcementDate(announcement.publishedAt, locale)}
                </time>
            </span>
        </div>
    );
}

export function AnnouncementRowSkeleton() {
    return (
        <div className="nl-announcement-row" aria-hidden="true">
            <div className="nl-announcement-meta">
                <span className="nl-tag nl-metadata">
                    <SkeletonText className="nl-metadata" sample="00" />
                </span>
            </div>
            <p className="nl-announcement-row__title nl-entity-title">
                <SkeletonText className="nl-entity-title" width="l" />
            </p>
            <span className="nl-announcement-row__date nl-metadata">
                <SkeletonText className="nl-metadata" sample="0000.00.00" />
            </span>
        </div>
    );
}
