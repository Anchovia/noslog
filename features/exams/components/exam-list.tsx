"use client";

import { ChevronRight, Lock } from "lucide-react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import MusicJacket from "@/components/music/music-jacket";
import IntentLink from "@/components/ui/intent-link";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import { getExamStatus } from "@/features/exams/components/exam-status";
import { getExamIdentity } from "@/features/exams/exam-identity";
import type {
    ExamDashboardItem,
    ExamMode,
} from "@/features/exams/types/exam-dashboard";

const MODES: { mode: ExamMode; title: string }[] = [
    { mode: "basic", title: "BASIC" },
    { mode: "recital", title: "RECITAL" },
    { mode: "event", title: "EVENT" },
];

export default function ExamList({
    exams,
    isAuthenticated,
}: {
    exams: ExamDashboardItem[];
    isAuthenticated: boolean;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    return (
        <div className="nl-exam-list">
            {MODES.map(({ mode, title }) => {
                const items = exams
                    .filter((exam) => exam.mode === mode)
                    .sort(
                        (a, b) => (b.grade ?? 0) - (a.grade ?? 0) || a.id - b.id
                    );
                if (!items.length) return null;
                return (
                    <section key={mode} className="nl-exam-list__group">
                        <h2 className="nl-section-title">{title}</h2>
                        <ul className="nl-exam-list__grid">
                            {items.map((exam) => {
                                const identity = getExamIdentity(exam, t);
                                const kind = getExamStatus(
                                    exam,
                                    isAuthenticated
                                );
                                const covers =
                                    mode === "event"
                                        ? []
                                        : exam.stages
                                              .slice(0, 3)
                                              .map((stage) => stage.musicIndex);
                                const cover =
                                    mode === "event"
                                        ? (exam.rewards.find(
                                              (reward) => reward.musicIndex
                                          )?.musicIndex ??
                                          exam.stages.at(-1)?.musicIndex ??
                                          null)
                                        : null;
                                return (
                                    <li key={exam.id}>
                                        <IntentLink
                                            href={href(`/exams/${exam.slug}`)}
                                            className="nl-exam-tile"
                                            data-kind={kind ?? undefined}
                                            data-event={cover ? "" : undefined}
                                            data-split={
                                                covers.length ? "" : undefined
                                            }
                                        >
                                            {covers.length ? (
                                                <span className="nl-exam-tile__cover nl-exam-tile__cover--split">
                                                    {covers.map(
                                                        (index, order) => (
                                                            <MusicJacket
                                                                key={`${order}-${index}`}
                                                                appearance="foundation"
                                                                index={index}
                                                                background={
                                                                    null
                                                                }
                                                                title={
                                                                    identity.title
                                                                }
                                                                className="nl-exam-tile__piece"
                                                                fallback={
                                                                    <span />
                                                                }
                                                            />
                                                        )
                                                    )}
                                                </span>
                                            ) : null}
                                            {cover ? (
                                                <MusicJacket
                                                    appearance="foundation"
                                                    index={cover}
                                                    background={null}
                                                    title={identity.title}
                                                    className="nl-exam-tile__cover"
                                                    fallback={<span />}
                                                />
                                            ) : null}
                                            <span className="nl-exam-tile__head">
                                                <span className="nl-entity-title">
                                                    {identity.title}
                                                </span>
                                                {mode === "event" ? (
                                                    <ChevronRight aria-hidden />
                                                ) : (
                                                    <span className="nl-exam-tile__state">
                                                        {kind ===
                                                        "insufficient" ? (
                                                            <Lock
                                                                aria-label={t(
                                                                    "exams.insufficient"
                                                                )}
                                                            />
                                                        ) : null}
                                                        <ChevronRight
                                                            aria-hidden
                                                        />
                                                    </span>
                                                )}
                                            </span>
                                            {mode === "event" ? null : kind ===
                                              "passed" ? (
                                                // eslint-disable-next-line @next/next/no-img-element -- 정적 SVG 도장이라 next/image 최적화가 필요 없습니다
                                                <img
                                                    src="/images/exams/cleared-stamp.svg"
                                                    alt={t(
                                                        "exams.status.completed"
                                                    )}
                                                    className="nl-exam-tile__stamp"
                                                />
                                            ) : (
                                                <span
                                                    className="nl-exam-tile__stamp nl-exam-tile__stamp--empty"
                                                    aria-hidden
                                                />
                                            )}
                                        </IntentLink>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}

// 구역마다 지금 열린 검정 수는 어림입니다. 실제도 마지막 줄이 덜 차므로 열 수의 배수로 맞추지 않습니다.
const SKELETON_TILES: Record<ExamMode, number> = {
    basic: 10,
    recital: 10,
    event: 8,
};

export function ExamListSkeleton() {
    const t = useTranslations();
    return (
        <div className="nl-exam-list" aria-busy="true">
            <LoadingStatus label={t("common.loading")} />
            {MODES.map(({ mode, title }) => (
                <section key={mode} className="nl-exam-list__group">
                    <h2 className="nl-section-title">{title}</h2>
                    <ul className="nl-exam-list__grid" aria-hidden="true">
                        {Array.from(
                            { length: SKELETON_TILES[mode] },
                            (_, index) => (
                                <li key={index}>
                                    <div className="nl-exam-tile">
                                        <span className="nl-exam-tile__head">
                                            <SkeletonText
                                                className="nl-entity-title"
                                                width="l"
                                            />
                                        </span>
                                    </div>
                                </li>
                            )
                        )}
                    </ul>
                </section>
            ))}
        </div>
    );
}
