import { z } from "zod";

import type { Locale } from "@/lib/i18n/routing";
import { SUPPORTED_LOCALES } from "@/lib/i18n/routing";

const boundedText = (maximum: number) =>
    z
        .string()
        .refine(
            (value) =>
                value.trim().length > 0 && Array.from(value).length <= maximum
        );
const dateValue = z.union([z.date(), z.iso.datetime()]).pipe(z.coerce.date());
export const ANNOUNCEMENT_CATEGORIES = [
    "UPDATE",
    "MAINTENANCE",
    "DATA",
    "NOTICE",
] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

// 목록 분류 필터 주소 — ?category=update (소문자). 없으면 전체(null), 모르는 값이면 undefined
export function announcementCategoryFromQuery(
    value: string | undefined
): AnnouncementCategory | null | undefined {
    if (value === undefined) return null;
    return ANNOUNCEMENT_CATEGORIES.find(
        (category) => category.toLowerCase() === value
    );
}
export const ANNOUNCEMENT_SEARCH_MAX_LENGTH = 100;
export function announcementSearchFromQuery(value: string | undefined) {
    return Array.from((value ?? "").trim())
        .slice(0, ANNOUNCEMENT_SEARCH_MAX_LENGTH)
        .join("");
}
export function announcementsQuery(
    category: AnnouncementCategory | null,
    page: number,
    search = ""
) {
    const params = new URLSearchParams();
    if (category) params.set("category", category.toLowerCase());
    if (search) params.set("q", search);
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return query ? `?${query}` : "";
}
const translationMetadataSchema = z.object({
    locale: z.enum(SUPPORTED_LOCALES),
    title: boundedText(80),
    modifiedAt: dateValue.nullable(),
});
const completeLocales = (items: { locale: Locale }[]) =>
    items.length === 3 &&
    SUPPORTED_LOCALES.every((locale) =>
        items.some((item) => item.locale === locale)
    );
const announcementMetadataSchema = z.object({
    id: z.number().int().positive(),
    publicSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    isPublished: z.literal(true),
    publishedAt: dateValue,
    placement: z.enum(["ROUTINE", "SERVICE_CRITICAL"]),
    category: z.enum(ANNOUNCEMENT_CATEGORIES).default("NOTICE"),
    priority: z.number().int(),
    activeFrom: dateValue.nullable(),
    expiresAt: dateValue.nullable(),
});
const validSchedule = (item: z.infer<typeof announcementMetadataSchema>) =>
    item.placement !== "SERVICE_CRITICAL" ||
    (item.activeFrom !== null &&
        item.activeFrom >= item.publishedAt &&
        (!item.expiresAt || item.expiresAt > item.activeFrom));
export const publicAnnouncementSchema = announcementMetadataSchema
    .extend({
        translations: z
            .array(
                translationMetadataSchema.extend({
                    content: boundedText(5000),
                    bannerUrl: z.string().nullable().default(null),
                })
            )
            .refine(completeLocales),
    })
    .refine(validSchedule);
const SUMMARY_MAX_LENGTH = 120;
export function announcementSummaryText(markdown: string) {
    const plain = markdown
        .replace(/```[\s\S]*?(```|$)/g, " ")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/<[^>]*>/g, " ")
        .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
        .replace(/[*_~`]+/g, "")
        .replace(/\s+/g, " ")
        .trim();
    return Array.from(plain).slice(0, SUMMARY_MAX_LENGTH).join("");
}
// 목록은 본문 대신 DB에서 계산한 검증 결과만 받는다. 공개 조건은 상세와 동일하다.
const publicAnnouncementSummarySchema = announcementMetadataSchema
    .extend({
        translations: z
            .array(
                translationMetadataSchema
                    .extend({
                        contentLength: z.number().int().min(1).max(5000),
                        hasContent: z.literal(true),
                        bannerUrl: z.string().nullable().default(null),
                        excerpt: z.string(),
                    })
                    .transform(
                        ({
                            locale,
                            title,
                            modifiedAt,
                            bannerUrl,
                            excerpt,
                        }) => ({
                            locale,
                            title,
                            modifiedAt,
                            bannerUrl,
                            summary: announcementSummaryText(excerpt),
                        })
                    )
            )
            .refine(completeLocales),
    })
    .refine(validSchedule);
export type PublicAnnouncementRecord = z.infer<typeof publicAnnouncementSchema>;
export type PublicAnnouncementSummaryRecord = z.infer<
    typeof publicAnnouncementSummarySchema
>;
export const ANNOUNCEMENTS_PAGE_SIZE = 20;

type SummaryBase = Omit<PublicAnnouncementSummaryRecord, "translations"> & {
    translations: {
        locale: Locale;
        title: string;
        modifiedAt: Date | null;
    }[];
};
export function localizeAnnouncementSummary(
    record: SummaryBase,
    locale: Locale
) {
    const translation = record.translations.find(
        (item) => item.locale === locale
    )!;
    return {
        id: record.id,
        slug: record.publicSlug,
        category: record.category,
        title: translation.title,
        publishedAt: record.publishedAt.toISOString(),
        modifiedAt:
            translation.modifiedAt &&
            translation.modifiedAt > record.publishedAt
                ? translation.modifiedAt.toISOString()
                : null,
    };
}
export function matchesAnnouncementTitle(
    record: SummaryBase,
    locale: Locale,
    search: string
) {
    if (!search) return true;
    const title = record.translations.find(
        (item) => item.locale === locale
    )!.title;
    return title
        .toLocaleLowerCase(locale)
        .includes(search.toLocaleLowerCase(locale));
}
export type PublicAnnouncementSummary = ReturnType<
    typeof localizeAnnouncementSummary
>;
export function localizeHomeAnnouncement(
    record: PublicAnnouncementSummaryRecord,
    locale: Locale
) {
    const translation = record.translations.find(
        (item) => item.locale === locale
    )!;
    return {
        ...localizeAnnouncementSummary(record, locale),
        bannerUrl: translation.bannerUrl,
        summary: translation.summary,
    };
}
export type HomeAnnouncementSummary = ReturnType<
    typeof localizeHomeAnnouncement
>;
export function localizeAnnouncement(
    record: PublicAnnouncementRecord,
    locale: Locale
) {
    const translation = record.translations.find(
        (item) => item.locale === locale
    )!;
    return {
        ...localizeAnnouncementSummary(record, locale),
        content: translation.content,
        bannerUrl: translation.bannerUrl,
    };
}

export type PublicAnnouncement = ReturnType<typeof localizeAnnouncement>;

export function eligibleAnnouncements(records: unknown[], now: Date) {
    return eligibleRecords(records, now, publicAnnouncementSchema);
}
export function eligibleAnnouncementSummaries(records: unknown[], now: Date) {
    return eligibleRecords(records, now, publicAnnouncementSummarySchema);
}
function eligibleRecords<T extends SummaryBase>(
    records: unknown[],
    now: Date,
    schema: z.ZodType<T>
) {
    return records
        .flatMap((record) => {
            const parsed = schema.safeParse(record);
            return parsed.success && parsed.data.publishedAt <= now
                ? [parsed.data]
                : [];
        })
        .sort(
            (a, b) =>
                b.publishedAt.getTime() - a.publishedAt.getTime() || b.id - a.id
        );
}

// 활성 중대 공지 — 목록 맨 위에 고정되는 항목(홈 배너는 2026-09-28 인상 점검 A2 에서 뺌 — 같은 글이 두 번 나와서)
function activeCriticalAnnouncements<T extends SummaryBase>(
    records: T[],
    now: Date
) {
    return records
        .filter(
            (record) =>
                record.placement === "SERVICE_CRITICAL" &&
                record.activeFrom &&
                record.activeFrom <= now &&
                (!record.expiresAt || now < record.expiresAt)
        )
        .sort(
            (a, b) =>
                b.priority - a.priority ||
                b.publishedAt.getTime() - a.publishedAt.getTime() ||
                b.id - a.id
        );
}

export function selectHomeAnnouncements<T extends SummaryBase>(
    records: T[],
    now: Date
) {
    const active = activeCriticalAnnouncements(records, now);
    const activeIds = new Set(active.map((record) => record.id));
    return {
        list: [
            ...active.map((record) => ({ record, pinned: true })),
            ...records
                .filter((record) => !activeIds.has(record.id))
                .map((record) => ({ record, pinned: false })),
        ].slice(0, 3),
    };
}

// 전체 공지 한 페이지 (2026-09-18 B1) — 고른 분류 안에서, 활성 중대 공지는 1페이지 맨 위에 고정하고
// 날짜 목록에서는 빼서 두 번 보이지 않게 한다. 쪽수는 고정을 뺀 목록으로 센다.
export function selectArchivePage<T extends SummaryBase>(
    records: T[],
    now: Date,
    category: AnnouncementCategory | null,
    page: number
) {
    const matching = category
        ? records.filter((record) => record.category === category)
        : records;
    const pinned = activeCriticalAnnouncements(matching, now);
    const pinnedIds = new Set(pinned.map((record) => record.id));
    const rest = matching.filter((record) => !pinnedIds.has(record.id));
    const totalPages = Math.max(
        1,
        Math.ceil(rest.length / ANNOUNCEMENTS_PAGE_SIZE)
    );
    if (page > totalPages) return null;
    return {
        page,
        totalPages,
        pinned: page === 1 ? pinned : [],
        list: rest.slice(
            (page - 1) * ANNOUNCEMENTS_PAGE_SIZE,
            page * ANNOUNCEMENTS_PAGE_SIZE
        ),
    };
}

// 상세 끝 이전 · 다음 글 (2026-09-18) — 분류와 관계없이 게시 순서. 이전 = 더 오래된 글, 다음 = 더 새 글
export function adjacentAnnouncements<T extends SummaryBase>(
    records: T[],
    id: number
) {
    const index = records.findIndex((record) => record.id === id);
    if (index < 0) return { older: null, newer: null };
    return {
        older: records[index + 1] ?? null,
        newer: index > 0 ? records[index - 1] : null,
    };
}
