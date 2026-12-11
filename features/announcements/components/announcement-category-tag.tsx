import type { AnnouncementCategory } from "@/features/announcements/schemas/public-announcement-schema";

// 분류 태그는 공용 태그(nl-tag)이며 위치는 제목 위 분류와 날짜 줄(nl-announcement-meta)입니다.
export default function AnnouncementCategoryTag({
    category,
    label,
}: {
    category: AnnouncementCategory;
    label: string;
}) {
    return (
        <span className="nl-tag nl-metadata" data-category={category}>
            {label}
        </span>
    );
}
