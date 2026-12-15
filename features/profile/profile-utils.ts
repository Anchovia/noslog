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

    return new Intl.DateTimeFormat(
        locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "ko-KR",
        {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            timeZone,
        }
    )
        .format(date)
        .replaceAll(". ", ".")
        .replace(/\.$/, "");
}

export function getProfileCountryCode(country: string) {
    if (country === "ko-KR") return "KR";
    if (country === "ja-JP") return "JP";
    return country.split("-").at(-1)?.toUpperCase() || "GLO";
}
