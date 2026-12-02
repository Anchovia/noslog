"use client";

import { ChevronDown, Lock, MapPin } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import Avatar from "@/components/ui/avatar";
import ButtonLink from "@/components/ui/button-link";
import CompactSelect from "@/components/ui/compact-select";
import CountryMarker from "@/components/ui/country-marker";
import DiscordIcon from "@/components/ui/discord-icon";
import { SegmentedControl } from "@/components/ui/segmented-control";
import TermHelp from "@/components/ui/term-help";
import type { AchievementSummary } from "@/features/achievements/achievement-definitions";
import AchievementShowcase from "@/features/achievements/components/achievement-showcase";
import { contributionLevel } from "@/features/contributions/contribution-level";
import ExamBadge from "@/features/exams/components/exam-badge";
import ExamBadgeGroup from "@/features/exams/components/exam-badge-group";
import ProfileShareDialog from "@/features/profile/components/profile-share-dialog";
import { formatProfileDate } from "@/features/profile/profile-utils";
import type { OwnerPrivateFields } from "@/features/profile/server/owner-private-service";
import type { ProfileHeaderContext } from "@/features/profile/server/profile-overview-service";
import type {
    ProfileMode,
    ProfileUser,
} from "@/features/profile/types/profile";
import { gradeBandTone, rankTone } from "@/lib/music/score-tone";

/** 정보 줄 값 — 공개면 기본 글자색, 본인에게만 보이는 값은 흐린 채로 두고 화면 읽기에 「나에게만 보입니다」 */
function MetaValue({
    item,
    onlyMe,
}: {
    item: { text: string; private: boolean; concealed?: boolean };
    onlyMe: string;
}) {
    return (
        <span
            className="nl-profile-identity__value"
            data-private={item.private || undefined}
        >
            {item.text}
            {item.private && !item.concealed ? (
                <span className="sr-only"> ({onlyMe})</span>
            ) : null}
        </span>
    );
}

/**
 * 프로필 머리(2026-09-25 H3 · K2 · M2 · CM1) — 신원(아바타 · 이름 · 명판 · 라벨 · 업적 진열) · 정보 두 줄(2026-09-26 H1 —
 * 활동: 마지막 플레이 · (본인) 동기화, 계정: Discord · 오락실 · NOSTALGIA) · 모드 세그먼트 · 핵심 수치(공식 Grd 크게 + 세계 · 국가 · 레이팅).
 * 모드 이름 · 상위 % · 90일 변화는 두지 않는다(2026-09-26, 사용자 — 모드는 세그먼트가 말하고, 변화는 성장 추이에 있다).
 * 넓은 화면은 수치가 머리 오른쪽, 좁으면 메타 줄 아래로 쌓인다(폰은 세그먼트가 폭 전체). 점수 비공개면 모드 · 수치가 없다
 */
export default function ProfileIdentity({
    user,
    isOwner,
    sync,
    privateFields,
    showSyncAction = false,
    achievements,
    header,
    tabs,
}: {
    user: ProfileUser;
    isOwner: boolean;
    /** 본인에게만 — 공개 설정으로 숨긴 항목(자물쇠와 함께 보인다, 2026-09-26 P1) */
    privateFields?: OwnerPrivateFields | null;
    /** 본인에게만 — 마지막 동기화: 끝났으면 「N일 전」(값), 아니면 상태 문장 */
    sync?: { distance: string } | { message: string };
    showSyncAction?: boolean;
    /** 업적 요약 — 머리 진열(2026-09-24 P5 · B1) */
    achievements?: AchievementSummary | null;
    /** 모드별 레이팅. 점수 비공개면 null */
    header: ProfileHeaderContext | null;
    /** 구역 탭 — 1056 이상에서 머리 아래 줄(탭 + 모드)에 놓인다 */
    tabs?: ReactNode;
}) {
    const locale = useLocale();
    const href = useLocalizedHref();
    const t = useTranslations();
    const params = useSearchParams();
    const pathname = usePathname();
    const mode: ProfileMode =
        params.get("mode") === "recital" ? "recital" : "basic";
    function selectMode(value: ProfileMode) {
        if (value === mode) return;
        const next = new URLSearchParams(params);
        if (value === "recital") next.set("mode", value);
        else next.delete("mode");
        const query = next.toString();
        window.history.pushState(
            null,
            "",
            query ? `${pathname}?${query}` : pathname
        );
    }
    const hasGrades = Boolean(
        header && ((user.grade_basic ?? 0) > 0 || (user.grade_recital ?? 0) > 0)
    );
    const grade = mode === "basic" ? user.grade_basic : user.grade_recital;
    const [metric, setMetric] = useState<"grade" | "rating">("grade");
    const standing = header?.ratingStandings[mode] ?? null;
    // 그 모드 레이팅이 없으면 공식 Grd 로 되돌아간다
    const shownMetric = metric === "rating" && standing ? "rating" : "grade";
    const rank = mode === "basic" ? user.rank_basic : user.rank_recital;
    const countryRank =
        mode === "basic" ? user.rank_basic_country : user.rank_recital_country;
    const modeLabel = mode === "basic" ? "Basic" : "Recital";
    const name = user.username || t("common.unnamedUser");
    const discord = user.hide_discord_name
        ? ""
        : [
              user.discord_name,
              user.discord_username ? `@${user.discord_username}` : "",
          ]
              .filter(Boolean)
              .join(" ");
    const hasExam = [user.exam_basic, user.exam_recital].some(
        (exam) => exam !== null && exam >= 1 && exam <= 10
    );
    // 공개 값이 있으면 그대로, 본인에게는 숨긴 값도 비공개 표시로(2026-09-26 P1)
    type Picked = { text: string; private: boolean; concealed?: boolean };
    const pick = (
        value: string | null | undefined,
        hidden?: string | null
    ): Picked | null =>
        value
            ? { text: value, private: false }
            : hidden
              ? { text: hidden, private: true }
              : null;
    const onlyMe = t("profile.onlyMe");
    const concealed = (present?: boolean): Picked | null =>
        !isOwner && present
            ? { text: t("profile.private"), private: true, concealed: true }
            : null;
    const lastPlayedValue =
        pick(
            user.last_played_at
                ? formatProfileDate(user.last_played_at, locale)
                : null,
            privateFields?.lastPlayedAt
                ? formatProfileDate(privateFields.lastPlayedAt, locale)
                : null
        ) ?? concealed(user.hidden_present?.last_played);
    const nostalgia =
        pick(
            !user.hide_nostalgia_name ? user.nostalgia_name : null,
            privateFields?.nostalgiaName
        ) ?? concealed(user.hidden_present?.nostalgia);
    const discordValue =
        pick(discord, privateFields?.discord) ??
        concealed(user.hidden_present?.discord);
    const arcade =
        pick(user.preferredArcade?.name, privateFields?.arcade) ??
        concealed(user.hidden_present?.arcade);
    return (
        <section className="nl-profile-identity" aria-labelledby="profile-name">
            <div className="nl-profile-identity__row">
                <Avatar
                    src={user.avatar}
                    alt={t("common.profileImage", { name })}
                    size="profile"
                    loading="eager"
                    className="nl-profile-identity__avatar"
                />
                <div className="nl-profile-identity__name-stack">
                    <div className="nl-profile-identity__name nl-inline">
                        <h1
                            id="profile-name"
                            className="nl-page-title"
                            title={name}
                        >
                            {name}
                        </h1>
                        <CountryMarker country={user.country} size="large" />
                        {nostalgia ? (
                            <TermHelp
                                plain
                                ariaLabel="NOSTALGIA ID"
                                title="NOSTALGIA ID"
                                description={
                                    nostalgia.private && !nostalgia.concealed
                                        ? `${nostalgia.text} (${onlyMe})`
                                        : nostalgia.text
                                }
                            >
                                <span className="nl-profile-identity__more">
                                    <ChevronDown aria-hidden />
                                </span>
                            </TermHelp>
                        ) : null}
                    </div>
                    {lastPlayedValue || (isOwner && sync) ? (
                        <p className="nl-profile-identity__line nl-body-secondary nl-muted">
                            {lastPlayedValue ? (
                                <span
                                    title={
                                        lastPlayedValue.private &&
                                        !lastPlayedValue.concealed
                                            ? onlyMe
                                            : undefined
                                    }
                                >
                                    {lastPlayedValue.private ? (
                                        <Lock aria-hidden />
                                    ) : null}
                                    <span className="nl-caption">
                                        {t("profile.meta.lastPlayed")}
                                    </span>{" "}
                                    <MetaValue
                                        item={lastPlayedValue}
                                        onlyMe={onlyMe}
                                    />
                                </span>
                            ) : null}
                            {isOwner && sync ? (
                                "distance" in sync ? (
                                    <span>
                                        <span className="nl-caption">
                                            {t("profile.meta.synced")}
                                        </span>{" "}
                                        <span className="nl-profile-identity__value">
                                            {sync.distance}
                                        </span>
                                    </span>
                                ) : (
                                    <span>{sync.message}</span>
                                )
                            ) : null}
                        </p>
                    ) : null}
                    <ExamBadgeGroup className="nl-profile-identity__exams">
                        {hasExam ? (
                            <>
                                <ExamBadge
                                    mode="basic"
                                    exam={user.exam_basic}
                                />
                                <ExamBadge
                                    mode="recital"
                                    exam={user.exam_recital}
                                />
                            </>
                        ) : (
                            <span className="nl-exam-badge" data-tier="none">
                                {t("rankings.examNone")}
                            </span>
                        )}
                        {/* 업적 진열 — 명판 뒤 가운데. 명판 줄이기 폭 계산에는 넣지 않는다(넘치면 다음 줄) */}
                        {achievements ? (
                            <AchievementShowcase summary={achievements} />
                        ) : null}
                        {contributionLevel(user.contribution?.points ?? 0)
                            .level ? (
                            <a href="#profile-contribution" className="nl-tag">
                                <span className="nl-contribution-label__prefix">
                                    {t("contribution.label.prefix")}
                                </span>
                                Lv.
                                {
                                    contributionLevel(
                                        user.contribution?.points ?? 0
                                    ).level
                                }
                            </a>
                        ) : null}
                    </ExamBadgeGroup>
                </div>
                {hasGrades ? (
                    <div
                        id="profile-performance-summary"
                        className="nl-profile-headline"
                        aria-live="polite"
                    >
                        {grade && grade > 0 ? (
                            <dl
                                className="nl-profile-headline__cells"
                                aria-label={`${modeLabel} · ${shownMetric === "rating" ? "Rating" : "Grade"}`}
                            >
                                <div className="nl-profile-headline__grade">
                                    {/* Grade ↔ Rating(2026-09-26 T1) — 라벨 자리의 고르기, 순위 칸도 같이 바뀐다. 이름은 성장 추이 · 최고 기록 전환과 같게(세 언어 같음) */}
                                    <dt>
                                        <CompactSelect
                                            size="sm"
                                            label={t("profile.headlineMetric")}
                                            value={shownMetric}
                                            onValueChange={setMetric}
                                            options={[
                                                {
                                                    value: "grade",
                                                    label: t("profile.grade"),
                                                },
                                                {
                                                    value: "rating",
                                                    label: t("profile.rating"),
                                                    disabled: !standing,
                                                },
                                            ]}
                                        />
                                    </dt>
                                    <dd
                                        className="nl-metric-display nl-toned"
                                        data-tone={gradeBandTone(
                                            shownMetric === "rating" && standing
                                                ? standing.value
                                                : Math.round(grade / 100)
                                        )}
                                    >
                                        {(shownMetric === "rating" && standing
                                            ? standing.exactValue
                                            : grade / 100
                                        ).toLocaleString(locale, {
                                            minimumFractionDigits: 2,
                                            maximumFractionDigits: 2,
                                        })}
                                    </dd>
                                </div>
                                {(
                                    [
                                        [
                                            "world",
                                            "profile.headlineWorld",
                                            shownMetric === "rating"
                                                ? (standing?.world ?? null)
                                                : rank,
                                        ],
                                        [
                                            "country",
                                            "profile.headlineCountry",
                                            shownMetric === "rating"
                                                ? (standing?.country ?? null)
                                                : countryRank,
                                        ],
                                    ] as const
                                ).map(([key, label, value]) => (
                                    <div
                                        key={key}
                                        className="nl-profile-headline__rank"
                                    >
                                        <dt className="nl-control nl-muted">
                                            {t(label)}
                                        </dt>
                                        <dd
                                            className={
                                                value
                                                    ? "nl-metric-display nl-toned"
                                                    : "nl-metric-display nl-muted"
                                            }
                                            data-tone={
                                                value
                                                    ? rankTone(value)
                                                    : undefined
                                            }
                                            data-rank={key}
                                        >
                                            {value
                                                ? `#${value.toLocaleString(locale)}`
                                                : "—"}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        ) : (
                            <p className="nl-body-secondary nl-muted">
                                {t("profile.modeEmpty", { mode: modeLabel })}
                            </p>
                        )}
                    </div>
                ) : null}
                <hr className="nl-profile-identity__rule" />
                {discordValue || arcade || isOwner ? (
                    <div className="nl-profile-identity__accounts">
                        {discordValue ? (
                            <AccountButton
                                label="Discord"
                                item={discordValue}
                                icon={<DiscordIcon />}
                                onlyMe={onlyMe}
                            />
                        ) : null}
                        {arcade ? (
                            <AccountButton
                                label={t("settings.preferredArcade")}
                                item={arcade}
                                icon={<MapPin aria-hidden />}
                                onlyMe={onlyMe}
                            />
                        ) : null}
                        {isOwner ? (
                            <ProfileShareDialog
                                user={user}
                                mode={mode}
                                triggerClassName="nl-profile-identity__account"
                            />
                        ) : null}
                    </div>
                ) : null}
                <div className="nl-profile-identity__nav">
                    {tabs ? (
                        <div className="nl-profile-identity__tabs">{tabs}</div>
                    ) : null}
                    {hasGrades ? (
                        <div className="nl-profile-identity__mode">
                            <SegmentedControl
                                label={t("profile.modeAria")}
                                value={mode}
                                onValueChange={selectMode}
                                options={[
                                    { value: "basic", label: "Basic" },
                                    { value: "recital", label: "Recital" },
                                ]}
                            />
                        </div>
                    ) : null}
                </div>
            </div>
            {showSyncAction ? (
                <div className="nl-profile-identity__recovery">
                    <ButtonLink variant="secondary" href={href("/bookmarklet")}>
                        {t("sync.title")}
                    </ButtonLink>
                </div>
            ) : null}
        </section>
    );
}

function AccountButton({
    label,
    item,
    icon,
    onlyMe,
}: {
    label: string;
    item: { text: string; private: boolean; concealed?: boolean };
    icon: ReactNode;
    onlyMe: string;
}) {
    return (
        <TermHelp
            plain
            ariaLabel={label}
            title={label}
            description={
                item.private && !item.concealed
                    ? `${item.text} (${onlyMe})`
                    : item.text
            }
        >
            <span className="nl-profile-identity__account">
                {item.private ? <Lock aria-hidden /> : icon}
            </span>
        </TermHelp>
    );
}
