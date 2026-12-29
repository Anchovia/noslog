import copy from "@/features/privacy/content/policyCopy.json";
import version20260727 from "@/features/privacy/content/versions/2026-07-27.json";
import version20260913 from "@/features/privacy/content/versions/2026-09-13.json";
import version20260920 from "@/features/privacy/content/versions/2026-09-20.json";
import version20260922 from "@/features/privacy/content/versions/2026-09-22.json";
import version20260925 from "@/features/privacy/content/versions/2026-09-25.json";
import version20260926 from "@/features/privacy/content/versions/2026-09-26.json";
import version20261028 from "@/features/privacy/content/versions/2026-10-28.json";
import version20261106 from "@/features/privacy/content/versions/2026-11-06.json";
import version20261107 from "@/features/privacy/content/versions/2026-11-07.json";
import version20261204 from "@/features/privacy/content/versions/2026-12-04.json";
import { privacyCopySchema } from "@/features/privacy/schemas/privacy-copy-schema";
import type { Locale } from "@/lib/i18n/routing";

// 법률 검토가 끝나기 전까지 법률 검토 대기 경고 블록은 지우지 않습니다.
export function getPrivacyCopy(locale: Locale) {
    return privacyCopySchema.parse(copy[locale]);
}

// 이전 시행 버전은 새 시행 버전을 낼 때 직전 policyCopy.json을 versions/{시행일}.json으로 손대지 않고 보관하고
// 여기 맨 앞에 한 줄 더합니다. until은 다음 버전 시행 전날(서울 기준)입니다. 지어낸 날짜나 지운 문서로 이력을 만들지 않습니다.
export const PRIVACY_PREVIOUS_VERSIONS = [
    {
        id: "2026-12-04",
        effective: "2026-12-04",
        until: "2027-01-04",
        copy: version20261204,
    },
    {
        id: "2026-11-07",
        effective: "2026-11-07",
        until: "2026-12-03",
        copy: version20261107,
    },
    {
        id: "2026-11-06",
        effective: "2026-11-06",
        until: "2026-11-06",
        copy: version20261106,
    },
    {
        id: "2026-10-28",
        effective: "2026-10-28",
        until: "2026-11-05",
        copy: version20261028,
    },
    {
        id: "2026-09-26",
        effective: "2026-09-26",
        until: "2026-10-27",
        copy: version20260926,
    },
    {
        id: "2026-09-25",
        effective: "2026-09-25",
        until: "2026-09-25",
        copy: version20260925,
    },
    {
        id: "2026-09-22",
        effective: "2026-09-22",
        until: "2026-09-24",
        copy: version20260922,
    },
    {
        id: "2026-09-20",
        effective: "2026-09-20",
        until: "2026-09-21",
        copy: version20260920,
    },
    {
        id: "2026-09-13",
        effective: "2026-09-13",
        until: "2026-09-19",
        copy: version20260913,
    },
    {
        id: "2026-07-27",
        effective: "2026-07-27",
        until: "2026-09-12",
        copy: version20260727,
    },
] as const;
type PrivacyVersion = (typeof PRIVACY_PREVIOUS_VERSIONS)[number];

export function getPrivacyVersion(id: string) {
    return (
        PRIVACY_PREVIOUS_VERSIONS.find((version) => version.id === id) ?? null
    );
}

export function getPrivacyVersionCopy(version: PrivacyVersion, locale: Locale) {
    return privacyCopySchema.parse(version.copy[locale]);
}

// 방침 머리의 날짜와 같은 표기를 씁니다(ko, ja, en 날짜 형식).
function policyDate(key: string, locale: Locale) {
    const [year, month, day] = key.split("-").map(Number);
    if (locale === "ko") return `${year}년 ${month}월 ${day}일`;
    if (locale === "ja") return `${year}年${month}月${day}日`;
    return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
    }).format(Date.UTC(year, month - 1, day));
}

export function privacyVersionPeriod(
    version: { effective: string; until: string },
    locale: Locale
) {
    const separator = locale === "ja" ? "〜" : " – ";
    return `${policyDate(version.effective, locale)}${separator}${policyDate(version.until, locale)}`;
}

export const privacyHistoryCopy = {
    ko: {
        title: "이전 버전",
        empty: "아직 이전 버전이 없습니다.",
        period: (range: string) => `적용 기간: ${range}`,
    },
    ja: {
        title: "過去のバージョン",
        empty: "過去のバージョンはまだありません。",
        period: (range: string) => `適用期間：${range}`,
    },
    en: {
        title: "Previous versions",
        empty: "There are no previous versions yet.",
        period: (range: string) => `Effective period: ${range}`,
    },
} as const;
