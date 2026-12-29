import { ChevronDown, ChevronUp } from "lucide-react";
import Link from "next/link";

import { type Locale, localizePath } from "@/lib/i18n/routing";

import { announcementDate } from "./announcement-row";

type PostPagerItem = {
    path: string;
    title: string;
    publishedAt: string;
};

// 공지와 이벤트 상세 끝의 다음(더 새) 글 줄과 이전(더 오래된) 글 줄 둘이고, 다음 글이 위입니다. 없는 줄은 빼고 둘 다 없으면 줄째 없앱니다.
export default function PostPager({
    older,
    newer,
    label,
    olderLabel,
    newerLabel,
    locale,
}: {
    older: PostPagerItem | null;
    newer: PostPagerItem | null;
    label: string;
    olderLabel: string;
    newerLabel: string;
    locale: Locale;
}) {
    if (!older && !newer) return null;
    const sides = [
        { item: newer, Icon: ChevronUp, name: newerLabel },
        { item: older, Icon: ChevronDown, name: olderLabel },
    ];
    return (
        <nav className="nl-announcements__pager" aria-label={label}>
            {sides.map(({ item, Icon, name }) =>
                item ? (
                    <Link
                        key={item.path}
                        prefetch={false}
                        href={localizePath(item.path, locale)}
                        className="nl-announcements__adjacent-link nl-focus-inset nl-forced-press"
                    >
                        <Icon className="nl-icon" aria-hidden />
                        <span className="nl-metadata nl-muted">{name}</span>
                        <span className="nl-body-secondary nl-announcements__adjacent-title nl-truncate">
                            {item.title}
                        </span>
                        <time
                            className="nl-metadata nl-muted"
                            dateTime={item.publishedAt}
                        >
                            {announcementDate(item.publishedAt, locale)}
                        </time>
                    </Link>
                ) : null
            )}
        </nav>
    );
}
