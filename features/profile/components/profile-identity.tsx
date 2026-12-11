"use client";

import { Check, ChevronDown, Lock, MapPin } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionMenu from "@/components/ui/action-menu";
import Avatar from "@/components/ui/avatar";
import ButtonLink from "@/components/ui/button-link";
import CompactSelect from "@/components/ui/compact-select";
import CountryMarker from "@/components/ui/country-marker";
import DiscordIcon from "@/components/ui/discord-icon";
import ModalDialog from "@/components/ui/modal-dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import TermHelp from "@/components/ui/term-help";
import type { AchievementSummary } from "@/features/achievements/achievement-definitions";
import AchievementShowcase from "@/features/achievements/components/achievement-showcase";
import { contributionLevel } from "@/features/contributions/contribution-level";
import ExamBadge from "@/features/exams/components/exam-badge";
import ExamBadgeGroup from "@/features/exams/components/exam-badge-group";
import ProfileShareDialog from "@/features/profile/components/profile-share-dialog";
import {
    formatDiscordIdentity,
    formatProfileDate,
} from "@/features/profile/profile-utils";
import type { OwnerPrivateFields } from "@/features/profile/server/owner-private-service";
import type { ProfileHeaderContext } from "@/features/profile/server/profile-overview-service";
import type {
    ProfileMode,
    ProfileUser,
} from "@/features/profile/types/profile";
import { serializeGlobalRankingQuery } from "@/features/rankings/schemas/global-ranking-schema";
import { gradeBandTone, rankTone } from "@/lib/music/score-tone";

/** 정보 줄 값입니다. 공개면 기본 글자색을 쓰고 본인에게만 보이는 값은 흐린 채로 두며 화면 읽기에는 `나에게만 보입니다`를 읽습니다. */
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
 * 프로필 머리는 신원(아바타, 이름, 명판, 라벨, 업적 진열), 정보 두 줄, 모드 세그먼트, 핵심 수치로 이루어집니다.
 * 정보 두 줄은 활동(마지막 플레이, 본인의 동기화)과 계정(Discord, 오락실, NOSTALGIA)이고, 핵심 수치는 공식 Grd를 크게 두고 세계, 국가, 레이팅을 곁들입니다.
 * 모드 이름, 상위 %, 90일 변화는 두지 않습니다(모드는 세그먼트가 말하고 변화는 성장 추이에 있습니다).
 * 넓은 화면은 수치가 머리 오른쪽에 있고 좁으면 메타 줄 아래로 쌓입니다(폰은 세그먼트가 폭 전체를 씁니다). 점수가 비공개면 모드와 수치가 없습니다.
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
    /** 본인에게만 보이는 항목입니다. 공개 설정으로 숨긴 항목이며 자물쇠와 함께 보입니다. */
    privateFields?: OwnerPrivateFields | null;
    /** 본인에게만 보이는 마지막 동기화입니다. 끝났으면 `N일 전`(값)을 보이고 아니면 상태 문장을 보입니다. */
    sync?: { distance: string } | { message: string };
    showSyncAction?: boolean;
    /** 업적 요약으로 머리 진열에 씁니다. */
    achievements?: AchievementSummary | null;
    /** 모드별 레이팅입니다. 점수가 비공개면 null입니다. */
    header: ProfileHeaderContext | null;
    /** 구역 탭입니다. 1056 이상에서 머리 아래 줄(탭과 모드)에 놓입니다. */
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
    const name = user.username || t("common.unnamedUser");
    const discord = user.hide_discord_name
        ? ""
        : formatDiscordIdentity(user.discord_name, user.discord_username);
    const countryRegion =
        user.country === "ko-KR"
            ? "kr"
            : user.country === "ja-JP"
              ? "jp"
              : null;
    const router = useRouter();
    const hasExam = [user.exam_basic, user.exam_recital].some(
        (exam) => exam !== null && exam >= 1 && exam <= 10
    );
    // 공개 값이 있으면 그대로 보이고, 본인에게는 숨긴 값도 비공개 표시로 보입니다.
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
    const modeSwitch = hasGrades ? (
        <SegmentedControl
            label={t("profile.modeAria")}
            value={mode}
            onValueChange={selectMode}
            options={[
                { value: "basic", label: "Basic" },
                { value: "recital", label: "Recital" },
            ]}
        />
    ) : null;
    return (
        <>
            {/* 폰(672 미만)에서는 카드 위 한 행에 왼쪽은 프로필 제목, 오른쪽 끝은 모드 세그먼트를 둡니다(카드 안 모드는 숨깁니다). */}
            <div className="nl-page-heading nl-profile-phone-head">
                <p className="nl-page-title" aria-hidden="true">
                    {t("settings.profileTitle")}
                </p>
                {modeSwitch}
            </div>
            <section
                className="nl-profile-identity"
                aria-labelledby="profile-name"
            >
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
                            {countryRegion ? (
                                <ButtonLink
                                    variant="ghost"
                                    size="icon-sm"
                                    href={href(
                                        `/rankings?${serializeGlobalRankingQuery(
                                            {
                                                mode,
                                                metric: "grade",
                                                region: countryRegion,
                                                page: 1,
                                            }
                                        )}`
                                    )}
                                    aria-label={t("profile.headlineCountry")}
                                >
                                    <CountryMarker
                                        country={user.country}
                                        size="large"
                                    />
                                </ButtonLink>
                            ) : (
                                <CountryMarker
                                    country={user.country}
                                    size="large"
                                />
                            )}
                            {nostalgia ? (
                                <TermHelp
                                    plain
                                    ariaLabel="NOSTALGIA ID"
                                    title="NOSTALGIA ID"
                                    description={
                                        nostalgia.private &&
                                        !nostalgia.concealed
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
                                <span
                                    className="nl-exam-badge"
                                    data-tier="none"
                                >
                                    {t("rankings.examNone")}
                                </span>
                            )}
                            {/* 업적 진열은 명판 뒤 가운데에 둡니다. 명판 줄이기 폭 계산에는 넣지 않습니다(넘치면 다음 줄로 갑니다). */}
                            {achievements ? (
                                <AchievementShowcase summary={achievements} />
                            ) : null}
                            {contributionLevel(user.contribution?.points ?? 0)
                                .level ? (
                                <a
                                    href="#profile-contribution"
                                    className="nl-tag"
                                >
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
                        <ProfileHeadline
                            id="profile-performance-summary"
                            user={user}
                            standings={header?.ratingStandings ?? null}
                            mode={mode}
                        />
                    ) : null}
                    <hr className="nl-profile-identity__rule" />
                    {discordValue || arcade || isOwner ? (
                        <div
                            className="nl-profile-identity__accounts"
                            data-count={
                                [discordValue, arcade, isOwner].filter(Boolean)
                                    .length
                            }
                            data-owner-menu={
                                isOwner && (discordValue || arcade)
                                    ? true
                                    : undefined
                            }
                        >
                            {discordValue ? (
                                <AccountButton
                                    label="Discord"
                                    item={discordValue}
                                    icon={<DiscordIcon />}
                                    onlyMe={onlyMe}
                                    copyValue={
                                        discordValue.concealed
                                            ? undefined
                                            : discordValue.text
                                    }
                                />
                            ) : null}
                            {arcade ? (
                                <AccountButton
                                    label={t("settings.preferredArcade")}
                                    item={arcade}
                                    icon={<MapPin aria-hidden />}
                                    onlyMe={onlyMe}
                                    onOpen={
                                        user.preferredArcade?.slug
                                            ? () =>
                                                  router.push(
                                                      href(
                                                          `/gamecenter/${user.preferredArcade?.slug}`
                                                      )
                                                  )
                                            : undefined
                                    }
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
                    {isOwner && (discordValue || arcade) ? (
                        <OwnerPhoneActions
                            user={user}
                            mode={mode}
                            discord={discordValue}
                            arcade={arcade}
                            onlyMe={onlyMe}
                        />
                    ) : null}
                    <div className="nl-profile-identity__nav">
                        {tabs ? (
                            <div className="nl-profile-identity__tabs">
                                {tabs}
                            </div>
                        ) : null}
                        {hasGrades ? (
                            <div className="nl-profile-identity__mode">
                                {modeSwitch}
                            </div>
                        ) : null}
                    </div>
                </div>
                {showSyncAction ? (
                    <div className="nl-profile-identity__recovery">
                        <ButtonLink
                            variant="secondary"
                            href={href("/bookmarklet")}
                        >
                            {t("sync.title")}
                        </ButtonLink>
                    </div>
                ) : null}
            </section>
            {tabs ? <div className="nl-profile-tabs-out">{tabs}</div> : null}
        </>
    );
}

function AccountButton({
    label,
    item,
    icon,
    onlyMe,
    copyValue,
    onOpen,
}: {
    label: string;
    item: { text: string; private: boolean; concealed?: boolean };
    icon: ReactNode;
    onlyMe: string;
    /** 주면 누름이 이 값을 복사합니다(Discord 태그). */
    copyValue?: string;
    /** 주면 누름이 이동합니다(선호 오락실 상세). */
    onOpen?: () => void;
}) {
    const t = useTranslations();
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(timer);
    }, [copied]);
    function copy(value: string) {
        void navigator.clipboard.writeText(value).then(
            () => {
                setCopied(true);
                toast.success(t("profile.discordCopied"));
            },
            () => toast.error(t("common.copyFailed"))
        );
    }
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
            onActivate={
                copyValue !== undefined ? () => copy(copyValue) : onOpen
            }
        >
            <span className="nl-profile-identity__account">
                {copied ? (
                    <Check aria-hidden />
                ) : item.private ? (
                    <Lock aria-hidden />
                ) : (
                    icon
                )}
            </span>
        </TermHelp>
    );
}

/** 폭 672 미만 본인 보기에서는 이름 행 오른쪽 끝에 공유 단추와 더 보기 단추 둘만 둡니다(폭 고정). 메뉴 항목은 Discord, 선호 오락실, 공유입니다. */
function OwnerPhoneActions({
    user,
    mode,
    discord,
    arcade,
    onlyMe,
}: {
    user: ProfileUser;
    mode: ProfileMode;
    discord: { text: string; private: boolean; concealed?: boolean } | null;
    arcade: { text: string; private: boolean; concealed?: boolean } | null;
    onlyMe: string;
}) {
    const t = useTranslations();
    const [shareOpen, setShareOpen] = useState(false);
    const [valueOpen, setValueOpen] = useState<"discord" | "arcade" | null>(
        null
    );
    const shown = valueOpen === "discord" ? discord : arcade;
    const shownLabel =
        valueOpen === "discord" ? "Discord" : t("settings.preferredArcade");
    const items = [
        discord
            ? { label: "Discord", onSelect: () => setValueOpen("discord") }
            : null,
        arcade
            ? {
                  label: t("settings.preferredArcade"),
                  onSelect: () => setValueOpen("arcade"),
              }
            : null,
        { label: t("profile.share"), onSelect: () => setShareOpen(true) },
    ].filter((item) => item !== null);
    return (
        <div className="nl-profile-identity__phone-actions" data-count={2}>
            <ProfileShareDialog
                user={user}
                mode={mode}
                triggerClassName="nl-profile-identity__account"
            />
            <ActionMenu label={t("profile.more")} items={items} />
            <ProfileShareDialog
                user={user}
                mode={mode}
                open={shareOpen}
                onOpenChange={setShareOpen}
            />
            <ModalDialog
                open={valueOpen !== null}
                onOpenChange={(next) => {
                    if (!next) setValueOpen(null);
                }}
                title={shownLabel}
                size="small"
            >
                {shown
                    ? shown.private && !shown.concealed
                        ? `${shown.text} (${onlyMe})`
                        : shown.text
                    : null}
            </ModalDialog>
        </div>
    );
}

/** 핵심 수치 띠(Grade 고르기, 세계 순위, 국가 순위)입니다. 머리 안과 폰 개요 탭 면에서 같은 모양으로 씁니다. */
export function ProfileHeadline({
    id,
    user,
    standings,
    mode,
}: {
    id?: string;
    user: ProfileUser;
    standings: ProfileHeaderContext["ratingStandings"] | null;
    mode: ProfileMode;
}) {
    const locale = useLocale();
    const t = useTranslations();
    const grade = mode === "basic" ? user.grade_basic : user.grade_recital;
    const [metric, setMetric] = useState<"grade" | "rating">("grade");
    const standing = standings?.[mode] ?? null;
    // 그 모드 레이팅이 없으면 공식 Grd로 되돌아갑니다.
    const shownMetric = metric === "rating" && standing ? "rating" : "grade";
    const rank = mode === "basic" ? user.rank_basic : user.rank_recital;
    const countryRank =
        mode === "basic" ? user.rank_basic_country : user.rank_recital_country;
    const modeLabel = mode === "basic" ? "Basic" : "Recital";
    return (
        <div id={id} className="nl-profile-headline" aria-live="polite">
            {grade && grade > 0 ? (
                <dl
                    className="nl-profile-headline__cells"
                    aria-label={`${modeLabel} · ${shownMetric === "rating" ? "Rating" : "Grade"}`}
                >
                    <div className="nl-profile-headline__grade">
                        {/* Grade와 Rating 전환입니다. 라벨 자리의 고르기가 바뀌면 순위 칸도 같이 바뀝니다. 이름은 성장 추이, 최고 기록 전환과 같습니다(세 언어 모두 같습니다). */}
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
                        <div key={key} className="nl-profile-headline__rank">
                            <dt className="nl-control nl-muted">{t(label)}</dt>
                            <dd
                                className={
                                    value
                                        ? "nl-metric-display nl-toned"
                                        : "nl-metric-display nl-muted"
                                }
                                data-tone={value ? rankTone(value) : undefined}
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
                    {t("profile.modeEmpty", {
                        mode: modeLabel,
                    })}
                </p>
            )}
        </div>
    );
}
