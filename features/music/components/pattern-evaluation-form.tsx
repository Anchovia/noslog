"use client";

import * as Slider from "@radix-ui/react-slider";
import { useId, useRef, useState } from "react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import ButtonLink from "@/components/ui/button-link";
import Disclosure from "@/components/ui/disclosure";
import { StatusMessage } from "@/components/ui/status-message";
import useCommunityMutation from "@/features/music/hooks/use-community-mutation";
import type { CommunityData } from "@/features/music/schemas/community-schema";
import {
    EMPTY_PATTERN_RATINGS,
    PATTERN_AXES,
    PATTERN_STEPS,
} from "@/features/music/schemas/community-schema";

import DeleteContributionDialog from "./delete-contribution-dialog";

type Ratings = typeof EMPTY_PATTERN_RATINGS;

const percent = (part: number, total: number) =>
    total ? Math.round((part / total) * 100) : 0;

export const ratingsOf = (data: CommunityData): Ratings =>
    Object.fromEntries(
        PATTERN_AXES.map((axis) => [
            axis,
            data.currentEvaluation?.[axis] ?? EMPTY_PATTERN_RATINGS[axis],
        ])
    ) as Ratings;

/**
 * 패턴 투표는 축마다 이름과 막대 위 핀 하나(약함, 보통, 강함 세 자리)로 이루어집니다. 핀을 옮긴 뒤 제목 줄 오른쪽 저장을 눌러야 저장됩니다(서열 투표와 같은 방식).
 * 펼친 내용 첫 줄(공용 제목 줄)은 왼쪽에 평가 기준 한 줄과 정보 아이콘, 오른쪽 한 곳에 상태(저장 중, 저장됨, 실패와 다시 시도)를 둡니다.
 * 놓인 핀을 움직이지 않고 다시 누르면 그 축만 해제하고,
 * 선택 해제는 확인창 뒤 모든 축을 지웁니다. 의견은 같은 행이라 서버에 저장된 의견을 그대로 보냅니다.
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
    const [error, setError] = useState<string | null>(null);
    const [clearing, setClearing] = useState(false);
    const pressed = useRef<number | null>(null);
    const savedOpinion = data.currentEvaluation?.opinion ?? "";
    const hasSaved = PATTERN_AXES.some(
        (axis) => data.currentEvaluation?.[axis] != null
    );
    const disabled =
        !accountId ||
        !data.canEvaluate ||
        Boolean(data.currentEvaluation?.excluded);

    // 서버 값이 바뀌면(다른 곳에서 저장하거나 삭제하면) 저장 중이 아닐 때만 따라갑니다. 값 묶음(serverKey)이 바뀔 때만 봅니다.
    const serverRatings = ratingsOf(data);
    const serverKey = PATTERN_AXES.map((axis) => serverRatings[axis]).join();
    const [seenKey, setSeenKey] = useState(serverKey);
    if (seenKey !== serverKey) {
        setSeenKey(serverKey);
        if (!mutation.isPending) setRatings(serverRatings);
    }
    const dirty = PATTERN_AXES.some(
        (axis) => ratings[axis] !== serverRatings[axis]
    );
    const save = async () => {
        setError(null);
        try {
            const empty = PATTERN_AXES.every((axis) => ratings[axis] === null);
            if (empty && !savedOpinion) {
                if (hasSaved)
                    await mutation.mutateAsync({
                        action: "delete-evaluation",
                        chartId,
                    });
            } else {
                await mutation.mutateAsync({
                    action: "save-evaluation",
                    input: { chartId, ...ratings, opinion: savedOpinion },
                });
            }
        } catch (failure) {
            setError(
                failure instanceof Error
                    ? failure.message
                    : t("community.action.failed")
            );
        }
    };
    const change = (
        axis: (typeof PATTERN_AXES)[number],
        value: number | null
    ) => {
        setError(null);
        setRatings({ ...ratings, [axis]: value });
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
                action={
                    !disabled ? (
                        dirty || !hasAny ? (
                            <ActionButton
                                variant="primary"
                                size="sm"
                                disabled={!dirty}
                                busy={mutation.isPending}
                                busyLabel={t("community.saving")}
                                onClick={() => void save()}
                            >
                                {t("community.saveVote")}
                            </ActionButton>
                        ) : (
                            <ActionButton
                                variant="ghost"
                                size="sm"
                                onClick={() => setClearing(true)}
                            >
                                {t("community.clearRating")}
                            </ActionButton>
                        )
                    ) : undefined
                }
            >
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
                                    <Slider.Root
                                        className="nl-pattern-axis__vote"
                                        min={0}
                                        max={PATTERN_STEPS.length - 1}
                                        step={1}
                                        value={[value ?? 1]}
                                        disabled={disabled}
                                        onValueChange={([next]) =>
                                            change(axis, next)
                                        }
                                    >
                                        <Slider.Thumb
                                            className="nl-range__thumb nl-pattern-axis__pin"
                                            data-unset={
                                                value === null ? "" : undefined
                                            }
                                            aria-label={t(
                                                "pattern.vote.label",
                                                {
                                                    axis: axisName,
                                                }
                                            )}
                                            aria-valuetext={
                                                value === null
                                                    ? t("pattern.vote.none")
                                                    : t(
                                                          `pattern.vote.${PATTERN_STEPS[value]}`
                                                      )
                                            }
                                            onPointerDown={() => {
                                                pressed.current = value;
                                            }}
                                            onKeyDown={(event) => {
                                                if (
                                                    value === null &&
                                                    (event.key === "Enter" ||
                                                        event.key === " ")
                                                ) {
                                                    event.preventDefault();
                                                    change(axis, 1);
                                                }
                                            }}
                                            onClick={() => {
                                                if (disabled) return;
                                                if (value === null)
                                                    change(axis, 1);
                                                else if (
                                                    pressed.current === value
                                                )
                                                    change(axis, null);
                                            }}
                                        />
                                    </Slider.Root>
                                    <span className="nl-pattern-axis__count nl-metadata">
                                        {t("music.info.players", {
                                            count: summary.count,
                                        })}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                    {error ? (
                        <StatusMessage
                            severity="danger"
                            role="alert"
                            title={error}
                        />
                    ) : null}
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
                        setError(null);
                    }}
                    onDeleted={() => heading.current?.focus()}
                />
            </Disclosure>
        </section>
    );
}
