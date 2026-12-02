"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { loadExamPassers } from "@/app/(site)/exams/actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import Disclosure from "@/components/ui/disclosure";
import IntentLink from "@/components/ui/intent-link";
import { StatusMessage } from "@/components/ui/status-message";
import type { ExamPassers } from "@/features/exams/server/exam-passers-service";

const GRAPH_WIDTH = 320;
const GRAPH_HEIGHT = 110;

function stairPath(steps: ExamPassers["steps"]) {
    if (!steps.length) return "";
    const first = Date.parse(steps[0].date);
    const span = Math.max(1, Date.parse(steps[steps.length - 1].date) - first);
    const max = steps[steps.length - 1].count;
    const x = (date: string) =>
        ((Date.parse(date) - first) / span) * GRAPH_WIDTH;
    const y = (count: number) =>
        GRAPH_HEIGHT - 1 - (count / max) * (GRAPH_HEIGHT - 2);
    let path = `M0 ${GRAPH_HEIGHT - 1}`;
    let previous = 0;
    for (const step of steps) {
        path += ` H${x(step.date).toFixed(1)} V${y(previous).toFixed(1)} V${y(step.count).toFixed(1)}`;
        previous = step.count;
    }
    return `${path} H${GRAPH_WIDTH}`;
}

function PassersBox({ children }: { children: ReactNode }) {
    return <div className="nl-exam-side__box">{children}</div>;
}

export default function ExamPassersRail({
    examId,
    conditions,
    children,
}: {
    examId: number;
    conditions: ReactNode;
    children?: ReactNode;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const query = useQuery({
        queryKey: ["exam-passers", examId],
        queryFn: () => loadExamPassers(examId),
    });
    const day = new Intl.DateTimeFormat(locale, {
        month: "long",
        day: "numeric",
        timeZone: "Asia/Seoul",
    });
    const dayOf = (iso: string) => day.format(new Date(iso));
    const passers = query.data;
    const name = (username: string | null) =>
        username ?? t("common.unknownUser");
    return (
        <aside className="nl-exam-side" aria-label={t("exams.sideAria")}>
            <PassersBox>
                <Disclosure
                    row
                    open
                    title={
                        <span className="nl-entity-title">
                            {t("exams.conditions")}
                        </span>
                    }
                >
                    {conditions}
                </Disclosure>
            </PassersBox>
            {query.isError ? (
                <StatusMessage
                    severity="danger"
                    role="alert"
                    title={t("exams.passers.error")}
                />
            ) : null}
            {passers ? (
                <>
                    <PassersBox>
                        <Disclosure
                            row
                            open
                            title={
                                <span className="nl-entity-title">
                                    {t("exams.firstPasser")}
                                </span>
                            }
                        >
                            {passers.first ? (
                                <p className="nl-exam-side__line nl-control">
                                    <IntentLink
                                        className="nl-link"
                                        href={href(
                                            `/profile/${passers.first.userId}`
                                        )}
                                    >
                                        {name(passers.first.username)}
                                    </IntentLink>
                                    <span className="nl-metadata">
                                        {dayOf(passers.first.achievedAt)}
                                    </span>
                                </p>
                            ) : (
                                <p className="nl-control nl-muted">
                                    {t("exams.passers.empty")}
                                </p>
                            )}
                        </Disclosure>
                    </PassersBox>
                    {passers.total ? (
                        <>
                            <PassersBox>
                                <Disclosure
                                    row
                                    open
                                    title={
                                        <span className="nl-entity-title">
                                            {t("exams.passers.count", {
                                                count: passers.total.toLocaleString(
                                                    locale
                                                ),
                                            })}
                                        </span>
                                    }
                                >
                                    <svg
                                        className="nl-exam-side__graph"
                                        viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
                                        role="img"
                                        aria-label={t(
                                            "exams.passers.graphAria"
                                        )}
                                        preserveAspectRatio="none"
                                    >
                                        <path
                                            d={stairPath(passers.steps)}
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            vectorEffect="non-scaling-stroke"
                                        />
                                    </svg>
                                    <p className="nl-exam-side__dates nl-metadata nl-muted">
                                        <span>
                                            {dayOf(passers.steps[0].date)}
                                        </span>
                                        <span>
                                            {dayOf(
                                                passers.steps[
                                                    passers.steps.length - 1
                                                ].date
                                            )}
                                        </span>
                                    </p>
                                </Disclosure>
                            </PassersBox>
                            <PassersBox>
                                <Disclosure
                                    row
                                    title={
                                        <span className="nl-entity-title">
                                            {t("exams.passers.list")}
                                        </span>
                                    }
                                >
                                    <ul className="nl-exam-side__list">
                                        {passers.list.map((person) => (
                                            <li
                                                key={`${person.userId}-${person.achievedAt}`}
                                                className="nl-exam-side__line nl-control"
                                            >
                                                <IntentLink
                                                    className="nl-link"
                                                    href={href(
                                                        `/profile/${person.userId}`
                                                    )}
                                                >
                                                    {name(person.username)}
                                                </IntentLink>
                                                <span className="nl-metadata">
                                                    {dayOf(person.achievedAt)}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </Disclosure>
                            </PassersBox>
                        </>
                    ) : null}
                </>
            ) : null}
            {children}
        </aside>
    );
}
