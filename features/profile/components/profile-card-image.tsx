/* eslint-disable @next/next/no-img-element -- 프로필 카드는 ImageResponse로 그리는 이미지라 next/image를 쓸 수 없습니다 */
import {
    type ExamGradeMode,
    type ExamTier,
    getExamTier,
    isExamGrade,
} from "@/features/exams/exam-grades";
import {
    PROFILE_CARD_DARK_HEX,
    PROFILE_CARD_PIANIST_TEXT,
    profileCardAlpha,
} from "@/features/profile/profile-card-colors";
import { profileCardGlobe } from "@/features/profile/profile-card-globe";
import {
    getProfileCardFullComboCount,
    getProfileCardInitial,
    getProfileCardMode,
} from "@/features/profile/profile-card-model";
import {
    formatProfileDate,
    getProfileCountryCode,
} from "@/features/profile/profile-utils";
import type {
    ProfileMode,
    ProfileUser,
} from "@/features/profile/types/profile";
import { TOKEN_VALUES } from "@/lib/design-token-values";
import { formatToComma } from "@/lib/format-number";
import { createTranslator, getMessages } from "@/lib/i18n/messages";
import type { Locale } from "@/lib/i18n/routing";
import { BrandMarkImage } from "@/lib/metadata/brand-image";
import type { StatTone } from "@/lib/music/score-tone";
import {
    EXAM_TIER_DARK_HEX,
    gradeBandTone,
    rankTone,
    STAT_TONE_DARK_HEX,
} from "@/lib/music/score-tone";

// 프로필 카드는 고정 크기로 생성하는 이미지라 일반 UI가 아닙니다. ImageResponse는
// 인라인 스타일만 쓰고 전역 CSS를 쓸 수 없으므로 색은 토큰 다크 값(PROFILE_CARD_DARK_HEX, 테스트로 대조합니다)을 씁니다.
const {
    ink,
    gold,
    divider,
    subdued,
    flagBorder,
    emptySurface,
    fullCombo,
    s: goalS,
} = PROFILE_CARD_DARK_HEX;
const { spacing: space, typeSize, weight, stroke } = TOKEN_VALUES;
// 값 색(Grd 구간, 순위)은 화면과 같은 규칙을 따르되 카드는 이미지라 다크 값을 씁니다.
const toneHex = (tone: StatTone | undefined) =>
    (tone && STAT_TONE_DARK_HEX[tone]) ?? ink;
function CountryFlag({
    source,
    width,
    height,
}: {
    source: string | null;
    width: number;
    height: number;
}) {
    return source ? (
        <img
            src={source}
            alt=""
            width={width}
            height={height}
            style={{
                width,
                height,
                border: `${stroke.default}px solid ${flagBorder}`,
                borderRadius: 2,
                objectFit: "cover",
            }}
        />
    ) : (
        <img src={profileCardGlobe} width={height} height={height} alt="" />
    );
}
function Divider() {
    return (
        <div
            style={{
                width: stroke.default,
                height: 26,
                background: divider,
                flexShrink: 0,
            }}
        />
    );
}

// 검정 명판은 UI ExamBadge의 카드 배율(2배) 원시값 판입니다. 카드 면이 그라디언트라
// Recital의 파인 모서리는 원판으로 덮지 않고 면을 조각으로 나눠 모서리를 비워 둡니다.
// 금속과 속 색은 토큰 다크 값(EXAM_TIER_DARK_HEX)을 쓰고 테스트가 tokens/colors.css와 대조합니다.
const examPlates: Record<ExamTier, { metal: string; fill: string | null }> = {
    low: { metal: EXAM_TIER_DARK_HEX.low, fill: null },
    mid: { metal: EXAM_TIER_DARK_HEX.mid, fill: null },
    high: { metal: EXAM_TIER_DARK_HEX.high, fill: null },
    top: { metal: EXAM_TIER_DARK_HEX.top, fill: EXAM_TIER_DARK_HEX.ground },
    peak: {
        metal: EXAM_TIER_DARK_HEX.peak,
        fill: EXAM_TIER_DARK_HEX.ground,
    },
};
const plateLine = 2;
const plateInset = 4;
const plateArc = 8;
type Corner = "tl" | "tr" | "bl" | "br";
const corners: Corner[] = ["tl", "tr", "bl", "br"];
// 왼쪽 위 기준 좌표를 모서리마다 뒤집습니다. 한 축만 뒤집으면 호의 방향도 바뀝니다.
function cornerSvg(
    key: string,
    corner: Corner,
    size: number,
    draw: (
        point: (x: number, y: number) => string,
        sweep: (base: 0 | 1) => number
    ) => string,
    paint: { fill?: string; stroke?: string }
) {
    const flipX = corner.endsWith("r");
    const flipY = corner.startsWith("b");
    const point = (x: number, y: number) =>
        `${flipX ? size - x : x} ${flipY ? size - y : y}`;
    const sweep = (base: 0 | 1) => (flipX !== flipY ? 1 - base : base);
    return (
        <svg
            key={key}
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            style={{
                position: "absolute",
                [flipX ? "right" : "left"]: 0,
                [flipY ? "bottom" : "top"]: 0,
            }}
        >
            <path
                d={draw(point, sweep)}
                fill={paint.fill ?? "none"}
                stroke={paint.stroke ?? "none"}
                strokeWidth={plateLine}
            />
        </svg>
    );
}
function CardExamPlate({
    mode,
    grade,
    label,
}: {
    mode: ExamGradeMode;
    grade: number;
    label: string;
}) {
    const tier = getExamTier(grade);
    const { metal, fill } = examPlates[tier];
    const rule = tier === "high" || tier === "top" || tier === "peak";
    const concave = mode === "recital";
    const outerArc = plateArc - plateLine / 2;
    const outerEnd = Math.sqrt(outerArc ** 2 - 1);
    const innerArc = plateArc + plateInset - plateLine / 2;
    const innerEnd = Math.sqrt(innerArc ** 2 - (plateInset + 1) ** 2);
    const innerStart = plateArc + plateInset - plateLine;
    // 조각은 key가 붙은 배열로 넘깁니다. ImageResponse는 Fragment를 크기 없는
    // 상자로 감싸므로 그 안의 절대 배치 조각이 명판이 아니라 그 상자를 기준으로 놓였습니다.
    const layers: ReturnType<typeof cornerSvg>[] = [];
    const bar = (key: string, style: Record<string, number | string>) =>
        layers.push(
            <div key={key} style={{ position: "absolute", ...style }} />
        );
    const arcs = (
        key: string,
        size: number,
        draw: Parameters<typeof cornerSvg>[3],
        paint: Parameters<typeof cornerSvg>[4]
    ) => {
        for (const corner of corners)
            layers.push(
                cornerSvg(`${key}-${corner}`, corner, size, draw, paint)
            );
    };
    if (concave && fill) {
        bar("fill-x", {
            left: plateArc,
            right: plateArc,
            top: 0,
            bottom: 0,
            background: fill,
        });
        bar("fill-y", {
            left: 0,
            right: 0,
            top: plateArc,
            bottom: plateArc,
            background: fill,
        });
        arcs(
            "fill",
            plateArc,
            (p, s) =>
                `M ${p(0, outerArc)} A ${outerArc} ${outerArc} 0 0 ${s(0)} ${p(outerArc, 0)} L ${p(plateArc, 0)} L ${p(plateArc, plateArc)} L ${p(0, plateArc)} Z`,
            { fill }
        );
    }
    if (rule && !concave)
        bar("inner", {
            top: plateInset - plateLine,
            left: plateInset - plateLine,
            right: plateInset - plateLine,
            bottom: plateInset - plateLine,
            border: `${plateLine}px solid ${metal}`,
        });
    if (rule && concave) {
        bar("inner-top", {
            top: plateInset,
            left: innerStart,
            right: innerStart,
            height: plateLine,
            background: metal,
        });
        bar("inner-bottom", {
            bottom: plateInset,
            left: innerStart,
            right: innerStart,
            height: plateLine,
            background: metal,
        });
        bar("inner-left", {
            left: plateInset,
            top: innerStart,
            bottom: innerStart,
            width: plateLine,
            background: metal,
        });
        bar("inner-right", {
            right: plateInset,
            top: innerStart,
            bottom: innerStart,
            width: plateLine,
            background: metal,
        });
        arcs(
            "inner",
            plateArc + plateInset,
            (p, s) =>
                `M ${p(innerEnd, plateInset + 1)} A ${innerArc} ${innerArc} 0 0 ${s(1)} ${p(plateInset + 1, innerEnd)}`,
            { stroke: metal }
        );
    }
    if (concave) {
        const edge = plateArc - plateLine;
        bar("outer-top", {
            top: 0,
            left: edge,
            right: edge,
            height: plateLine,
            background: metal,
        });
        bar("outer-bottom", {
            bottom: 0,
            left: edge,
            right: edge,
            height: plateLine,
            background: metal,
        });
        bar("outer-left", {
            left: 0,
            top: edge,
            bottom: edge,
            width: plateLine,
            background: metal,
        });
        bar("outer-right", {
            right: 0,
            top: edge,
            bottom: edge,
            width: plateLine,
            background: metal,
        });
        arcs(
            "outer",
            plateArc,
            (p, s) =>
                `M ${p(outerEnd, 1)} A ${outerArc} ${outerArc} 0 0 ${s(1)} ${p(1, outerEnd)}`,
            { stroke: metal }
        );
    }
    return (
        <div
            style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: space[8],
                height: 44,
                padding: `0 ${space[16]}px`,
                fontSize: typeSize[24],
                // ImageResponse는 undefined 스타일 값을 문자열로 바꾸다 던집니다.
                ...(!concave && fill ? { background: fill } : {}),
                ...(concave ? {} : { border: `${plateLine}px solid ${metal}` }),
            }}
        >
            {layers}
            <span style={{ color: tier === "peak" ? metal : subdued }}>
                {mode === "basic" ? "BASIC" : "RECITAL"}
            </span>
            <div
                style={{
                    position: "relative",
                    display: "flex",
                    width: plateLine,
                    height: 22,
                    background: metal,
                }}
            >
                {tier === "peak" ? (
                    <svg
                        width={12}
                        height={12}
                        viewBox="0 0 12 12"
                        style={{ position: "absolute", left: -5, top: 5 }}
                    >
                        <path d="M 6 0 L 12 6 L 6 12 L 0 6 Z" fill={metal} />
                    </svg>
                ) : null}
            </div>
            <span
                style={{
                    color: tier === "low" ? ink : metal,
                    fontWeight: weight.bold,
                }}
            >
                {label}
            </span>
        </div>
    );
}

export default function ProfileCardImage({
    user,
    mode,
    locale,
    avatar,
    flag,
    profileUrl,
}: {
    user: ProfileUser;
    mode: ProfileMode;
    locale: Locale;
    avatar: string | null;
    flag: string | null;
    profileUrl: string;
}) {
    const t = createTranslator(getMessages(locale));
    const data = getProfileCardMode(user, mode);
    const name = user.username || t("common.unnamedUser");
    const country = getProfileCountryCode(user.country);
    const exams = (
        [
            { mode: "basic", grade: user.exam_basic },
            { mode: "recital", grade: user.exam_recital },
        ] as const
    ).flatMap(({ mode, grade }) =>
        isExamGrade(grade) ? [{ mode, grade }] : []
    );
    return (
        <div
            style={{
                display: "flex",
                position: "relative",
                width: 1200,
                height: 630,
                overflow: "hidden",
                borderRadius: 24,
                color: ink,
                fontFamily: "Pretendard JP",
                fontWeight: weight.regular,
                backgroundImage:
                    "linear-gradient(152.300527deg, #1a1a26 0%, #0b0b10 42.857%, #241b0c 71.429%)",
            }}
        >
            <div
                style={{
                    position: "absolute",
                    inset: 0,
                    backgroundImage: `linear-gradient(207.699473deg, ${profileCardAlpha(gold, 0.05)} 16.667%, ${profileCardAlpha(gold, 0)} 20.833%)`,
                }}
            />
            <div
                style={{
                    position: "absolute",
                    width: 1600,
                    height: 140,
                    left: -303,
                    top: 560,
                    transform: "rotate(18deg)",
                    transformOrigin: "top left",
                    background: profileCardAlpha(gold, 0.05),
                }}
            />
            <div
                style={{
                    position: "absolute",
                    left: 600,
                    top: -520,
                    width: 1040,
                    height: 1040,
                    borderRadius: "50%",
                    border: `${stroke.default}px solid ${profileCardAlpha(gold, 0.12)}`,
                }}
            />
            <div
                style={{
                    position: "absolute",
                    left: 760,
                    top: -360,
                    width: 720,
                    height: 720,
                    borderRadius: "50%",
                    border: `${stroke.strong}px solid ${profileCardAlpha(gold, 0.24)}`,
                }}
            />
            <div
                style={{
                    display: "flex",
                    position: "absolute",
                    left: space[64],
                    top: 54,
                    width: 1072,
                    height: 132,
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: space[24],
                }}
            >
                <div
                    style={{
                        display: "flex",
                        gap: 28,
                        alignItems: "center",
                        minWidth: 0,
                        flex: 1,
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            width: 132,
                            height: 132,
                            flexShrink: 0,
                            borderRadius: "50%",
                            border: `5px solid ${gold}`,
                            background: emptySurface,
                            overflow: "hidden",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 42,
                            fontWeight: weight.bold,
                            color: subdued,
                        }}
                    >
                        {avatar ? (
                            <img
                                src={avatar}
                                alt=""
                                width={122}
                                height={122}
                                style={{
                                    width: 122,
                                    height: 122,
                                    objectFit: "cover",
                                }}
                            />
                        ) : (
                            getProfileCardInitial(name, locale)
                        )}
                    </div>
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 10,
                            minWidth: 0,
                            flex: 1,
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 14,
                                minWidth: 0,
                            }}
                        >
                            <CountryFlag source={flag} width={32} height={22} />
                            <span
                                style={{
                                    minWidth: 0,
                                    maxWidth: 500,
                                    flexShrink: 1,
                                    fontSize: 46,
                                    fontWeight: weight.bold,
                                    overflow: "hidden",
                                    whiteSpace: "nowrap",
                                    textOverflow: "ellipsis",
                                }}
                            >
                                {name}
                            </span>
                        </div>
                        <span style={{ color: subdued, fontSize: 22 }}>
                            {data.label} ·{" "}
                            {t("profile.asOf", {
                                date: formatProfileDate(
                                    user.hide_play_activity
                                        ? null
                                        : user.last_played_at,
                                    locale,
                                    t("profile.noRecord")
                                ),
                            })}
                        </span>
                    </div>
                </div>
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: space[16],
                        flexShrink: 0,
                    }}
                >
                    {/* 앱 아이콘과 같은 고양이 원(원은 identity-mark이고 이미지 기본값입니다)과 글자 NosLog를 둡니다. */}
                    <BrandMarkImage size={54} />
                    <span
                        style={{
                            fontSize: typeSize[24],
                            fontWeight: weight.bold,
                        }}
                    >
                        NosLog
                    </span>
                </div>
            </div>
            <div
                style={{
                    display: "flex",
                    position: "absolute",
                    left: space[64],
                    top: 258,
                    alignItems: "flex-end",
                    gap: 54,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: space[8],
                    }}
                >
                    <span
                        style={{
                            color: subdued,
                            fontSize: 18,
                            lineHeight: "23px",
                            letterSpacing: 3,
                            textTransform: "uppercase",
                        }}
                    >
                        {t("rankings.metric.grade")}
                    </span>
                    <span
                        style={{
                            ...(data.grade &&
                            gradeBandTone(data.grade) === "grade-5"
                                ? PROFILE_CARD_PIANIST_TEXT
                                : {
                                      color: data.grade
                                          ? toneHex(gradeBandTone(data.grade))
                                          : subdued,
                                  }),
                            fontSize: data.grade ? 120 : 54,
                            lineHeight: data.grade ? "156px" : "70px",
                            fontWeight: weight.bold,
                        }}
                    >
                        {data.grade ? formatToComma(data.grade) : "-"}
                    </span>
                </div>
                <div
                    style={{
                        width: stroke.default,
                        height: 92,
                        background: divider,
                    }}
                />
                <div style={{ display: "flex", gap: 62 }}>
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: space[8],
                        }}
                    >
                        <span
                            style={{
                                color: subdued,
                                fontSize: 19,
                                lineHeight: "29px",
                            }}
                        >
                            {t("profile.globalRank")}
                        </span>
                        <span
                            style={{
                                fontSize: 54,
                                fontWeight: weight.bold,
                                lineHeight: "70px",
                                color: toneHex(rankTone(data.globalRank)),
                            }}
                        >
                            {data.globalRank
                                ? `#${formatToComma(data.globalRank)}`
                                : "-"}
                        </span>
                    </div>
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: space[8],
                        }}
                    >
                        <span
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: space[8],
                                color: subdued,
                                fontSize: 19,
                                lineHeight: "29px",
                            }}
                        >
                            <CountryFlag source={flag} width={25} height={17} />
                            {t("profile.countryRank", { country })}
                        </span>
                        <span
                            style={{
                                fontSize: 54,
                                fontWeight: weight.bold,
                                lineHeight: "70px",
                                color: toneHex(rankTone(data.countryRank)),
                            }}
                        >
                            {data.countryRank
                                ? `#${formatToComma(data.countryRank)}`
                                : "-"}
                        </span>
                    </div>
                </div>
            </div>
            <div
                style={{
                    display: "flex",
                    position: "absolute",
                    left: space[64],
                    top: 522,
                    width: 1072,
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: space[24],
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: space[24],
                    }}
                >
                    {[
                        { label: "P", value: user.score_p, color: null },
                        {
                            label: "FC",
                            value: getProfileCardFullComboCount(user),
                            color: fullCombo,
                        },
                        { label: "S", value: user.score_s, color: goalS },
                    ].map((item, index) => (
                        <div
                            key={item.label}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: space[24],
                            }}
                        >
                            {index ? <Divider /> : null}
                            <span
                                style={{
                                    display: "flex",
                                    gap: 10,
                                    fontSize: 26,
                                    fontWeight: weight.bold,
                                    whiteSpace: "nowrap",
                                }}
                            >
                                <span
                                    style={
                                        item.color
                                            ? { color: item.color }
                                            : PROFILE_CARD_PIANIST_TEXT
                                    }
                                >
                                    {item.label}
                                </span>
                                <span>{formatToComma(item.value)}</span>
                            </span>
                        </div>
                    ))}
                    {exams.map((exam) => (
                        <div
                            key={exam.mode}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: space[24],
                            }}
                        >
                            <Divider />
                            <CardExamPlate
                                mode={exam.mode}
                                grade={exam.grade}
                                label={t("rankings.examGrade", {
                                    exam: exam.grade,
                                })}
                            />
                        </div>
                    ))}
                </div>
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-end",
                        gap: space[4],
                        minWidth: 0,
                        flex: 1,
                        color: subdued,
                        fontSize: 18,
                    }}
                >
                    <span style={{ whiteSpace: "nowrap" }}>
                        {user.hide_play_count
                            ? t("profile.playCountPrivate")
                            : t("profile.playCount", {
                                  count: formatToComma(user.play_count),
                              })}
                    </span>
                    <span
                        style={{
                            maxWidth: "100%",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                        }}
                    >
                        {profileUrl.replace(/^https?:\/\//, "")}
                    </span>
                </div>
            </div>
        </div>
    );
}
