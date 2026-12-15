"use client";

import { ChevronRight, Minus, Play } from "lucide-react";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Fragment, useId, useState } from "react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import Disclosure from "@/components/ui/disclosure";
import IntentLink from "@/components/ui/intent-link";
import type { CommunityData } from "@/features/music/schemas/community-schema";
import useDisclosurePresence from "@/lib/hooks/use-disclosure-presence";

import TierVoteContribution from "./tier-vote-contribution";
import TierVoteDistribution from "./tier-vote-distribution";

export default function CommunityTierVotes({
    chartId,
    data,
    accountId,
    returnTo,
    constant,
}: {
    chartId: number;
    data: CommunityData;
    accountId?: number;
    returnTo: string;
    constant: number | null;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const id = useId();
    const params = useSearchParams();
    const [selected, setSelected] = useState<string | null>(() => {
        if (params.get("source") !== "tiers") return null;
        const requested = `${params.get("mode")}-${params.get("goal")}`;
        return data.scopes.some(
            (scope) => `${scope.mode}-${scope.goal}` === requested
        )
            ? requested
            : null;
    });
    const scopeLabel = (scope: CommunityData["scopes"][number]) =>
        scope.mode === "recital"
            ? "Recital"
            : `Basic · ${t(`community.goal.${scope.goal}`)}`;
    const center = (scope: CommunityData["scopes"][number]) =>
        constant ?? scope.officialValue ?? scope.average ?? 12;
    return (
        <section className="nl-detail-box">
            <Disclosure
                className="nl-community-votes"
                heading="section"
                open
                title={t("community.votes")}
                titleId={`${id}-title`}
            >
                {!accountId ? (
                    <div className="nl-heading-row">
                        <IntentLink
                            className="nl-heading-link nl-control"
                            href={href(
                                `/login?returnTo=${encodeURIComponent(returnTo)}`
                            )}
                        >
                            {t("community.voteLoginLink")}
                            <ChevronRight aria-hidden />
                        </IntentLink>
                    </div>
                ) : null}
                <div className="nl-vote-list">
                    {data.scopes.map((scope) => {
                        const key = `${scope.mode}-${scope.goal}`;
                        // 펼칠 것은 분포(3명 이상)나 내가 할 수 있는 투표, 내 투표입니다. 없으면 누르지 않는 줄이라 펼침 화살표를 두지 않습니다.
                        const canVote = Boolean(
                            accountId && data.canEvaluate && scope.eligible
                        );
                        const hasOwnVote =
                            Boolean(accountId) && scope.ownVote !== null;
                        const expandable =
                            scope.average !== null || hasOwnVote || canVote;
                        const expanded = expandable && key === selected;
                        const Row = expandable ? "button" : "div";
                        return (
                            <Fragment key={key}>
                                <Row
                                    {...(expandable
                                        ? {
                                              type: "button" as const,
                                              "aria-expanded": expanded,
                                              "aria-controls": `${id}-${key}-distribution`,
                                              onClick: () =>
                                                  setSelected(
                                                      expanded ? null : key
                                                  ),
                                          }
                                        : {})}
                                    className={
                                        expandable
                                            ? "nl-vote-row nl-disclosure-row"
                                            : "nl-vote-row"
                                    }
                                >
                                    {expandable ? (
                                        <Play
                                            className="nl-icon-small nl-disclosure__chevron"
                                            aria-hidden
                                        />
                                    ) : (
                                        <Minus
                                            className="nl-icon-small nl-vote-row__closed"
                                            aria-hidden
                                        />
                                    )}
                                    <span
                                        className="nl-control nl-muted"
                                        lang="en"
                                    >
                                        {scopeLabel(scope)}
                                    </span>
                                    <span>
                                        {scope.average === null ? (
                                            <>
                                                <span className="sr-only">
                                                    {t("community.mean")}
                                                </span>
                                                <span className="nl-metric-value nl-muted">
                                                    —
                                                </span>
                                                <span className="nl-metadata nl-muted">
                                                    {t("community.voteCount", {
                                                        count: scope.count,
                                                    })}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <span className="sr-only">
                                                    {t("community.mean")}
                                                </span>
                                                <span className="nl-metric-value">
                                                    {scope.average.toFixed(1)}
                                                </span>
                                                <span className="nl-metadata nl-muted">
                                                    {t("community.voteCount", {
                                                        count: scope.count,
                                                    })}
                                                </span>
                                            </>
                                        )}
                                    </span>
                                </Row>
                                {expandable ? (
                                    <VotePanel
                                        id={`${id}-${key}-distribution`}
                                        open={expanded}
                                    >
                                        {canVote || hasOwnVote ? (
                                            <TierVoteContribution
                                                key={`${key}-contribution`}
                                                chartId={chartId}
                                                scope={scope}
                                                accountId={accountId}
                                                hasRecord={data.canEvaluate}
                                                start={center(scope)}
                                            />
                                        ) : null}
                                        {scope.average !== null ? (
                                            <TierVoteDistribution
                                                key={key}
                                                scope={scope}
                                                center={center(scope)}
                                            />
                                        ) : null}
                                    </VotePanel>
                                ) : null}
                            </Fragment>
                        );
                    })}
                </div>
            </Disclosure>
        </section>
    );
}

/** 고른 범위의 분포와 투표 판은 닫는 움직임을 마친 뒤 지웁니다. */
function VotePanel({
    id,
    open,
    children,
}: {
    id: string;
    open: boolean;
    children: ReactNode;
}) {
    const panel = useDisclosurePresence(open);
    if (!panel.mounted) return null;
    return (
        <div
            id={id}
            className="nl-vote-list__body nl-disclosure-panel"
            {...panel.panelProps}
        >
            {children}
        </div>
    );
}
