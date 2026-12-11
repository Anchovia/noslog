import Image from "next/image";

import { SkeletonText } from "@/components/ui/skeleton";
import type {
    EventPhase,
    EventStatus,
} from "@/features/events/schemas/event-schema";
import { formatProfileDate } from "@/features/profile/profile-utils";
import type { Locale } from "@/lib/i18n/routing";

const DAY_MS = 24 * 60 * 60 * 1000;

// 기간 한 줄입니다(예를 들어 2026. 9. 20. ~ 10. 3.). 끝 날은 시작과 같은 해면 연도를 빼고, 해가 넘어가면 둘 다 씁니다.
// 끝은 저장된 다음 날 0시에서 하루 뺀 날입니다.
export function eventPeriod(startsAt: string, endsAt: string, locale: Locale) {
    const options = {
        month: locale === "en" ? "short" : "numeric",
        day: "numeric",
        timeZone: "Asia/Seoul",
    } as const;
    const start = new Date(startsAt);
    const end = new Date(new Date(endsAt).getTime() - DAY_MS);
    const year = (date: Date) =>
        new Intl.DateTimeFormat("en", {
            year: "numeric",
            timeZone: "Asia/Seoul",
        }).format(date);
    const full = new Intl.DateTimeFormat(locale, {
        ...options,
        year: "numeric",
    });
    const short = new Intl.DateTimeFormat(locale, options);
    if (locale === "ko") {
        const seoul = (value: string) =>
            formatProfileDate(value, "ko", "", "Asia/Seoul");
        const from = seoul(startsAt);
        const to = seoul(end.toISOString());
        return `${from} ~ ${year(start) === year(end) ? to.slice(5) : to}`;
    }
    return `${full.format(start)} ~ ${(year(start) === year(end) ? short : full).format(end)}`;
}

// 상태 태그는 공용 상태 태그(nl-tag--status)입니다. 면은 카드 면과 둘레 선이고 상태는 글자색과 글자로만 말합니다.
const STATUS_TONE: Record<EventStatus | EventPhase, string> = {
    draft: "neutral",
    pending: "warning",
    changes_requested: "info",
    approved: "success",
    rejected: "danger",
    live: "success",
    upcoming: "info",
    ended: "neutral",
};
export function EventStatusTag({
    status,
    label,
}: {
    status: EventStatus | EventPhase;
    label: string;
}) {
    return (
        <span
            className="nl-tag nl-tag--status nl-metadata"
            data-tone={STATUS_TONE[status]}
        >
            {label}
        </span>
    );
}

// 대표 이미지는 2.4 대 1에 모서리 6입니다. 이미지가 없으면 같은 비율의 바탕 면을 둡니다.
export function EventBanner({
    src,
    sizes,
    priority = false,
}: {
    src: string | null;
    sizes: string;
    priority?: boolean;
}) {
    return (
        <div className="nl-event-banner">
            {src ? (
                <Image
                    src={src}
                    alt=""
                    fill
                    sizes={sizes}
                    priority={priority}
                />
            ) : null}
        </div>
    );
}

export function EventCardSkeleton() {
    return (
        <div className="nl-event-card" aria-hidden="true">
            <div className="nl-event-banner nl-skeleton" />
            <span className="nl-event-card__caption">
                <SkeletonText className="nl-entity-title" width="l" />
                <SkeletonText className="nl-body-secondary" width="m" />
            </span>
        </div>
    );
}
