"use client";

import { Check, ChevronRight, Grid3x3, LayoutGrid, List } from "lucide-react";

import { useTranslations } from "@/components/i18n/locale-provider";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import {
    ACHIEVEMENT_CATEGORIES,
    ACHIEVEMENT_DEFINITIONS,
} from "@/features/achievements/achievement-definitions";
import useMediaQuery from "@/lib/hooks/use-media-query";
import useWideLayout from "@/lib/hooks/use-wide-layout";

import { noop, SortTriggerSkeleton } from "./profile-skeleton-parts";

/**
 * 업적 탭 스켈레톤입니다. 실제 업적 페이지(프로필 탭 안)와 같은 순서로 구역 제목(얻은 수), 분류 칩, 결과 줄(정렬, 보기 전환),
 * 목록 줄(육각 44 x 48, 이름 entity-title, 조건 body-secondary, 펼치기)을 둡니다.
 */
export function ProfileAchievementsTabSkeleton() {
    const t = useTranslations();
    const wide = useWideLayout();
    const phone = useMediaQuery("(max-width: 671px)");
    return (
        <div className="nl-achievements-page" aria-busy="true">
            <LoadingStatus label={t("profile.loading")} />
            <div className="nl-achievements-page__head" aria-hidden="true">
                <h2 className="nl-section-title">
                    <SkeletonText
                        className="nl-section-title"
                        sample={t("achievement.count", {
                            earned: "00",
                            total: "00",
                        })}
                    />
                </h2>
                <div className="nl-chips nl-chips--row nl-chips--wrapped">
                    {(["all", ...ACHIEVEMENT_CATEGORIES] as const).map(
                        (item, index) => (
                            <span
                                key={item}
                                className="nl-chip nl-control"
                                aria-pressed={index === 0}
                            >
                                {index === 0 ? (
                                    <Check
                                        className="nl-icon-small"
                                        aria-hidden
                                    />
                                ) : null}
                                <span>{t(`achievement.category.${item}`)}</span>
                                <SkeletonText
                                    className="nl-chip__count nl-metadata"
                                    sample="00/00"
                                />
                            </span>
                        )
                    )}
                </div>
            </div>
            <div className="nl-achievements-page__results" aria-hidden="true">
                <SortTriggerSkeleton
                    label={t("achievement.sort.category")}
                    size={wide ? undefined : "sm"}
                />
                <SegmentedControl
                    label={t("discovery.view")}
                    value="small"
                    onValueChange={noop}
                    className="nl-achievements-view"
                    iconOnly
                    size={wide ? undefined : "sm"}
                    options={
                        phone
                            ? [
                                  {
                                      value: "small" as const,
                                      label: t("discovery.list"),
                                      icon: <List aria-hidden />,
                                  },
                                  {
                                      value: "dense" as const,
                                      label: t("discovery.denseGrid"),
                                      icon: <Grid3x3 aria-hidden />,
                                  },
                              ]
                            : [
                                  {
                                      value: "list" as const,
                                      label: t("discovery.list"),
                                      icon: <List aria-hidden />,
                                  },
                                  {
                                      value: "small" as const,
                                      label: t("discovery.grid"),
                                      icon: <LayoutGrid aria-hidden />,
                                  },
                                  {
                                      value: "dense" as const,
                                      label: t("discovery.denseGrid"),
                                      icon: <Grid3x3 aria-hidden />,
                                  },
                              ]
                    }
                />
            </div>
            <ul className="nl-achievement-grid" aria-hidden="true">
                {Array.from(
                    { length: ACHIEVEMENT_DEFINITIONS.length },
                    (_, index) => (
                        <li key={index}>
                            <div className="nl-achievement-cell nl-achievement-cell--fold">
                                <div className="nl-achievement-cell__main">
                                    <span
                                        className="nl-achievement-hex"
                                        data-size="row"
                                        data-locked=""
                                        aria-hidden
                                    />
                                    <span className="nl-achievement-cell__text">
                                        <SkeletonText
                                            className="nl-entity-title"
                                            width="m"
                                        />
                                        <SkeletonText
                                            className="nl-control"
                                            width="l"
                                        />
                                        <span className="nl-bar-list__track" />
                                    </span>
                                    <ChevronRight
                                        className="nl-icon-small nl-disclosure__chevron"
                                        aria-hidden
                                    />
                                </div>
                            </div>
                        </li>
                    )
                )}
            </ul>
        </div>
    );
}
