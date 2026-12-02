"use client";

import { ChevronRight, Lock } from "lucide-react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import MusicJacket from "@/components/music/music-jacket";
import IntentLink from "@/components/ui/intent-link";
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
    const locale = useLocale();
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
                                        >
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
                                            {mode === "event" ? (
                                                <span className="nl-exam-tile__head">
                                                    <span className="nl-entity-title">
                                                        {identity.title}
                                                    </span>
                                                    <ChevronRight aria-hidden />
                                                </span>
                                            ) : (
                                                <>
                                                    <span className="nl-exam-tile__head">
                                                        <span className="nl-section-title">
                                                            {String(
                                                                exam.grade ?? ""
                                                            ).padStart(2, "0")}
                                                        </span>
                                                        <span className="nl-exam-tile__state nl-control">
                                                            {kind ===
                                                            "passed" ? (
                                                                t(
                                                                    "exams.status.completed"
                                                                )
                                                            ) : kind ===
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
                                                    </span>
                                                    <span className="nl-exam-tile__name nl-metadata">
                                                        <span>
                                                            {identity.title}
                                                        </span>
                                                        <span>
                                                            {t(
                                                                "exams.tileMeta",
                                                                {
                                                                    count: exam
                                                                        .stages
                                                                        .length,
                                                                    grade: (
                                                                        exam.requiredGrade /
                                                                        100
                                                                    ).toLocaleString(
                                                                        locale,
                                                                        {
                                                                            minimumFractionDigits: 2,
                                                                            maximumFractionDigits: 2,
                                                                        }
                                                                    ),
                                                                }
                                                            )}
                                                        </span>
                                                    </span>
                                                </>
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
