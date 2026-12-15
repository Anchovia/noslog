"use client";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import { foundationButtonClass } from "@/components/ui/button";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import { PROFILE_ACTIVITY_BATCH_SIZE } from "@/features/profile/schemas/public-profile-schema";
import { cn } from "@/lib/cn";

import {
    ProfilePlayListHead,
    ProfilePlayListSkeleton,
} from "./profile-play-row";

const CALENDAR_WEEKS = 53;

export function ProfileActivityTabSkeleton() {
    const t = useTranslations();
    const locale = useLocale();
    const weekday = new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        weekday: "narrow",
    });
    const summary = [
        "profile.activity.year",
        "profile.activity.month",
        "profile.activity.longestStreak",
        "profile.activity.currentStreak",
    ] as const;
    return (
        <div className="nl-stack" aria-busy="true">
            <LoadingStatus label={t("profile.loading")} />
            <section
                className="nl-profile-section nl-profile-calendar"
                aria-hidden="true"
            >
                <div className="nl-profile-calendar__head">
                    <h2 className="nl-section-title">
                        {t("profile.tabs.activity")}
                    </h2>
                    <ul className="nl-profile-legend nl-caption">
                        <li>{t("profile.activity.less")}</li>
                        {[0, 1, 2, 3, 4].map((level) => (
                            <li key={level}>
                                <i
                                    className="nl-profile-calendar__cell"
                                    data-level={level}
                                />
                            </li>
                        ))}
                        <li>{t("profile.activity.more")}</li>
                    </ul>
                </div>
                <div className="nl-profile-calendar__body">
                    <div className="nl-profile-calendar__plot">
                        <ol className="nl-profile-calendar__weekdays nl-caption">
                            {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                                <li key={day}>
                                    {day % 2 === 1
                                        ? weekday.format(
                                              new Date(
                                                  Date.UTC(
                                                      2024,
                                                      0,
                                                      day === 0 ? 7 : day
                                                  )
                                              )
                                          )
                                        : null}
                                </li>
                            ))}
                        </ol>
                        <div className="nl-profile-calendar__scroller">
                            <div className="nl-profile-calendar__months nl-caption" />
                            <div className="nl-profile-calendar__grid">
                                {Array.from(
                                    { length: CALENDAR_WEEKS * 7 },
                                    (_, index) => (
                                        <span
                                            key={index}
                                            className="nl-profile-calendar__cell nl-skeleton"
                                        />
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="nl-profile-calendar__foot">
                        <dl className="nl-profile-calendar__values">
                            {summary.map((key) => (
                                <div key={key}>
                                    <dt className="nl-caption">{t(key)}:</dt>
                                    <dd className="nl-entity-title nl-entity-title--numeric">
                                        <SkeletonText
                                            className="nl-entity-title"
                                            sample="000"
                                        />
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </div>
            </section>
            <section
                className="nl-profile-section nl-profile-plays"
                data-kind="recent"
                aria-hidden="true"
            >
                <div className="nl-profile-section__header">
                    <div className="nl-heading-row">
                        <h2 className="nl-section-title">
                            {t("profile.recentPlays")}
                        </h2>
                    </div>
                </div>
                <div className="nl-profile-plays__content">
                    <ProfilePlayListHead kind="recent" metric="grade" />
                    <ProfilePlayListSkeleton
                        count={PROFILE_ACTIVITY_BATCH_SIZE}
                    />
                </div>
                <div className="nl-profile-list-actions">
                    <span
                        className={cn(
                            foundationButtonClass({
                                variant: "secondary",
                            }),
                            "nl-button--more"
                        )}
                    >
                        {t("profile.more")}
                    </span>
                </div>
            </section>
        </div>
    );
}
