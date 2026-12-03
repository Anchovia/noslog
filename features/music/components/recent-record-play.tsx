"use client";

import { X } from "lucide-react";
import Image from "next/image";
import { useMemo, useSyncExternalStore } from "react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import { judgementLabels } from "@/components/ui/judgement-marker";
import {
    rankAssetNames,
    rankDisplayName,
} from "@/features/music/music-detail-config";
import type { RecentChartPlay } from "@/features/music/types/music-detail";
import { formatProfileDate } from "@/features/profile/profile-utils";
import { scoreTone } from "@/lib/music/score-tone";

const COLUMNS = [
    "score",
    "sjust",
    "just",
    "good",
    "miss",
    "timing",
    "date",
] as const;
type Column = (typeof COLUMNS)[number];
const STORAGE_KEY = "noslog.recentPlayColumns";

/** 고른 열은 이 브라우저에만 기억한다 — 서버 · 읽지 못할 때(차단 · 옛 값)는 모두 보인다 */
const CHANGE_EVENT = "noslog:recent-columns";
function subscribe(callback: () => void) {
    window.addEventListener("storage", callback);
    window.addEventListener(CHANGE_EVENT, callback);
    return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener(CHANGE_EVENT, callback);
    };
}
function readStored() {
    try {
        return window.localStorage.getItem(STORAGE_KEY) ?? "";
    } catch {
        return "";
    }
}
function parseColumns(stored: string): Column[] {
    try {
        const parsed: unknown = stored ? JSON.parse(stored) : null;
        if (Array.isArray(parsed))
            return COLUMNS.filter((column) => parsed.includes(column));
    } catch {
        // 옛 값은 무시하고 모두 보인다
    }
    return [...COLUMNS];
}

export default function RecentRecordPlays({
    plays,
}: {
    plays: RecentChartPlay[];
}) {
    const locale = useLocale();
    const t = useTranslations();
    const stored = useSyncExternalStore(subscribe, readStored, () => "");
    const columns = useMemo(() => parseColumns(stored), [stored]);
    const toggle = (column: Column) => {
        const next = COLUMNS.filter((item) =>
            item === column ? !columns.includes(item) : columns.includes(item)
        );
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
            // 저장하지 못하면 이번에는 바뀌지 않는다
        }
        window.dispatchEvent(new Event(CHANGE_EVENT));
    };
    const labels: Record<Column, string> = {
        score: t("profile.column.score"),
        sjust: judgementLabels.sjust,
        just: judgementLabels.just,
        good: judgementLabels.good,
        miss: judgementLabels.miss,
        timing: t("music.trend.timing"),
        date: t("record.date"),
    };
    const count = (value: number | null) =>
        value === null ? "—" : value.toLocaleString(locale);
    const judgement = (play: RecentChartPlay, column: Column) =>
        ({
            sjust: play.judge_sjust,
            just: play.judge_just,
            good: play.judge_good,
            miss: play.judge_miss,
        })[column as "sjust" | "just" | "good" | "miss"] ?? null;
    return (
        <div className="nl-recent-plays">
            <div
                className="nl-recent-plays__columns"
                role="group"
                aria-label={t("music.record.pickColumns")}
            >
                <span className="nl-recent-plays__label nl-metadata nl-muted">
                    {t("music.record.pickColumns")}
                </span>
                {COLUMNS.map((column) => {
                    const on = columns.includes(column);
                    return (
                        <button
                            key={column}
                            type="button"
                            className="nl-recent-plays__chip nl-metadata"
                            aria-pressed={on}
                            onClick={() => toggle(column)}
                        >
                            {labels[column]}
                            {on ? <X aria-hidden /> : null}
                        </button>
                    );
                })}
            </div>
            <div className="nl-recent-plays__scroll">
                <table className="nl-recent-plays__table nl-control">
                    <thead>
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">{t("ranking.grade")}</th>
                            {COLUMNS.filter((column) =>
                                columns.includes(column)
                            ).map((column) => (
                                <th
                                    key={column}
                                    scope="col"
                                    data-column={column}
                                >
                                    {labels[column]}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {plays.map((play, index) => {
                            const rank =
                                rankAssetNames[play.rank.toUpperCase()];
                            const timing =
                                play.fast_count !== null &&
                                play.slow_count !== null
                                    ? play.fast_count - play.slow_count
                                    : null;
                            return (
                                <tr key={play.id} className="nl-recent-play">
                                    <td className="nl-muted">{index + 1}</td>
                                    <td>
                                        {rank ? (
                                            <Image
                                                src={`/grade/grade_${rank}.png`}
                                                alt={t(
                                                    "music.record.rankLabel",
                                                    {
                                                        rank: rankDisplayName(
                                                            play.rank
                                                        ),
                                                    }
                                                )}
                                                width={16}
                                                height={16}
                                            />
                                        ) : (
                                            rankDisplayName(play.rank)
                                        )}
                                    </td>
                                    {COLUMNS.filter((column) =>
                                        columns.includes(column)
                                    ).map((column) => {
                                        if (column === "score")
                                            return (
                                                <td
                                                    key={column}
                                                    className="nl-metric-value nl-toned"
                                                    data-tone={scoreTone(
                                                        play.score
                                                    )}
                                                >
                                                    {count(play.score)}
                                                </td>
                                            );
                                        if (column === "timing")
                                            return (
                                                <td
                                                    key={column}
                                                    className="nl-muted"
                                                    data-column={column}
                                                >
                                                    {timing === null
                                                        ? "—"
                                                        : timing === 0
                                                          ? t("record.balanced")
                                                          : `${timing > 0 ? "FAST" : "SLOW"} +${count(Math.abs(timing))}`}
                                                </td>
                                            );
                                        if (column === "date")
                                            return (
                                                <td
                                                    key={column}
                                                    className="nl-muted"
                                                    data-column={column}
                                                >
                                                    {formatProfileDate(
                                                        play.play_time,
                                                        locale
                                                    )}
                                                </td>
                                            );
                                        return (
                                            <td key={column}>
                                                {count(judgement(play, column))}
                                            </td>
                                        );
                                    })}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
