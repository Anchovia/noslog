"use client";

import { useId, useState } from "react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import type { ChartScorePlayer } from "@/features/music/schemas/chart-ranking-schema";
import type { ChartDetail } from "@/features/music/types/music-detail";
import { readTokenPixels } from "@/lib/design-tokens";
import useElementWidth from "@/lib/hooks/use-element-width";
import { scoreTone } from "@/lib/music/score-tone";

import ScorePins from "./score-pins";

const MAX = 1_000_000;
/** 990k 라벨(끝 정렬, 4 띄움)과 Pianist 라벨(끝 정렬)이 겹치지 않는 최소 간격입니다. */
const LABEL_GAP = 36;

/** 가로 점수 축의 왼쪽 끝입니다. 기본은 925k이고(폰 폭은 Pianist 라벨이 들어가게 990k로 좁힙니다) 하위 5% 점수가 더 낮으면 거기까지 내립니다. */
export function scoreDomainMin(scores: number[], plotWidth: number) {
    const base =
        plotWidth >= 300
            ? 925_000
            : MAX - Math.ceil((plotWidth * 250) / 5_000) * 5_000;
    if (!scores.length) return base;
    const sorted = [...scores].sort((a, b) => b - a);
    const low = sorted[Math.floor(0.95 * (sorted.length - 1))];
    return Math.min(base, Math.floor(low / 5_000) * 5_000);
}

/**
 * 점수 자 위의 참가자입니다. 가로 점수(왼쪽 낮음, 오른쪽 Pianist) 위에 참가자를 점으로 찍고,
 * 그중 사진 핀(참가자 30명 이하면 모두, 넘으면 상위 3명과 나)을 선 위에 한 줄로 세웁니다. 높이는 아무 뜻도 없습니다.
 * 분포(세로축)는 인원이 적을 때 없는 봉우리를 그려 쓰지 않습니다. 스크린 리더에는 구간별 인원 표를 줍니다.
 */
export default function ScoreScatter({
    scores,
    distribution,
    players = [],
    meId = null,
    onShowPlayer,
}: {
    scores: number[];
    distribution: ChartDetail["scoreDistribution"];
    /** 점수 자 위 사진 핀입니다(참가자 30명 이하면 모두, 넘으면 상위 3명과 나) */
    players?: ChartScorePlayer[];
    meId?: number | null;
    onShowPlayer?: (player: ChartScorePlayer) => void;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const id = useId();
    const pianistGradient = `${id.replace(/:/g, "")}-pianist`;
    const pianistFill = { fill: `url(#${pianistGradient})` };
    const { ref, width } = useElementWidth<HTMLDivElement>();
    // SVG 좌표는 CSS 변수를 못 읽어 간격 토큰을 그 자리 요소에서 잽니다.
    const [plot, setPlot] = useState<HTMLDivElement | null>(null);
    const labelGap = plot ? readTokenPixels(plot, "--nl-spacing-8") : 0;
    const labelNudge = plot ? readTokenPixels(plot, "--nl-spacing-4") : 0;
    const pinInset = plot ? readTokenPixels(plot, "--nl-spacing-16") : 0;
    // 점수 자(가로선)의 y는 핀 줄 48(나 핀 32 + 꼬리 + +N)이고, 높이는 핀 줄 + 자 + 라벨 8 + 라벨 줄 16입니다.
    // 라벨은 라틴 숫자(950k, Pianist)라 언어별 detail 줄 높이(CJK 18)를 따르지 않습니다.
    const axis = plot ? readTokenPixels(plot, "--nl-spacing-48") : 0;
    const labelLine = plot
        ? readTokenPixels(plot, "--nl-type-line-height-16")
        : 0;
    const height = axis + labelGap + labelLine;
    // 라벨은 줄 가운데에 둡니다(dominantBaseline central)
    const labelMiddle = axis + labelGap + labelLine / 2;
    const min = scoreDomainMin(scores, width);
    const x = (score: number) =>
        ((Math.max(min, Math.min(MAX, score)) - min) / (MAX - min)) * width;
    const highSkill = distribution.reduce((sum, band) => sum + band.count, 0);
    const description = t("ranking.highSkill", {
        count: highSkill.toLocaleString(locale),
    });
    const myScore =
        players.find((player) => player.user_id === meId)?.score ?? null;
    const tight = x(MAX) - x(990_000) < LABEL_GAP;
    const guides = [
        { value: 950_000, label: "950k", anchor: "middle", dx: 0, goal: "s" },
        // 폭이 좁아 Pianist 라벨과 겹치면 990k 라벨은 뺍니다.
        {
            value: 990_000,
            label: tight ? "" : "990k",
            anchor: "end",
            dx: -labelNudge,
            goal: "990k",
        },
        { value: MAX, label: "Pianist", anchor: "end", dx: 0, goal: "pianist" },
    ] as const;
    return (
        <figure
            className="nl-score-scatter"
            aria-label={`${t("music.info.scoreDistribution")} · ${description}`}
        >
            <div
                ref={(node) => {
                    ref(node);
                    setPlot(node);
                }}
                className="nl-score-scatter__plot"
            >
                {width ? (
                    <svg
                        width="100%"
                        height={height}
                        className="nl-score-scatter__svg"
                        aria-hidden
                    >
                        <defs>
                            <linearGradient id={pianistGradient}>
                                <stop
                                    offset="0"
                                    style={{
                                        stopColor:
                                            "var(--nl-score-goal-pianist-1)",
                                    }}
                                />
                                <stop
                                    offset="0.5"
                                    style={{
                                        stopColor:
                                            "var(--nl-score-goal-pianist-2)",
                                    }}
                                />
                                <stop
                                    offset="1"
                                    style={{
                                        stopColor:
                                            "var(--nl-score-goal-pianist-3)",
                                    }}
                                />
                            </linearGradient>
                        </defs>
                        <line
                            x1={0}
                            x2={width}
                            y1={axis}
                            y2={axis}
                            className="nl-score-scatter__axis"
                        />
                        {/* 참가자 한 명은 점 하나입니다. 핀으로 묶인 사람도 여기에는 남습니다. 색은 순위표 점수 글자와 같은 scoreTone입니다. */}
                        {scores.map((score, index) => (
                            <circle
                                key={`${score}-${index}`}
                                cx={x(score)}
                                cy={axis}
                                r={score === myScore ? 4 : 3}
                                className="nl-score-scatter__dot"
                                data-me={score === myScore ? "" : undefined}
                                data-tone={scoreTone(score)}
                                style={
                                    scoreTone(score) === "pianist"
                                        ? pianistFill
                                        : undefined
                                }
                            />
                        ))}
                        {guides
                            .filter(
                                (guide) => guide.value >= min && guide.label
                            )
                            .map((guide) => (
                                <text
                                    key={guide.value}
                                    x={x(guide.value) + guide.dx}
                                    y={labelMiddle}
                                    dominantBaseline="central"
                                    className="nl-score-scatter__label"
                                    data-goal={guide.goal}
                                    style={
                                        guide.goal === "pianist"
                                            ? pianistFill
                                            : undefined
                                    }
                                    textAnchor={guide.anchor}
                                >
                                    {guide.label}
                                </text>
                            ))}
                    </svg>
                ) : null}
                {width && players.length && onShowPlayer ? (
                    <ScorePins
                        players={players}
                        meId={meId}
                        x={x}
                        y={axis}
                        width={width}
                        inset={pinInset}
                        onShowPlayer={onShowPlayer}
                    />
                ) : null}
            </div>
            <p className="sr-only" id={id}>
                {description}
            </p>
            <table className="sr-only" aria-describedby={id}>
                <caption>{t("ranking.scoreScatter")}</caption>
                <thead>
                    <tr>
                        <th scope="col">{t("ranking.scoreBand")}</th>
                        <th scope="col">{t("ranking.playerCount")}</th>
                    </tr>
                </thead>
                <tbody>
                    {distribution.map((band) => (
                        <tr key={band.key}>
                            <th scope="row">{band.label}</th>
                            <td className="nl-score-distribution__count">
                                {band.count.toLocaleString(locale)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </figure>
    );
}
