"use client";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import TermHelp from "@/components/ui/term-help";
import { formatProfileDate } from "@/features/profile/profile-utils";
import type { ProfileActivity as ProfileActivityData } from "@/features/profile/schemas/profile-stats-schema";
import type { ProfileListPayload } from "@/features/profile/schemas/public-profile-schema";
import { PROFILE_ACTIVITY_BATCH_SIZE } from "@/features/profile/schemas/public-profile-schema";

import ProfileOnlyMe from "./profile-only-me";
import ProfilePlaysList from "./profile-plays-list";

const LEVELS = [0, 1, 2, 3, 4] as const;

/** 달력 칸 단계입니다. 0은 플레이가 없다는 뜻이고 1부터 4는 그 사람이 가장 많이 한 날을 기준으로 한 비율입니다. */
function activityLevel(count: number, max: number) {
    return count > 0 && max > 0 ? Math.min(4, Math.ceil((count / max) * 4)) : 0;
}

export default function ProfileActivity({
    userId,
    activity,
    initialRecent,
    onlyMe = false,
}: {
    userId: number;
    activity: ProfileActivityData;
    /** 점수 비공개 프로필을 남이 보면 null입니다. 목록 없이 달력만 보입니다. */
    initialRecent: ProfileListPayload | null;
    /** 숨긴 플레이 활동을 본인이 볼 때입니다. 제목 아래 나에게만 보입니다. */
    onlyMe?: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const max = Math.max(0, ...activity.days.map((day) => day.count));
    const number = (value: number) => value.toLocaleString(locale);
    const dateLabel = (date: string) =>
        locale === "ko"
            ? formatProfileDate(date, "ko", "", "UTC")
            : new Intl.DateTimeFormat(locale, {
                  timeZone: "UTC",
                  year: "numeric",
                  month: locale === "en" ? "short" : "numeric",
                  day: "numeric",
              }).format(new Date(`${date}T00:00:00Z`));
    const monthFormat = new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        month: locale === "en" ? "short" : "long",
    });
    const weekdayFormat = new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        weekday: "narrow",
    });
    // 2024년 첫날(UTC)이 월요일이라, 일요일부터 0번을 매기려고 0을 7로 바꿔 씁니다.
    const weekdayLabel = (weekday: number) =>
        weekdayFormat.format(
            new Date(Date.UTC(2024, 0, weekday === 0 ? 7 : weekday))
        );
    const starts = Array.from(
        { length: Math.ceil(activity.days.length / 7) },
        (_, index) => {
            const first = activity.days[index * 7]?.date;
            const previous = activity.days[(index - 1) * 7]?.date;
            return first && first.slice(5, 7) !== previous?.slice(5, 7)
                ? monthFormat.format(new Date(`${first}T00:00:00Z`))
                : null;
        }
    );
    // 월 이름은 두 열 폭 넘게 떨어진 것만 보입니다. 첫 열의 달이 바로 다음 달과 겹치면 뺍니다.
    const weeks = starts.map((month, index) =>
        month && !starts.slice(index + 1, index + 3).some(Boolean)
            ? month
            : null
    );
    const values = [
        {
            key: "year",
            label: t("profile.activity.year"),
            value: number(activity.summary.year),
            unit: t("profile.activity.playsUnit"),
        },
        {
            key: "month",
            label: t("profile.activity.month"),
            value: number(activity.summary.month),
            unit: t("profile.activity.playsUnit"),
        },
        {
            key: "streak",
            label: t("profile.activity.longestStreak"),
            value: number(activity.summary.longestStreak),
            unit: t("profile.activity.daysUnit"),
        },
        {
            key: "days",
            label: t("profile.activity.currentStreak"),
            value: number(activity.summary.currentStreak),
            unit: t("profile.activity.daysUnit"),
        },
    ];
    return (
        <div className="nl-stack">
            <section
                className="nl-profile-section nl-profile-calendar"
                aria-labelledby="profile-activity-title"
            >
                <div className="nl-profile-calendar__head">
                    <h2
                        id="profile-activity-title"
                        className="nl-section-title"
                    >
                        {t("profile.tabs.activity")}
                    </h2>
                    <ul
                        className="nl-profile-legend nl-caption"
                        aria-hidden="true"
                    >
                        <li>{t("profile.activity.less")}</li>
                        {LEVELS.map((level) => (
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
                {onlyMe ? <ProfileOnlyMe /> : null}
                <div className="nl-profile-calendar__body">
                    <div className="nl-profile-calendar__plot">
                        <ol
                            className="nl-profile-calendar__weekdays nl-caption"
                            aria-hidden="true"
                        >
                            {[0, 1, 2, 3, 4, 5, 6].map((weekday) => (
                                <li key={weekday}>
                                    {weekday % 2 === 1
                                        ? weekdayLabel(weekday)
                                        : null}
                                </li>
                            ))}
                        </ol>
                        <div
                            className="nl-profile-calendar__scroller"
                            tabIndex={0}
                            role="group"
                            aria-label={t("profile.activity.calendarAria", {
                                start: dateLabel(activity.start),
                                end: dateLabel(activity.end),
                                count: number(activity.summary.year),
                            })}
                        >
                            <div className="nl-profile-calendar__months nl-caption">
                                {weeks.map((month, index) => (
                                    <span key={index}>{month}</span>
                                ))}
                            </div>
                            <div className="nl-profile-calendar__grid">
                                {activity.days.map((day) => {
                                    const label = t("profile.activity.cell", {
                                        date: dateLabel(day.date),
                                        count: number(day.count),
                                    });
                                    return (
                                        <TermHelp
                                            key={day.date}
                                            plain
                                            help
                                            ariaLabel={label}
                                            content={
                                                <span className="nl-body-secondary">
                                                    {label}
                                                </span>
                                            }
                                        >
                                            <span
                                                className="nl-profile-calendar__cell"
                                                data-level={activityLevel(
                                                    day.count,
                                                    max
                                                )}
                                            />
                                        </TermHelp>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                    <div className="nl-profile-calendar__foot">
                        <dl className="nl-profile-calendar__values">
                            {values.map((item) => (
                                <div key={item.key}>
                                    <dt className="nl-caption">
                                        {item.label}:
                                    </dt>
                                    <dd className="nl-entity-title nl-entity-title--numeric">
                                        {item.value}
                                        {item.unit}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </div>
            </section>
            {initialRecent ? (
                <ProfilePlaysList
                    userId={userId}
                    kind="recent"
                    mode="basic"
                    batch={PROFILE_ACTIVITY_BATCH_SIZE}
                    initialData={initialRecent}
                />
            ) : null}
        </div>
    );
}
