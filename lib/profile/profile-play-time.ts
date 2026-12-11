import type { Locale } from "@/lib/i18n/routing";

export function formatProfilePlayTime(source: string | null, locale: Locale) {
    if (!source) return null;
    // 북마클릿이 가져온 최근 플레이는 YYYY/MM/DD HH:mm 꼴이라 빗금 날짜를 ISO로 바꿔야 읽힙니다.
    const normalized = source
        .trim()
        .replace(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/, (_, y, m, d) =>
            [y, m.padStart(2, "0"), d.padStart(2, "0")].join("-")
        )
        .replace(" ", "T");
    const date = new Date(
        /(?:Z|[+-]\d{2}:?\d{2})$/.test(normalized)
            ? normalized
            : `${normalized}+09:00`
    );
    if (!Number.isFinite(date.getTime()))
        return { label: source, dateTime: undefined };
    const parts = new Intl.DateTimeFormat(locale, {
        timeZone: "Asia/Seoul",
        month: locale === "en" ? "short" : "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((value) => value.type === type)?.value ?? "";
    const time = `${part("hour").padStart(2, "0")}:${part("minute").padStart(2, "0")}`;
    // ICU 버전마다 날짜와 시각을 합친 문자열이 다릅니다(쉼표와 at).
    // 승인된 간결한 조합을 SSR과 하이드레이션에서 똑같이 유지합니다.
    const label =
        locale === "ko"
            ? `${part("month").padStart(2, "0")}.${part("day").padStart(2, "0")} ${time}`
            : locale === "ja"
              ? `${part("month")}月${part("day")}日 ${time}`
              : `${part("month")} ${part("day")}, ${time}`;
    return { label, dateTime: date.toISOString() };
}

/** 베스트 기록의 달성 날짜를 만듭니다. 올해면 월과 일을, 지난해 것은 연도까지 적고 시각은 두지 않습니다. */
export function formatProfileRecordDate(
    source: string | null,
    locale: Locale,
    now = new Date()
) {
    const time = formatProfilePlayTime(source, locale);
    if (!time?.dateTime) return time;
    const date = new Date(time.dateTime);
    const year = (value: Date) =>
        new Intl.DateTimeFormat("en", {
            timeZone: "Asia/Seoul",
            year: "numeric",
        }).format(value);
    if (locale === "ko") {
        const parts = new Intl.DateTimeFormat("ko-KR", {
            timeZone: "Asia/Seoul",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).formatToParts(date);
        const part = (type: Intl.DateTimeFormatPartTypes) =>
            parts.find((value) => value.type === type)?.value ?? "";
        const monthDay = `${part("month")}.${part("day")}`;
        return {
            dateTime: time.dateTime,
            label:
                year(date) === year(now)
                    ? monthDay
                    : `${part("year")}.${monthDay}`,
        };
    }
    return {
        dateTime: time.dateTime,
        label: new Intl.DateTimeFormat(locale, {
            timeZone: "Asia/Seoul",
            year: year(date) === year(now) ? undefined : "numeric",
            month: locale === "en" ? "short" : "numeric",
            day: "numeric",
        }).format(date),
    };
}
