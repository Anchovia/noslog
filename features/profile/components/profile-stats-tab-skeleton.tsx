"use client";

import { ChevronDown } from "lucide-react";

import { useTranslations } from "@/components/i18n/locale-provider";
import JudgementMarker, {
    judgementLabels,
} from "@/components/ui/judgement-marker";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import StackedBar from "@/components/ui/stacked-bar";

import { ProfilePatternSkillSkeleton } from "./profile-pattern-skill";
import { ProfileLevelsSkeleton } from "./profile-skeleton-parts";

export function ProfileStatsTabSkeleton() {
    const t = useTranslations();
    const judgementKeys = Object.keys(
        judgementLabels
    ) as (keyof typeof judgementLabels)[];
    return (
        <div className="nl-profile-stats" aria-busy="true">
            <LoadingStatus label={t("profile.loading")} />
            <ProfilePatternSkillSkeleton />
            <section
                className="nl-profile-section nl-profile-judgement"
                aria-hidden="true"
            >
                <div className="nl-profile-judgement-header">
                    <h2 className="nl-section-title">
                        {t("profile.judgementSummary")}
                    </h2>
                    <SkeletonText className="nl-metadata" width="m" />
                </div>
                <StackedBar rows={[{ key: "judgement", segments: [] }]} />
                <dl className="nl-profile-judgements">
                    {judgementKeys.map((key) => (
                        <div key={key}>
                            <dt>
                                <JudgementMarker judgement={key} />
                            </dt>
                            <dd className="nl-metric-value">
                                <SkeletonText
                                    className="nl-metric-value"
                                    sample="000,000"
                                />
                            </dd>
                            <dd className="nl-control nl-muted">
                                <SkeletonText
                                    className="nl-control"
                                    sample="00.0%"
                                />
                            </dd>
                        </div>
                    ))}
                </dl>
                <dl className="nl-profile-play-count">
                    <dt className="nl-control nl-muted">
                        {t("profile.totalNotes")}
                    </dt>
                    <dd className="nl-metric-value">
                        <SkeletonText
                            className="nl-metric-value"
                            sample="000,000"
                        />
                    </dd>
                </dl>
            </section>
            <section
                className="nl-profile-section nl-profile-ranks"
                aria-hidden="true"
            >
                <h2 className="nl-section-title">
                    {t("profile.rankDistribution")}
                </h2>
                <dl className="nl-profile-distribution nl-stack nl-stack--8">
                    {[0, 1, 2, 3, 4].map((index) => (
                        <div key={index}>
                            <dt className="nl-full-combo-slot">
                                {index === 0 ? (
                                    <span className="nl-full-combo nl-tag-label">
                                        {t("profile.fullComboShort")}
                                    </span>
                                ) : (
                                    <span className="nl-score-grade nl-skeleton" />
                                )}
                            </dt>
                            <dd className="nl-bar-list__track nl-profile-distribution__track" />
                            <dd className="nl-metric-value">
                                <SkeletonText
                                    className="nl-metric-value"
                                    sample="000"
                                />
                            </dd>
                        </div>
                    ))}
                </dl>
                <span className="nl-profile-disclosure nl-text-button nl-control">
                    {t("profile.showAllRanks")}
                    <ChevronDown aria-hidden />
                </span>
                <dl className="nl-profile-play-count">
                    <dt className="nl-control nl-muted">
                        {t("profile.playCountLabel")}
                    </dt>
                    <dd className="nl-metric-value">
                        <SkeletonText
                            className="nl-metric-value"
                            sample="0,000"
                        />
                    </dd>
                </dl>
            </section>
            <ProfileLevelsSkeleton variant="full" />
        </div>
    );
}
