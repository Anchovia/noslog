"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";

import { HeadlineSkeleton, noop } from "./profile-skeleton-parts";

/**
 * 프로필 머리와 구역 탭 스켈레톤입니다. 레이아웃이 머리를 불러오는 동안 보이며 실제 머리와 같은 클래스와 격자를 씁니다.
 * 아바타, 이름, 명판 줄, 메타 줄, 모드 세그먼트(실제 부품), 수치 자리, 탭 줄(실제 글자)로 이룹니다.
 */
/** 구역 탭 스켈레톤입니다. 머리 안(672 이상)과 카드 밖(672 미만)이 같은 틀을 씁니다. */
function TabsSkeleton() {
    const t = useTranslations();
    return (
        <nav
            className="nl-tabs nl-tabs--primary nl-tabs--fit"
            aria-hidden="true"
        >
            {(
                [
                    "overview",
                    "records",
                    "stats",
                    "achievements",
                    "activity",
                ] as const
            ).map((key, index) => (
                <span
                    key={key}
                    className="nl-tabs__item nl-control"
                    aria-current={index ? undefined : "page"}
                >
                    {t(`profile.tabs.${key}`)}
                </span>
            ))}
        </nav>
    );
}

export function ProfileHeaderSkeleton() {
    const t = useTranslations();
    return (
        <>
            <LoadingStatus label={t("profile.loading")} />
            <div
                className="nl-page-heading nl-profile-phone-head"
                aria-hidden="true"
                inert
            >
                <p className="nl-page-title">{t("settings.profileTitle")}</p>
                <SegmentedControl
                    label={t("profile.modeAria")}
                    value="basic"
                    onValueChange={noop}
                    options={[
                        { value: "basic", label: "Basic" },
                        { value: "recital", label: "Recital" },
                    ]}
                />
            </div>
            <section className="nl-profile-identity" aria-hidden="true" inert>
                <div className="nl-profile-identity__row">
                    <span className="nl-avatar nl-profile-identity__avatar nl-skeleton" />
                    <div className="nl-profile-identity__name-stack">
                        <div className="nl-profile-identity__name nl-inline">
                            <SkeletonText className="nl-page-title" width="m" />
                        </div>
                        <p className="nl-profile-identity__line nl-body-secondary nl-muted">
                            <SkeletonText
                                className="nl-body-secondary"
                                width="m"
                            />
                        </p>
                        {/* 명판 줄은 검정 명판 24 틀입니다(실제는 늘 명판이거나 검정 기록이 없다는 문구입니다) */}
                        <div className="nl-profile-identity__exams">
                            <span className="nl-exam-badge" data-tier="none">
                                <SkeletonText
                                    className="nl-metadata"
                                    sample={t("rankings.examNone")}
                                />
                            </span>
                        </div>
                    </div>
                    <HeadlineSkeleton />
                    <hr className="nl-profile-identity__rule" />
                    <div className="nl-profile-identity__nav">
                        <div className="nl-profile-identity__tabs">
                            <TabsSkeleton />
                        </div>
                        <div className="nl-profile-identity__mode">
                            <SegmentedControl
                                label={t("profile.modeAria")}
                                value="basic"
                                onValueChange={noop}
                                options={[
                                    { value: "basic", label: "Basic" },
                                    { value: "recital", label: "Recital" },
                                ]}
                            />
                        </div>
                    </div>
                </div>
            </section>
            <div className="nl-profile-tabs-out" aria-hidden="true">
                <TabsSkeleton />
            </div>
        </>
    );
}
