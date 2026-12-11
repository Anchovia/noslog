import { z } from "zod";

import {
    ANNOUNCEMENT_CATEGORIES,
    type AnnouncementCategory,
} from "@/features/announcements/schemas/public-announcement-schema";
import { createPollFormValueSchema } from "@/features/polls/schemas/poll-schema";
import { type Locale, SUPPORTED_LOCALES } from "@/lib/i18n/routing";

export const ANNOUNCEMENT_TITLE_MAX_LENGTH = 80;
export const ANNOUNCEMENT_CONTENT_MAX_LENGTH = 5000;
export const ANNOUNCEMENT_SLUG_MAX_LENGTH = 80;
export const ANNOUNCEMENT_PLACEMENTS = ["ROUTINE", "SERVICE_CRITICAL"] as const;
export const ANNOUNCEMENT_LOCALES = SUPPORTED_LOCALES;

export const ANNOUNCEMENT_LOCALE_LABELS: Record<Locale, string> = {
    ko: "한국어",
    ja: "日本語",
    en: "English",
};
// 분류 태그(ANN-CAT)입니다. 공개 화면 라벨은 announcements.category.* 메시지를 쓰고, 여기는 관리자 화면용 한국어입니다.
export const ANNOUNCEMENT_CATEGORY_LABELS: Record<
    AnnouncementCategory,
    string
> = {
    UPDATE: "업데이트",
    MAINTENANCE: "점검",
    DATA: "데이터",
    NOTICE: "안내",
};
export const ANNOUNCEMENT_PLACEMENT_LABELS: Record<
    (typeof ANNOUNCEMENT_PLACEMENTS)[number],
    string
> = {
    ROUTINE: "일반 공지",
    SERVICE_CRITICAL: "중대 공지",
};

const titleSchema = z
    .string()
    .trim()
    .min(1, "공지 제목을 입력해주세요.")
    .max(
        ANNOUNCEMENT_TITLE_MAX_LENGTH,
        `공지 제목은 ${ANNOUNCEMENT_TITLE_MAX_LENGTH}자 이하로 입력해주세요.`
    );
// 브라우저가 textarea 값을 CRLF로 보내므로 LF로 통일해 무의미한 수정 시각을 막습니다.
const contentSchema = z
    .string()
    .transform((value) => value.replace(/\r\n?/g, "\n"))
    .pipe(
        z
            .string()
            .trim()
            .min(1, "공지 내용을 입력해주세요.")
            .max(
                ANNOUNCEMENT_CONTENT_MAX_LENGTH,
                `공지 내용은 ${ANNOUNCEMENT_CONTENT_MAX_LENGTH}자 이하로 입력해주세요.`
            )
    );
// 칸이 없으면 undefined(그대로 둠)이고, 빈 문자열이면 null(배너 빼기)입니다.
const bannerUrlSchema = z
    .string()
    .trim()
    .optional()
    .transform((value) => (value === undefined ? undefined : value || null))
    .refine((value) => !value || URL.canParse(value), {
        error: "배너 주소가 잘못됐습니다.",
    });
const translationSchema = z.object({
    title: titleSchema,
    content: contentSchema,
    bannerUrl: bannerUrlSchema,
});
// 관리자 화면은 한국어 전용이라 datetime-local 값(시간대 없는 `YYYY-MM-DDTHH:mm`)을 서버 시간대와 무관하게
// 한국 시간(UTC+9)으로 읽고 씁니다. 운영 서버(UTC)에서 `new Date("...T10:00")`이 9시간 뒤로 밀려
// 중대 공지가 예정보다 늦게 활성화되던 문제가 있었기 때문입니다.
const ADMIN_TIME_ZONE = "Asia/Seoul";
const ADMIN_UTC_OFFSET = "+09:00";
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;
function parseAdminDateTime(value: string) {
    return new Date(
        LOCAL_DATE_TIME.test(value) ? `${value}${ADMIN_UTC_OFFSET}` : value
    );
}
// datetime-local 입력값(빈 문자열은 미지정)을 Date | null로 정규화합니다.
const optionalDateTimeSchema = z
    .string()
    .trim()
    .transform((value, ctx) => {
        if (value === "") return null;
        const date = parseAdminDateTime(value);
        if (Number.isNaN(date.getTime())) {
            ctx.addIssue({
                code: "custom",
                message: "날짜 형식이 잘못됐습니다.",
            });
            return z.NEVER;
        }
        return date;
    });

export const announcementFormSchema = z
    .object({
        publicSlug: z
            .string()
            .trim()
            .toLowerCase()
            .min(1, "공개 주소를 입력해주세요.")
            .max(
                ANNOUNCEMENT_SLUG_MAX_LENGTH,
                `공개 주소는 ${ANNOUNCEMENT_SLUG_MAX_LENGTH}자 이하로 입력해주세요.`
            )
            .regex(
                /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                "공개 주소는 영문 소문자·숫자와 하이픈(-)만 쓸 수 있습니다."
            ),
        placement: z.enum(ANNOUNCEMENT_PLACEMENTS, {
            error: "공지 종류를 선택해주세요.",
        }),
        // 분류는 placement와 별개이고, 값이 없으면 기본 NOTICE입니다.
        category: z
            .string()
            .optional()
            .transform((value) => value?.trim() || "NOTICE")
            .pipe(
                z.enum(ANNOUNCEMENT_CATEGORIES, {
                    error: "공지 분류를 선택해주세요.",
                })
            ),
        priority: z.coerce
            .number({ error: "우선순위는 정수로 입력해주세요." })
            .int("우선순위는 정수로 입력해주세요.")
            .min(0, "우선순위는 0 이상이어야 합니다.")
            .max(999, "우선순위는 999 이하여야 합니다."),
        activeFrom: optionalDateTimeSchema,
        expiresAt: optionalDateTimeSchema,
        isPublished: z.boolean(),
        translations: z.object({
            ko: translationSchema,
            ja: translationSchema,
            en: translationSchema,
        }),
        // 글에 딸린 투표는 화면이 JSON 한 덩이로 싣고, 칸이 없으면 그대로 둡니다.
        poll: createPollFormValueSchema(
            "투표를 저장하지 못했습니다."
        ).optional(),
    })
    .superRefine((value, ctx) => {
        if (value.placement === "SERVICE_CRITICAL" && !value.activeFrom) {
            ctx.addIssue({
                code: "custom",
                path: ["activeFrom"],
                message: "중대 공지는 노출 시작 시각이 필요합니다.",
            });
        }
        if (
            value.activeFrom &&
            value.expiresAt &&
            value.expiresAt <= value.activeFrom
        ) {
            ctx.addIssue({
                code: "custom",
                path: ["expiresAt"],
                message: "노출 종료는 노출 시작보다 뒤여야 합니다.",
            });
        }
    });

export const ANNOUNCEMENT_BANNER_REQUIRED =
    "배너 이미지를 넣어야 게시할 수 있습니다.";

// 칸이 없으면 저장된 배너를 그대로 두므로 이전 값까지 봅니다.
export function announcementMissingBannerLocales(
    input: Pick<AnnouncementValues, "isPublished" | "translations">,
    previous: { locale: string; bannerUrl: string | null }[] = []
) {
    if (!input.isPublished) return [];
    return ANNOUNCEMENT_LOCALES.filter((locale) => {
        const next = input.translations[locale].bannerUrl;
        if (next === undefined)
            return !previous.find((item) => item.locale === locale)?.bannerUrl;
        return !next;
    });
}

export const announcementIdSchema = z.coerce
    .number({ error: "잘못된 공지사항입니다." })
    .int("잘못된 공지사항입니다.")
    .positive("잘못된 공지사항입니다.");

export const announcementUpdateSchema = announcementFormSchema.safeExtend({
    id: announcementIdSchema,
});

export const announcementDeleteSchema = z.object({
    id: announcementIdSchema,
});

export type AnnouncementFormValues = z.input<typeof announcementFormSchema>;
export type AnnouncementValues = z.output<typeof announcementFormSchema>;

function readString(formData: FormData, key: string) {
    return String(formData.get(key) ?? "");
}

export function announcementFormInputFromFormData(formData: FormData) {
    const isPublished = formData.get("isPublished");

    return {
        publicSlug: readString(formData, "publicSlug"),
        placement: readString(formData, "placement"),
        category: readString(formData, "category"),
        priority: readString(formData, "priority") || "0",
        activeFrom: readString(formData, "activeFrom"),
        expiresAt: readString(formData, "expiresAt"),
        isPublished: isPublished === "true" || isPublished === "on",
        translations: Object.fromEntries(
            ANNOUNCEMENT_LOCALES.map((locale) => [
                locale,
                {
                    title: readString(formData, `title.${locale}`),
                    content: readString(formData, `content.${locale}`),
                    bannerUrl: formData.has(`bannerUrl.${locale}`)
                        ? readString(formData, `bannerUrl.${locale}`)
                        : undefined,
                },
            ])
        ),
        // 글에 딸린 투표는 칸이 없으면 undefined(그대로 둠)이고, 지우면 null입니다.
        poll: formData.has("poll") ? readString(formData, "poll") : undefined,
    };
}

export function announcementUpdateInputFromFormData(formData: FormData) {
    return {
        ...announcementFormInputFromFormData(formData),
        id: formData.get("id"),
    };
}

export function announcementDeleteInputFromFormData(formData: FormData) {
    return { id: formData.get("id") };
}

// Date는 FormData로 넘길 수 없으므로 ISO 문자열로 직렬화합니다.
export function createAnnouncementFormData(
    values: AnnouncementValues,
    id?: number
) {
    const formData = new FormData();
    formData.set("publicSlug", values.publicSlug);
    formData.set("placement", values.placement);
    formData.set("category", values.category);
    formData.set("priority", String(values.priority));
    formData.set("activeFrom", values.activeFrom?.toISOString() ?? "");
    formData.set("expiresAt", values.expiresAt?.toISOString() ?? "");
    formData.set("isPublished", String(values.isPublished));
    for (const locale of ANNOUNCEMENT_LOCALES) {
        formData.set(`title.${locale}`, values.translations[locale].title);
        formData.set(`content.${locale}`, values.translations[locale].content);
        const bannerUrl = values.translations[locale].bannerUrl;
        if (bannerUrl !== undefined)
            formData.set(`bannerUrl.${locale}`, bannerUrl ?? "");
    }
    if (id !== undefined) formData.set("id", String(id));
    if (values.poll !== undefined)
        formData.set("poll", JSON.stringify(values.poll));

    return formData;
}

export function createAnnouncementDeleteFormData(id: number) {
    const formData = new FormData();
    formData.set("id", String(id));
    return formData;
}

// datetime-local 입력값 `YYYY-MM-DDTHH:mm`을 한국 시간으로 씁니다(parseAdminDateTime의 역방향입니다).
const adminDateTimeFormat = new Intl.DateTimeFormat("sv-SE", {
    timeZone: ADMIN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
});
export function toDateTimeLocalValue(date: Date | null | undefined) {
    if (!date) return "";
    return adminDateTimeFormat.format(date).replace(" ", "T");
}

// 제목에서 공개 주소 초안을 만듭니다. 라틴 문자가 없으면 빈 문자열입니다.
export function suggestAnnouncementSlug(title: string) {
    return title
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, ANNOUNCEMENT_SLUG_MAX_LENGTH)
        .replace(/-+$/g, "");
}
