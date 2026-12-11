import {
    ChevronRight,
    Eye,
    Link2,
    Monitor,
    Settings,
    UserRound,
} from "lucide-react";
import type { ReactNode } from "react";

import PageContainer, { PageHeading } from "@/components/layout/page-container";
import type { SettingsCategory } from "@/features/settings/schemas/settings-schema";
import { settingsCategorySchema } from "@/features/settings/schemas/settings-schema";
import { cn } from "@/lib/cn";
import type { MessageKey } from "@/lib/i18n/messages";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";

import SettingsLogoutItem from "./settings-logout-item";

const titles: Record<SettingsCategory, MessageKey> = {
    experience: "settings.appearance",
    profile: "settings.profileTitle",
    privacy: "settings.privacy",
    connections: "settings.connections",
    account: "settings.account",
};
const icons: Record<SettingsCategory, typeof Monitor> = {
    experience: Monitor,
    profile: UserRound,
    privacy: Eye,
    connections: Link2,
    account: Settings,
};
const summaries: Record<SettingsCategory, MessageKey> = {
    experience: "settings.experienceSummary",
    profile: "settings.profileSummary",
    privacy: "settings.privacySummary",
    connections: "settings.connectionsSummary",
    account: "settings.accountSummary",
};

export default async function SettingsLayout({
    category,
    authenticated,
    accountHref,
    subpage,
    children,
}: {
    category?: SettingsCategory;
    authenticated: boolean;
    accountHref?: string;
    /** 분류 안 한 단계 아래(연결 아래 뮤즈캣)입니다. 뒤로 링크는 그 분류로 가고, 제목은 하위 쪽이 로고와 함께 그립니다. */
    subpage?: boolean;
    children: ReactNode;
}) {
    const { locale, t } = await getServerI18n();
    const root = localizePath("/settings", locale);
    const current = category ?? "experience";
    const categories = authenticated
        ? settingsCategorySchema.options
        : (["experience"] as const);
    return (
        <PageContainer
            className={cn(
                "nl-settings",
                category ? "nl-settings--detail" : "nl-settings--overview"
            )}
        >
            <div className="nl-settings__overview-heading">
                <PageHeading title={t("settings.overview")} />
            </div>
            <div className="nl-settings__layout">
                <div className="nl-settings__navigation">
                    <nav aria-label={t("settings.overview")}>
                        {categories.map((item) => (
                            <a
                                key={item}
                                href={
                                    item === "account" && accountHref
                                        ? accountHref
                                        : `${root}?category=${item}`
                                }
                                className={cn(
                                    "nl-settings__category",
                                    current === item &&
                                        "nl-settings__category--current"
                                )}
                                aria-current={
                                    category === item ? "page" : undefined
                                }
                            >
                                {(() => {
                                    const Icon = icons[item];
                                    return (
                                        <Icon
                                            className="nl-icon nl-settings__icon"
                                            aria-hidden
                                        />
                                    );
                                })()}
                                <span>
                                    <span className="nl-entity-title nl-settings__name">
                                        {t(titles[item])}
                                    </span>
                                    {/* 넓은 화면 분류 이름은 메뉴 줄 글자(control, 현재 emphasis-label)를 씁니다. */}
                                    <span
                                        className={cn(
                                            "nl-settings__name--wide",
                                            current === item
                                                ? "nl-emphasis-label"
                                                : "nl-control"
                                        )}
                                    >
                                        {t(titles[item])}
                                    </span>
                                    <span className="nl-metadata nl-muted nl-settings__summary">
                                        {t(summaries[item])}
                                    </span>
                                </span>
                                <ChevronRight
                                    className="nl-icon nl-settings__chevron"
                                    aria-hidden
                                />
                            </a>
                        ))}
                        {authenticated ? <SettingsLogoutItem /> : null}
                    </nav>
                </div>
                <div className="nl-settings__detail">
                    {subpage ? null : (
                        <PageHeading title={t(titles[current])} />
                    )}
                    {children}
                </div>
            </div>
        </PageContainer>
    );
}
