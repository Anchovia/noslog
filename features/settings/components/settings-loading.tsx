import { ChevronRight } from "lucide-react";

import { foundationButtonClass } from "@/components/ui/button";
import DiscordIcon from "@/components/ui/discord-icon";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import { ACHIEVEMENT_SHOWCASE_SIZE } from "@/features/achievements/achievement-definitions";
import { PINNED_RECORD_LIMIT } from "@/features/profile/schemas/pinned-record-schema";
import type { SettingsPrivacyValues } from "@/features/settings/schemas/settings-schema";
import {
    PRIVACY_HELP,
    settingsPrivacySchema,
} from "@/features/settings/schemas/settings-schema";
import { cn } from "@/lib/cn";
import { getServerI18n } from "@/lib/i18n/server";

type Translate = Awaited<ReturnType<typeof getServerI18n>>["t"];

/** 버튼 자리입니다. 실제 버튼 클래스를 쓰고 글자로 크기를 잡으며 글자는 숨깁니다(글자 길이에 따라 폭이 달라 줄이 튀지 않게 합니다). */
function ButtonSkeleton({ label }: { label: string }) {
    return (
        <span
            className={cn(
                foundationButtonClass({ variant: "secondary" }),
                "nl-skeleton nl-settings__skeleton-button"
            )}
        >
            {label}
        </span>
    );
}

function ProfileRows({ t }: { t: Translate }) {
    return (
        <>
            <div className="nl-settings__rows">
                <div className="nl-settings__row nl-settings__row--stack nl-focus-inset nl-forced-press">
                    <div className="nl-settings__row-lead">
                        <span className="nl-avatar nl-avatar--medium nl-skeleton" />
                        <div className="nl-settings__row-copy">
                            <div className="nl-field">
                                <p className="nl-field__label">
                                    {t("settings.avatar")}
                                </p>
                                <p className="nl-field__help">
                                    {t("settings.avatarFormat")}
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="nl-settings__actions">
                        <ButtonSkeleton label={t("settings.changePhoto")} />
                    </div>
                </div>
                <div className="nl-field">
                    <p className="nl-field__label">
                        {t("onboarding.nickname")}
                    </p>
                    <div className="nl-settings__inline-save">
                        <span className="nl-input nl-skeleton nl-skeleton-control" />
                    </div>
                    <p className="nl-field__help">
                        {t("onboarding.nicknameHelp")}
                    </p>
                </div>
                <div className="nl-settings__row">
                    <p className="nl-control">{t("settings.nostalgiaName")}</p>
                    <SkeletonText className="nl-control" width="m" />
                </div>
                <div className="nl-settings__row">
                    <p className="nl-control">{t("onboarding.country")}</p>
                    <ButtonSkeleton label={t("onboarding.country.global")} />
                </div>
                <div className="nl-settings__zone">
                    <p className="nl-control">
                        {t("settings.preferredArcade")}
                    </p>
                    <div className="nl-settings__arcade-row">
                        <p className="nl-control nl-muted">
                            <SkeletonText
                                className="nl-control"
                                sample={t("settings.none")}
                            />
                        </p>
                        <div className="nl-settings__actions">
                            <ButtonSkeleton
                                label={t("settings.changeArcade")}
                            />
                        </div>
                    </div>
                </div>
                <div className="nl-settings__zone">
                    <p className="nl-field__label">
                        {t("achievement.settings.label")}
                    </p>
                    <div className="nl-settings__arcade-row">
                        <p className="nl-achievement-settings__value">
                            <span
                                className="nl-achievement-hex"
                                data-size="inline"
                                data-locked=""
                                aria-hidden
                            />
                        </p>
                        <div className="nl-settings__actions">
                            <ButtonSkeleton
                                label={t("achievement.settings.change")}
                            />
                        </div>
                    </div>
                    <p className="nl-field__help">
                        {t("achievement.settings.help", {
                            max: ACHIEVEMENT_SHOWCASE_SIZE,
                        })}
                    </p>
                </div>
                {(["basic", "recital"] as const).map((mode) => (
                    <div key={mode} className="nl-settings__zone">
                        <p className="nl-field__label">
                            {t(`profile.pinned.title.${mode}`)}
                        </p>
                        <div className="nl-settings__arcade-row">
                            <p className="nl-control nl-muted">
                                <SkeletonText
                                    className="nl-control"
                                    sample={t("settings.none")}
                                />
                            </p>
                            <div className="nl-settings__actions">
                                <ButtonSkeleton
                                    label={t("achievement.settings.change")}
                                />
                            </div>
                        </div>
                        <p className="nl-field__help">
                            {t("profile.pinned.help", {
                                max: PINNED_RECORD_LIMIT,
                            })}
                        </p>
                    </div>
                ))}
            </div>
            <div className="nl-settings__save">
                <div className="nl-settings__foot">
                    <span className="nl-control nl-link">
                        {t("settings.viewProfile")}
                    </span>
                </div>
            </div>
        </>
    );
}

function PrivacyRows({ t }: { t: Translate }) {
    const keys = Object.keys(
        settingsPrivacySchema.shape
    ) as (keyof SettingsPrivacyValues)[];
    return (
        <div className="nl-settings__rows">
            {keys.map((key) => {
                const help = PRIVACY_HELP[key];
                return (
                    <div
                        key={key}
                        className="nl-settings__row nl-focus-inset nl-forced-press"
                    >
                        <div className="nl-settings__row-copy">
                            <p className="nl-control">{t(`settings.${key}`)}</p>
                            {help ? (
                                <p className="nl-metadata nl-muted">
                                    {t(help)}
                                </p>
                            ) : null}
                        </div>
                        <span className="nl-skeleton nl-settings__skeleton-switch" />
                    </div>
                );
            })}
        </div>
    );
}

function ConnectionRows({ t }: { t: Translate }) {
    return (
        <div className="nl-settings__rows">
            <div className="nl-settings__row nl-focus-inset nl-forced-press">
                <div className="nl-settings__row-lead">
                    <span className="nl-settings__logo">
                        <DiscordIcon />
                    </span>
                    <div className="nl-settings__row-copy">
                        <p className="nl-control">Discord</p>
                        <SkeletonText className="nl-metadata" width="m" />
                    </div>
                </div>
                <ChevronRight
                    className="nl-settings__row-chevron"
                    aria-hidden
                />
            </div>
            <div className="nl-settings__row nl-focus-inset nl-forced-press">
                <div className="nl-settings__row-lead">
                    <span className="nl-settings__logo nl-settings__logo--mark nl-emphasis-label">
                        M
                    </span>
                    <div className="nl-settings__row-copy">
                        <p className="nl-control">
                            {t("partner.settings.musecat")}
                        </p>
                        <SkeletonText className="nl-metadata" width="m" />
                    </div>
                </div>
                <ChevronRight
                    className="nl-settings__row-chevron"
                    aria-hidden
                />
            </div>
        </div>
    );
}

/** 연결 상세 머리는 로고 원, 이름(고정 글자), 메타 줄 자리로 이뤄집니다. */
function ConnectionDetailHead({
    partner,
    t,
}: {
    partner: "discord" | "musecat";
    t: Translate;
}) {
    return (
        <div className="nl-settings__row-lead">
            {partner === "discord" ? (
                <span className="nl-settings__logo">
                    <DiscordIcon />
                </span>
            ) : (
                <span className="nl-settings__logo nl-settings__logo--mark nl-emphasis-label">
                    M
                </span>
            )}
            <div className="nl-settings__row-copy">
                <p className="nl-section-title">
                    {partner === "discord"
                        ? "Discord"
                        : t("partner.settings.musecat")}
                </p>
                <SkeletonText className="nl-metadata" width="l" />
            </div>
        </div>
    );
}

/** 상세 항목 상자는 항목 이름을 실제 글자로 두고 오른쪽 값만 스켈레톤으로 둡니다(값이 없는 줄은 이름만 둡니다). */
function DetailRows({
    labels,
    withValue,
}: {
    labels: string[];
    withValue: boolean;
}) {
    return (
        <ul className="nl-settings__rows">
            {labels.map((label) => (
                <li
                    key={label}
                    className="nl-settings__row nl-focus-inset nl-forced-press"
                >
                    <span className="nl-control">{label}</span>
                    {withValue ? (
                        <SkeletonText className="nl-control" width="s" />
                    ) : null}
                </li>
            ))}
        </ul>
    );
}

function DiscordDetail({ t }: { t: Translate }) {
    return (
        <>
            <ConnectionDetailHead partner="discord" t={t} />
            <section className="nl-settings__zone nl-settings__zone--compact">
                <p className="nl-component-title">
                    {t("settings.discordScopeTitle")}
                </p>
                <DetailRows
                    labels={(["id", "name", "avatar"] as const).map((scope) =>
                        t(`settings.discordScope.${scope}`)
                    )}
                    withValue={false}
                />
            </section>
            <div className="nl-settings__zone nl-settings__zone--compact">
                <div className="nl-button-row">
                    <ButtonSkeleton label={t("settings.refreshDiscord")} />
                </div>
                <div className="nl-button-row">
                    <ButtonSkeleton label={t("settings.changeLoginAccount")} />
                </div>
            </div>
        </>
    );
}

function MusecatDetail({ t }: { t: Translate }) {
    return (
        <>
            <ConnectionDetailHead partner="musecat" t={t} />
            <section className="nl-settings__zone nl-settings__zone--compact">
                <p className="nl-component-title">
                    {t("partner.settings.sharedTitle")}
                </p>
                <DetailRows
                    labels={(["summary", "ranks", "recent_plays"] as const).map(
                        (item) => t(`partner.consent.item.${item}`)
                    )}
                    withValue
                />
                <p className="nl-metadata nl-muted">
                    {t("partner.settings.followsPrivacy")}
                </p>
                <div className="nl-button-row">
                    <ButtonSkeleton label={t("partner.settings.editShared")} />
                </div>
            </section>
            <hr className="nl-musecat-rule" />
            <section className="nl-settings__zone nl-settings__zone--compact">
                <p className="nl-component-title">
                    {t("partner.settings.musecatAccountTitle")}
                </p>
                <DetailRows
                    labels={(["arcades", "reports", "favorites"] as const).map(
                        (scope) => t(`partner.settings.scope.${scope}`)
                    )}
                    withValue
                />
                <SkeletonText className="nl-metadata" width="m" />
            </section>
            <hr className="nl-musecat-rule" />
            <div className="nl-button-row">
                <ButtonSkeleton label={t("partner.settings.disconnect")} />
            </div>
        </>
    );
}

function AccountRows({ t }: { t: Translate }) {
    return (
        <>
            <div className="nl-settings__zone">
                <div className="nl-settings__rows">
                    <div className="nl-settings__row nl-focus-inset nl-forced-press">
                        <span className="nl-settings__row-copy">
                            <span className="nl-control">
                                {t("settings.deleteTitle")}
                            </span>
                            <span className="nl-metadata nl-muted">
                                {t("settings.deleteDescription")}{" "}
                                {t("settings.deleteIrreversible")}
                            </span>
                        </span>
                        <ChevronRight className="nl-settings__row-chevron" />
                    </div>
                </div>
                <p className="nl-control">{t("footer.privacy")}</p>
            </div>
        </>
    );
}

/**
 * 설정 분류 불러오기는 상세와 같은 줄 목록 틀(`nl-settings__rows`, `nl-settings__row`)을 그대로 씁니다.
 * 고정된 라벨, 설명, 로고는 실제 글자로 두고 값, 사진, 조작부 자리만 스켈레톤으로 둡니다. 프로필은 닉네임 칸(라벨 위)까지 둡니다.
 * 안내 문장은 화면 읽기에만 둡니다.
 */
export default async function SettingsLoading({
    category,
    partner,
}: {
    category: "profile" | "privacy" | "connections" | "account";
    partner?: string;
}) {
    const { t } = await getServerI18n();
    return (
        <div
            className="nl-settings__form nl-stack nl-stack--24 nl-settings__loading"
            aria-busy="true"
        >
            <LoadingStatus
                label={t(
                    category === "profile"
                        ? "profile.loading"
                        : "common.loading"
                )}
            />
            <div
                className="nl-settings__form nl-stack nl-stack--24"
                aria-hidden="true"
            >
                {category === "profile" ? (
                    <ProfileRows t={t} />
                ) : category === "privacy" ? (
                    <PrivacyRows t={t} />
                ) : category === "connections" && partner === "discord" ? (
                    <DiscordDetail t={t} />
                ) : category === "connections" && partner === "musecat" ? (
                    <MusecatDetail t={t} />
                ) : category === "connections" ? (
                    <ConnectionRows t={t} />
                ) : (
                    <AccountRows t={t} />
                )}
            </div>
        </div>
    );
}
