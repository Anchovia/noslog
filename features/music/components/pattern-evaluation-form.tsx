"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import ButtonLink from "@/components/ui/button-link";
import Disclosure from "@/components/ui/disclosure";
import { SegmentedControl } from "@/components/ui/segmented-control";
import useCommunityMutation from "@/features/music/hooks/use-community-mutation";
import type { CommunityData } from "@/features/music/schemas/community-schema";
import {
    EMPTY_PATTERN_RATINGS,
    PATTERN_AXES,
    PATTERN_STEPS,
} from "@/features/music/schemas/community-schema";

import DeleteContributionDialog from "./delete-contribution-dialog";

type Ratings = typeof EMPTY_PATTERN_RATINGS;
type Status = "idle" | "saving" | "saved" | "failed";

/** 연달아 누를 때 잠깐 모았다가 한 번에 저장 */
const SAVE_DELAY = 400;

const percent = (part: number, total: number) =>
    total ? Math.round((part / total) * 100) : 0;

const ratingsOf = (data: CommunityData): Ratings =>
    Object.fromEntries(
        PATTERN_AXES.map((axis) => [
            axis,
            data.currentEvaluation?.[axis] ?? EMPTY_PATTERN_RATINGS[axis],
        ])
    ) as Ratings;

/**
 * 패턴 투표 — 축마다 이름 + 숫자 버튼 0~4. 저장 버튼 없이 누르면 바로 저장(연달아 누르면 모아서 한 번) (2026-09-17 A).
 * 펼친 내용 첫 줄(공용 제목 줄) = 왼쪽 평가 기준 한 줄 + ⓘ, 오른쪽 한 곳에 상태(저장 중 · 저장됨 · 실패 + 다시 시도).
 * 같은 숫자를 다시 누르면 그 축만 해제,
 * 「선택 해제」 는 확인창 뒤 모든 축을 지운다. 의견은 같은 행이라 서버에 저장된 의견을 그대로 보낸다.
 */
export default function PatternEvaluationForm({
    chartId,
    data,
    accountId,
    returnTo,
}: {
    chartId: number;
    data: CommunityData;
    accountId?: number;
    returnTo: string;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const id = useId();
    const heading = useRef<HTMLHeadingElement>(null);
    const mutation = useCommunityMutation(chartId);
    const [ratings, setRatings] = useState<Ratings>(() => ratingsOf(data));
    const [status, setStatus] = useState<Status>("idle");
    const [clearing, setClearing] = useState(false);
    const timer = useRef<number | null>(null);
    const pending = useRef<Ratings | null>(null);
    const savedOpinion = data.currentEvaluation?.opinion ?? "";
    const hasSaved = PATTERN_AXES.some(
        (axis) => data.currentEvaluation?.[axis] != null
    );
    const disabled =
        !accountId ||
        !data.canEvaluate ||
        Boolean(data.currentEvaluation?.excluded);

    // 서버 값이 바뀌면(다른 곳에서 저장 · 삭제) 저장 대기 중이 아닐 때만 따라간다 — 값 묶음(serverKey)이 바뀔 때만 본다
    const serverRatings = ratingsOf(data);
    const serverKey = PATTERN_AXES.map((axis) => serverRatings[axis]).join();
    const followServer = useEffectEvent(() => {
        if (timer.current !== null || mutation.isPending) return;
        setRatings(ratingsOf(data));
    });
    useEffect(() => {
        followServer();
    }, [serverKey]);
    // 「저장됨」 은 잠깐만 — 그 뒤엔 제목 줄 오른쪽이 「선택 해제」 로 돌아온다
    useEffect(() => {
        if (status !== "saved") return;
        const handle = window.setTimeout(() => setStatus("idle"), 2000);
        return () => window.clearTimeout(handle);
    }, [status]);
    useEffect(
        () => () => {
            if (timer.current !== null) window.clearTimeout(timer.current);
        },
        []
    );

    const persist = async (next: Ratings) => {
        setStatus("saving");
        try {
            const empty = PATTERN_AXES.every((axis) => next[axis] === null);
            if (empty && !savedOpinion) {
                if (hasSaved)
                    await mutation.mutateAsync({
                        action: "delete-evaluation",
                        chartId,
                    });
            } else {
                await mutation.mutateAsync({
                    action: "save-evaluation",
                    input: { chartId, ...next, opinion: savedOpinion },
                });
            }
            setStatus(pending.current ? "saving" : "saved");
        } catch {
            setStatus("failed");
        }
    };
    const schedule = (next: Ratings) => {
        pending.current = next;
        setStatus("saving");
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
            timer.current = null;
            const value = pending.current;
            pending.current = null;
            if (value) void persist(value);
        }, SAVE_DELAY);
    };
    const change = (
        axis: (typeof PATTERN_AXES)[number],
        value: number | null
    ) => {
        const next = { ...ratings, [axis]: value };
        setRatings(next);
        schedule(next);
    };
    const hasAny = PATTERN_AXES.some((axis) => ratings[axis] !== null);

    return (
        <section className="nl-detail-box">
            <Disclosure
                className="nl-pattern-form"
                heading="section"
                open
                title={t("community.patternVote")}
                titleId={`${id}-title`}
                titleRef={heading}
            >
                {!disabled ? (
                    <div className="nl-heading-row nl-pattern-form__status">
                        <div
                            className="nl-pattern-form__state"
                            role="status"
                            aria-live="polite"
                        >
                            {status === "saving" ? (
                                <span className="nl-metadata nl-muted">
                                    {t("community.saving")}
                                </span>
                            ) : status === "saved" ? (
                                <span className="nl-metadata nl-muted">
                                    {t("community.savedShort")}
                                </span>
                            ) : status === "failed" ? (
                                <>
                                    <span className="nl-metadata nl-pattern-form__error">
                                        {t("community.saveFailed")}
                                    </span>
                                    <ActionButton
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => void persist(ratings)}
                                    >
                                        {t("common.retry")}
                                    </ActionButton>
                                </>
                            ) : hasAny ? (
                                <ActionButton
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setClearing(true)}
                                >
                                    {t("community.clearRating")}
                                </ActionButton>
                            ) : null}
                        </div>
                    </div>
                ) : null}
                <div
                    className="nl-pattern-lock"
                    data-locked={disabled || undefined}
                >
                    <div
                        className="nl-pattern-axes"
                        aria-hidden={disabled || undefined}
                        inert={disabled || undefined}
                    >
                        {PATTERN_AXES.map((axis) => {
                            const summary = data.pattern[axis];
                            const axisName = t(`pattern.axis.${axis}`);
                            const value = ratings[axis];
                            return (
                                <div key={axis} className="nl-pattern-axis">
                                    <span className="nl-pattern-axis__name">
                                        {axisName}
                                    </span>
                                    <span className="nl-pattern-axis__share nl-pattern-axis__share--weak">
                                        {t("pattern.vote.weak")}{" "}
                                        <strong>
                                            {percent(
                                                summary.weak,
                                                summary.count
                                            )}
                                            %
                                        </strong>
                                    </span>
                                    <span
                                        className="nl-pattern-axis__track"
                                        aria-hidden
                                        style={{
                                            ["--nl-weak" as string]:
                                                summary.count
                                                    ? summary.weak /
                                                      summary.count
                                                    : 0,
                                            ["--nl-strong" as string]:
                                                summary.count
                                                    ? summary.strong /
                                                      summary.count
                                                    : 0,
                                        }}
                                    >
                                        <span className="nl-pattern-axis__weak" />
                                        <span className="nl-pattern-axis__strong" />
                                        <span className="nl-pattern-axis__mid" />
                                    </span>
                                    <span className="nl-pattern-axis__share nl-pattern-axis__share--strong">
                                        <strong>
                                            {percent(
                                                summary.strong,
                                                summary.count
                                            )}
                                            %
                                        </strong>{" "}
                                        {t("pattern.vote.strong")}
                                    </span>
                                    <SegmentedControl
                                        className="nl-pattern-axis__vote"
                                        size="sm"
                                        label={t("pattern.vote.label", {
                                            axis: axisName,
                                        })}
                                        value={
                                            value === null
                                                ? null
                                                : PATTERN_STEPS[value]
                                        }
                                        onValueChange={(step) => {
                                            const next =
                                                PATTERN_STEPS.indexOf(step);
                                            change(
                                                axis,
                                                next === value ? null : next
                                            );
                                        }}
                                        options={PATTERN_STEPS.map((step) => ({
                                            value: step,
                                            label: t(`pattern.vote.${step}`),
                                            disabled,
                                        }))}
                                    />
                                    <span className="nl-pattern-axis__count nl-metadata">
                                        {t("music.info.players", {
                                            count: summary.count,
                                        })}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                    {disabled ? (
                        <div className="nl-pattern-lock__overlay">
                            <div className="nl-floating-panel nl-pattern-lock__card">
                                <p className="nl-emphasis-label">
                                    {t(
                                        !accountId
                                            ? "community.evaluationLogin"
                                            : data.currentEvaluation?.excluded
                                              ? "community.action.unavailable"
                                              : "community.evaluationRecord"
                                    )}
                                </p>
                                {!accountId ? (
                                    <ButtonLink
                                        href={href(
                                            `/login?returnTo=${encodeURIComponent(returnTo)}`
                                        )}
                                        variant="primary"
                                        size="sm"
                                    >
                                        {t("common.login")}
                                    </ButtonLink>
                                ) : null}
                            </div>
                        </div>
                    ) : null}
                </div>
                <DeleteContributionDialog
                    kind="evaluation"
                    open={clearing}
                    onOpenChange={setClearing}
                    onConfirm={async () => {
                        if (timer.current !== null) {
                            window.clearTimeout(timer.current);
                            timer.current = null;
                            pending.current = null;
                        }
                        const empty = { ...EMPTY_PATTERN_RATINGS };
                        if (savedOpinion)
                            await mutation.mutateAsync({
                                action: "save-evaluation",
                                input: {
                                    chartId,
                                    ...empty,
                                    opinion: savedOpinion,
                                },
                            });
                        else if (hasSaved)
                            await mutation.mutateAsync({
                                action: "delete-evaluation",
                                chartId,
                            });
                        setRatings(empty);
                        setStatus("idle");
                    }}
                    onDeleted={() => heading.current?.focus()}
                />
            </Disclosure>
        </section>
    );
}
