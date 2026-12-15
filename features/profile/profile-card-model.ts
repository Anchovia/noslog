import type {
    ProfileMode,
    ProfileUser,
} from "@/features/profile/types/profile";
import { normalizeStoredGrade } from "@/lib/music/stored-grade";

export function getProfileCardMode(user: ProfileUser, mode: ProfileMode) {
    const grade = normalizeStoredGrade(
        mode === "recital" ? user.grade_recital : user.grade_basic
    );
    return {
        label: mode === "recital" ? "Recital" : "Basic",
        grade,
        globalRank: mode === "recital" ? user.rank_recital : user.rank_basic,
        countryRank:
            mode === "recital"
                ? user.rank_recital_country
                : user.rank_basic_country,
    };
}

/**
 * 카드의 FC 수는 FC 램프와 Pianist를 더한 값입니다. Pianist도 풀 콤보라서 P 1000, FC 100처럼 FC가 P보다 적게 보이지 않게 합니다.
 * 동기화는 score_f에 FC 램프(fc_type 2)만, score_p에 P 랭크(= Pianist 램프 fc_type 3)를 따로 셉니다.
 */
export function getProfileCardFullComboCount(user: ProfileUser) {
    return (user.score_f ?? 0) + (user.score_p ?? 0);
}

export function getProfileCardInitial(name: string, locale: string) {
    for (const { segment } of new Intl.Segmenter(locale, {
        granularity: "grapheme",
    }).segment(name)) {
        if (/\p{L}/u.test(segment)) return segment.toLocaleUpperCase(locale);
    }
    return "N";
}
