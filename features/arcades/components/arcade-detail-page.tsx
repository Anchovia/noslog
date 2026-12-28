"use client";

import {
    Clock,
    Coins,
    Copy,
    ExternalLink,
    Globe,
    Heart,
    Info,
    MapPin,
    Phone,
    Search,
    X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import {
    clearPreferredArcade,
    setPreferredArcade,
} from "@/app/(site)/gamecenter/actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import AreaTabs from "@/components/ui/area-tabs";
import ButtonLink from "@/components/ui/button-link";
import DirectionsIcon from "@/components/ui/directions-icon";
import Disclosure from "@/components/ui/disclosure";
import { normalizeArcadeBusinessHours } from "@/features/arcades/arcade-details";
import {
    arcadeCabinetSummary,
    arcadeDirections,
    arcadeOpenState,
    arcadeScheduleHint,
    formatArcadePrice,
} from "@/features/arcades/arcade-discovery";
import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";
import type { ArcadeMapPin } from "@/features/arcades/types/arcade-geography";

import ArcadeCabinetTile from "./arcade-cabinet-tile";
import {
    ArcadeFacilityOverview,
    ArcadeFacilityTab,
} from "./arcade-facility-tab";
import ArcadeHours from "./arcade-hours";
import ArcadePanelFrame from "./arcade-panel-frame";
import ArcadePhotos from "./arcade-photos";
import ArcadeReportDialog from "./arcade-report-dialog";

/**
 * 오락실 상세는 모든 폭이 같은 패널 틀(사진 + 검색 줄, 이름, 개요, 기체, 시설 탭, 동작 줄은 몸 안)을 씁니다.
 * 1056 이상은 지도 왼쪽 패널 안에, 그 아래는 지도 없는 별도 쪽에 놓입니다. 선호 인원은 하트 옆 숫자입니다.
 */
export default function ArcadeDetailPage({
    arcade,
    appKey,
    isAuthenticated,
    preferredArcadeId,
    all,
}: {
    all: ArcadeMapPin[];
    arcade: PublicArcade;
    appKey: string;
    isAuthenticated: boolean;
    preferredArcadeId: number | null;
}) {
    const locale = useLocale();
    const href = useLocalizedHref();
    const t = useTranslations();
    const [tab, setTab] = useState<"overview" | "cabinets" | "facilities">(
        "overview"
    );
    const [now, setNow] = useState(() => new Date());
    const [preferred, setPreferred] = useState(preferredArcadeId === arcade.id);
    const [busy, startTransition] = useTransition();
    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 60_000);
        return () => window.clearInterval(timer);
    }, []);
    const directions = arcadeDirections(arcade);
    const open = arcadeOpenState(arcade, now);
    const hint = arcadeScheduleHint(arcade, now);
    const summary = arcadeCabinetSummary(arcade);
    const loginHref = `${href("/login")}?returnTo=${encodeURIComponent(href(`/gamecenter/${arcade.slug}`))}`;
    const price = formatArcadePrice(arcade, locale, (count) =>
        t("arcades.coins", { count })
    );
    const hasHours = Boolean(
        arcade.hours || normalizeArcadeBusinessHours(arcade.legacyHours)
    );
    const telephone = arcade.phone?.replace(/[^+\d]/g, "");
    const openLabel = t(
        open === "unknown"
            ? "arcades.hoursUnknown"
            : open === "open"
              ? "arcades.open"
              : "arcades.closed"
    );
    const hintLabel = hint
        ? hint.kind === "closes"
            ? t("arcades.closesAt", { time: hint.time })
            : t("arcades.opensAt", { time: hint.time })
        : null;
    // 누르면 지정하고, 채운 하트를 다시 누르면 해제합니다.
    // 결과 알림은 공용 토스트입니다.
    function togglePreferred() {
        const clearing = preferred;
        startTransition(async () => {
            const result = await (
                clearing ? clearPreferredArcade : setPreferredArcade
            )(arcade.id, locale).catch(() => ({
                success: false as const,
                message: t(
                    clearing
                        ? "arcades.unsetPreferredFailed"
                        : "arcades.preferredFailed"
                ),
            }));
            if (!result.success) {
                toast.error(result.message);
                return;
            }
            toast.success(result.message);
            // 액션이 updateTag를 불러 같은 응답에 이 페이지를 다시 그려 옵니다. 선호 인원도 같이 옵니다.
            setPreferred(!clearing);
        });
    }
    // 주소 복사 결과는 공용 토스트로 알립니다. 정보 행 사이에 글줄을 끼워 배치를 흔들지 않습니다.
    async function copyAddress() {
        if (!arcade.address) return;
        try {
            await navigator.clipboard.writeText(arcade.address);
            toast.success(t("arcades.addressCopied"));
        } catch {
            toast.error(t("arcades.copyFailed"));
        }
    }

    // 선호 인원은 3명 이상일 때만 하트 옆 숫자로 보여 줍니다(개인이 드러나지 않게 서버가 3명 미만은 null로 줍니다).
    const preferredCount = arcade.preferredCount;
    const withPreferredCount = (label: string) =>
        preferredCount === null
            ? label
            : `${label} · ${t("arcades.preferredPeople", { count: preferredCount })}`;
    const preferLabel =
        preferredCount === null
            ? t("arcades.preferLabel")
            : `${t("arcades.preferLabel")} ${preferredCount}`;
    const actions = (
        <div className="nl-arcade-detail__actions">
            <div className="nl-arcade-action">
                {directions ? (
                    <ButtonLink
                        plain
                        size="icon-lg"
                        className="nl-arcade-action__circle"
                        href={directions}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${t("arcades.directions")} · ${t("shell.externalLink")}`}
                    >
                        <DirectionsIcon className="nl-icon" aria-hidden />
                    </ButtonLink>
                ) : (
                    <ActionButton
                        disabled
                        size="icon-lg"
                        className="nl-arcade-action__circle"
                        aria-label={t("arcades.directions")}
                    >
                        <DirectionsIcon className="nl-icon" aria-hidden />
                    </ActionButton>
                )}
                <span className="nl-caption nl-caption--medium">
                    {t("arcades.directions")}
                </span>
            </div>
            <div className="nl-arcade-action">
                {isAuthenticated ? (
                    <ActionButton
                        variant="secondary"
                        size="icon-lg"
                        className="nl-arcade-action__circle"
                        busy={busy}
                        aria-pressed={preferred}
                        aria-label={withPreferredCount(
                            t("arcades.setPreferred")
                        )}
                        title={t(
                            preferred
                                ? "arcades.unsetPreferred"
                                : "arcades.setPreferred"
                        )}
                        data-active={preferred || undefined}
                        onClick={togglePreferred}
                    >
                        {busy ? null : (
                            <Heart className="nl-icon" aria-hidden />
                        )}
                    </ActionButton>
                ) : (
                    <ButtonLink
                        variant="secondary"
                        size="icon-lg"
                        className="nl-arcade-action__circle"
                        href={loginHref}
                        aria-label={withPreferredCount(
                            t("arcades.loginToSetPreferred")
                        )}
                        title={t("arcades.loginToSetPreferred")}
                    >
                        <Heart className="nl-icon" aria-hidden />
                    </ButtonLink>
                )}
                <span className="nl-caption nl-caption--medium">
                    {preferLabel}
                </span>
            </div>
            <div className="nl-arcade-action">
                <ArcadeReportDialog
                    arcade={arcade}
                    isAuthenticated={isAuthenticated}
                    iconOnly
                />
                <span className="nl-caption nl-caption--medium">
                    {t("arcades.report")}
                </span>
            </div>
        </div>
    );

    const facts = (
        <ul className="nl-arcade-facts">
            <li className="nl-arcade-fact">
                <MapPin className="nl-icon-small" aria-hidden />
                {arcade.address ? (
                    <button
                        type="button"
                        className="nl-arcade-fact__action nl-body"
                        onClick={copyAddress}
                        aria-label={`${arcade.address} · ${t("arcades.copyAddress")}`}
                    >
                        <span className="nl-arcade-fact__value">
                            {arcade.address}
                        </span>
                        <span className="nl-arcade-fact__tail">
                            <Copy className="nl-icon" aria-hidden />
                        </span>
                    </button>
                ) : (
                    <span className="nl-arcade-fact__value nl-body nl-muted">
                        {t("arcades.addressPending")}
                    </span>
                )}
            </li>
            <li className="nl-arcade-fact">
                <Clock className="nl-icon-small" aria-hidden />
                {hasHours ? (
                    <Disclosure
                        compact
                        className="nl-arcade-fact__value"
                        title={
                            <span className="nl-body">
                                <span className="sr-only">
                                    {t("arcades.hours")} ·{" "}
                                </span>
                                <span
                                    className="nl-arcade-detail__open"
                                    data-open={open === "open" || undefined}
                                >
                                    {openLabel}
                                </span>
                                {hintLabel ? (
                                    <span className="nl-muted">
                                        {" "}
                                        · {hintLabel}
                                    </span>
                                ) : null}
                            </span>
                        }
                    >
                        <ArcadeHours arcade={arcade} now={now} />
                    </Disclosure>
                ) : (
                    <span className="nl-arcade-fact__value nl-body nl-muted">
                        {t("arcades.hoursUnknown")}
                    </span>
                )}
            </li>
            {price ? (
                <li className="nl-arcade-fact">
                    <Coins className="nl-icon-small" aria-hidden />
                    <span className="nl-arcade-fact__value nl-body">
                        <span className="sr-only">{t("arcades.price")} · </span>
                        {price}
                    </span>
                </li>
            ) : null}
            {arcade.phone ? (
                <li className="nl-arcade-fact">
                    <Phone className="nl-icon" aria-hidden />
                    <span className="nl-arcade-fact__value nl-body">
                        <span className="sr-only">{t("arcades.phone")} · </span>
                        {telephone && /\d/.test(telephone) ? (
                            <a className="nl-link" href={`tel:${telephone}`}>
                                {arcade.phone}
                            </a>
                        ) : (
                            arcade.phone
                        )}
                    </span>
                </li>
            ) : null}
            {arcade.website ? (
                <li className="nl-arcade-fact">
                    <Globe className="nl-icon" aria-hidden />
                    <span className="nl-arcade-fact__value nl-body">
                        <span className="sr-only">
                            {t("arcades.website")} ·{" "}
                        </span>
                        <a
                            className="nl-link nl-arcade-fact__link"
                            href={arcade.website}
                        >
                            {arcade.website.replace(/^https?:\/\//, "")}
                            <ExternalLink
                                className="nl-icon-small"
                                aria-hidden
                            />
                            <span className="sr-only">
                                {" "}
                                · {t("shell.externalLink")}
                            </span>
                        </a>
                    </span>
                </li>
            ) : null}
            {arcade.notes ? (
                <li className="nl-arcade-fact">
                    <Info className="nl-icon" aria-hidden />
                    <span className="nl-arcade-fact__value nl-body">
                        <span className="sr-only">{t("arcades.notes")} · </span>
                        {arcade.notes}
                    </span>
                </li>
            ) : null}
        </ul>
    );
    const gameHead = <span className="nl-entity-title">NOSTALGIA</span>;
    const cabinetTiles = (
        <ul className="nl-arcade-tiles">
            {arcade.cabinets.map((cabinet) => (
                <ArcadeCabinetTile
                    key={cabinet.id}
                    arcade={arcade}
                    cabinet={cabinet}
                    now={now}
                />
            ))}
        </ul>
    );
    const noCabinetInfo = (
        <p className="nl-body-secondary nl-muted">
            {t("arcades.noCabinetInfo")} · {t("arcades.reportInfo")}
        </p>
    );
    const cabinetBlock = summary.total ? (
        <>
            <div className="nl-arcade-detail__game">
                <h2 className="nl-entity-title">NOSTALGIA</h2>
            </div>
            {cabinetTiles}
        </>
    ) : (
        noCabinetInfo
    );
    const cabinetGroups = summary.total ? (
        <Disclosure title={gameHead} open>
            {cabinetTiles}
        </Disclosure>
    ) : (
        noCabinetInfo
    );
    return (
        <ArcadePanelFrame appKey={appKey} arcade={arcade} all={all}>
            <div className="nl-arcade-panel">
                <div className="nl-arcade-panel__photo">
                    <ArcadePhotos photos={arcade.photos} panel />
                    <div className="nl-arcade-panel__search">
                        <Link
                            href={href("/gamecenter")}
                            className="nl-arcade-panel__search-name"
                            aria-label={`${t("arcades.list")} · ${arcade.name}`}
                        >
                            <Search className="nl-icon" aria-hidden />
                            <span
                                className="nl-entity-title"
                                lang={arcade.nativeLanguage ?? undefined}
                            >
                                {arcade.name}
                            </span>
                        </Link>
                        <Link
                            href={href("/gamecenter")}
                            className="nl-arcade-panel__search-close"
                            aria-label={t("common.close")}
                        >
                            <X className="nl-icon" aria-hidden />
                        </Link>
                    </div>
                </div>
                <h1
                    className="nl-page-title nl-arcade-panel__name"
                    lang={arcade.nativeLanguage ?? undefined}
                >
                    {arcade.name}
                </h1>
                <AreaTabs
                    value={tab}
                    onValueChange={setTab}
                    label={t("arcades.panelTabsAria")}
                    options={[
                        {
                            value: "overview",
                            label: t("arcades.tabOverview"),
                        },
                        { value: "cabinets", label: t("arcades.cabinets") },
                        {
                            value: "facilities",
                            label: t("arcades.facilities"),
                        },
                    ]}
                >
                    <div className="nl-arcade-panel__actions">{actions}</div>
                    <div className="nl-arcade-panel__band" aria-hidden />
                    {tab === "overview" ? (
                        <>
                            <div className="nl-arcade-panel__section">
                                {facts}
                            </div>
                            <div
                                className="nl-arcade-panel__band"
                                aria-hidden
                            />
                            <div className="nl-arcade-panel__section">
                                {cabinetBlock}
                            </div>
                            {arcade.facilities.length ? (
                                <>
                                    <div
                                        className="nl-arcade-panel__band"
                                        aria-hidden
                                    />
                                    <ArcadeFacilityOverview
                                        facilities={arcade.facilities}
                                        onViewAll={() => setTab("facilities")}
                                    />
                                </>
                            ) : null}
                        </>
                    ) : tab === "cabinets" ? (
                        <>
                            <div className="nl-arcade-panel__section">
                                <h2 className="nl-section-title">
                                    {t("arcades.cabinetStatus")}
                                </h2>
                                {cabinetGroups}
                            </div>
                        </>
                    ) : (
                        <ArcadeFacilityTab
                            facilities={arcade.facilities}
                            absent={arcade.facilitiesAbsent}
                            notes={arcade.facilityNotes}
                        />
                    )}
                </AreaTabs>
            </div>
        </ArcadePanelFrame>
    );
}
