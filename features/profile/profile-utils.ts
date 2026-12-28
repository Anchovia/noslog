/** Discord 말풍선 값입니다. `닉네임 @사용자명` 꼴이고, 닉네임이 없거나 사용자명과 같으면 `@사용자명`만 씁니다. */
export function formatDiscordIdentity(
    name: string | null | undefined,
    username: string | null | undefined
) {
    const tag = username ? `@${username}` : "";
    return [name && name !== username ? name : "", tag]
        .filter(Boolean)
        .join(" ");
}

const profileDateFormatters = new Map<string, Intl.DateTimeFormat>();

/**
 * 플레이 달력은 칸마다 날짜를 만들어 시간대를 정한 형식기는 다시 씁니다.
 * 시간대가 없으면 실행 환경의 지금 시간대를 따라야 해서 매번 만듭니다.
 */
function profileDateFormatter(locale: string, timeZone: string | undefined) {
    const key = `${locale}:${timeZone}`;
    const cached = timeZone ? profileDateFormatters.get(key) : undefined;
    if (cached) return cached;
    const formatter = new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone,
    });
    if (timeZone) profileDateFormatters.set(key, formatter);
    return formatter;
}

export function formatProfileDate(
    value: string | null,
    locale: "ko" | "ja" | "en" = "ko",
    emptyLabel = "기록 없음",
    timeZone?: string
) {
    if (!value) return emptyLabel;

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return value.split(" ")[0].replaceAll("-", ".");
    }

    return profileDateFormatter(
        locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "ko-KR",
        timeZone
    )
        .format(date)
        .replaceAll(". ", ".")
        .replace(/\.$/, "");
}

/** 의견과 댓글의 작성일입니다. 한국 날짜의 월과 일만 언어에 맞춰 씁니다. */
export function formatSeoulMonthDay(value: string, locale: "ko" | "ja" | "en") {
    return locale === "ko"
        ? formatProfileDate(value, "ko", "", "Asia/Seoul").slice(5)
        : new Date(value).toLocaleDateString(locale, {
              month: "numeric",
              day: "numeric",
              timeZone: "Asia/Seoul",
          });
}

export function getProfileCountryCode(country: string) {
    if (country === "ko-KR") return "KR";
    if (country === "ja-JP") return "JP";
    return country.split("-").at(-1)?.toUpperCase() || "GLO";
}
