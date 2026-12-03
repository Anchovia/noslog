"use client";

import * as Slider from "@radix-ui/react-slider";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import { foundationButtonClass } from "@/components/ui/button";
import { StatusMessage } from "@/components/ui/status-message";
import useCommunityMutation from "@/features/music/hooks/use-community-mutation";
import type { CommunityData } from "@/features/music/schemas/community-schema";

import DeleteContributionDialog from "./delete-contribution-dialog";

const SLIDER_MIN = 10;
const SLIDER_MAX = 145;

export default function TierVoteContribution({
    chartId,
    scope,
    accountId,
    hasRecord,
    start,
}: {
    chartId: number;
    scope: CommunityData["scopes"][number];
    accountId?: number;
    hasRecord: boolean;
    start: number;
}) {
    const t = useTranslations();
    const region = useRef<HTMLElement>(null);
    const mutation = useCommunityMutation(chartId);
    const [error, setError] = useState<string | null>(null);
    const saved =
        scope.ownVote === null ? null : Math.round(scope.ownVote * 10);
    const [picked, setPicked] = useState<number | null>(saved);
    const name =
        scope.mode === "basic"
            ? `Basic ${t(`community.goal.${scope.goal}`)}`
            : "Recital";
    const thumb = picked ?? Math.round(start * 10);
    const save = async (value: number) => {
        setPicked(value);
        setError(null);
        try {
            await mutation.mutateAsync({
                action: "save-vote",
                input: {
                    chartId,
                    mode: scope.mode,
                    goal: scope.goal,
                    value: value / 10,
                },
            });
        } catch (failure) {
            setPicked(saved);
            setError(
                failure instanceof Error
                    ? failure.message
                    : t("community.action.failed")
            );
        }
    };
    const voted = scope.ownVote !== null;
    const step = (delta: number) =>
        setPicked(Math.min(SLIDER_MAX, Math.max(SLIDER_MIN, thumb + delta)));
    const deleteAction = (
        <DeleteContributionDialog
            kind="vote"
            scope={name}
            trigger={
                <ActionButton variant="ghost">
                    {t("community.delete.vote.action")}
                </ActionButton>
            }
            onConfirm={() =>
                mutation.mutateAsync({
                    action: "delete-vote",
                    input: { chartId, mode: scope.mode, goal: scope.goal },
                })
            }
            onDeleted={() => {
                setPicked(null);
                region.current?.focus();
            }}
        />
    );
    const ratio = (thumb - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN);
    const iconClass = foundationButtonClass({
        variant: "ghost",
        size: "icon-sm",
    });
    return (
        <section
            ref={region}
            tabIndex={-1}
            className="nl-vote-contribution"
            aria-label={t("community.contributeScope", { scope: name })}
        >
            {/* 로그아웃 · 기록 없음 · 목표 미달성은 입력을 두지 않는다(이유 문장도 없음 — 2026-09-16 A). 이미 한 투표만 보여 주고 지울 수 있게 */}
            {!accountId ? null : !hasRecord || !scope.eligible ? (
                scope.ownVote !== null ? (
                    <div className="nl-vote-form__row nl-inline">
                        <p className="nl-vote-contribution__value">
                            <span className="nl-control">
                                {t("community.myVote")}
                            </span>
                            <span className="nl-metric-value">
                                {scope.ownVote.toFixed(1)}
                            </span>
                        </p>
                        {deleteAction}
                    </div>
                ) : null
            ) : (
                <div className="nl-tier-slider">
                    <div className="nl-tier-slider__head">
                        <p className="nl-control nl-tier-slider__label">
                            {t("community.myOpinion")}
                        </p>
                        {voted ? (
                            deleteAction
                        ) : (
                            <ActionButton
                                variant="ghost"
                                disabled={picked === null || mutation.isPending}
                                onClick={() =>
                                    picked === null
                                        ? undefined
                                        : void save(picked)
                                }
                            >
                                {t("community.saveVote")}
                            </ActionButton>
                        )}
                    </div>
                    <div className="nl-tier-slider__row">
                        <button
                            type="button"
                            className={iconClass}
                            aria-label={t("community.voteDown")}
                            disabled={voted}
                            onClick={() => step(-1)}
                        >
                            <ChevronLeft className="nl-icon" aria-hidden />
                        </button>
                        <div className="nl-range nl-tier-slider__track">
                            <Slider.Root
                                className="nl-range__slider"
                                min={SLIDER_MIN}
                                max={SLIDER_MAX}
                                step={1}
                                value={[thumb]}
                                disabled={voted}
                                onValueChange={([value]) => setPicked(value)}
                            >
                                <Slider.Track className="nl-range__track">
                                    <Slider.Range className="nl-range__selection" />
                                </Slider.Track>
                                <Slider.Thumb
                                    className="nl-range__thumb"
                                    aria-label={t("community.voteValue")}
                                />
                            </Slider.Root>
                            <span
                                className="nl-tier-slider__pin nl-metric-value"
                                style={{ ["--nl-pin-ratio" as string]: ratio }}
                            >
                                {picked === null
                                    ? "?"
                                    : (picked / 10).toFixed(1)}
                            </span>
                        </div>
                        <button
                            type="button"
                            className={iconClass}
                            aria-label={t("community.voteUp")}
                            disabled={voted}
                            onClick={() => step(1)}
                        >
                            <ChevronRight className="nl-icon" aria-hidden />
                        </button>
                    </div>
                    {error ? (
                        <StatusMessage
                            severity="danger"
                            role="alert"
                            title={error}
                        />
                    ) : null}
                </div>
            )}
        </section>
    );
}
