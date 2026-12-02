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
    Play,
    Search,
    X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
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
import PageContainer from "@/components/layout/page-container";
import ActionButton from "@/components/ui/action-button";
import AreaTabs from "@/components/ui/area-tabs";
import ButtonLink from "@/components/ui/button-link";
import DirectionsIcon from "@/components/ui/directions-icon";
import IntentLink from "@/components/ui/intent-link";
import { StatusMessage } from "@/components/ui/status-message";
import { normalizeArcadeBusinessHours } from "@/features/arcades/arcade-details";
import {
    arcadeCabinetSummary,
    arcadeDirections,
    arcadeOpenState,
    arcadeScheduleHint,
    daysAgo,
    formatArcadePrice,
} from "@/features/arcades/arcade-discovery";
import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";
import type { RecentCabinetCheck } from "@/features/arcades/server/cabinet-check-service";
import useMediaQuery from "@/lib/hooks/use-media-query";

import ArcadeCabinetTile from "./arcade-cabinet-tile";
import ArcadeDiscoveryMap from "./arcade-discovery-map";
import {
    ArcadeFacilityOverview,
    ArcadeFacilityTab,
} from "./arcade-facility-tab";
import ArcadeHours from "./arcade-hours";
import ArcadePanelFrame from "./arcade-panel-frame";
import ArcadePhotos from "./arcade-photos";
import ArcadeReportDialog from "./arcade-report-dialog";
import { ArcadeFacilities } from "./arcade-traits";
import LazyLocationMap from "./lazy-location-map";

/**
 * 오락실 상세 — 사진(없으면 자리표시자) → 이름·상태 → 정보 행(주소·영업시간·요금·연락처) → 위치 → 기체.
 * 액션(길찾기 · 선호 · 제보)은 1056 미만 화면 아래 고정 바, 1056+ 는 레일 첫 상자. 선호 인원은 하트 옆 숫자.
 */
export default function ArcadeDetailPage({
    arcade,
    appKey,
    isAuthenticated,
    preferredArcadeId,
    recentChecks = [],
    all,
}: {
    all: PublicArcade[];
    arcade: PublicArcade;
    appKey: string;
    isAuthenticated: boolean;
    preferredArcadeId: number | null;
    recentChecks?: RecentCabinetCheck[];
}) {
    const locale = useLocale();
    const href = useLocalizedHref();
    const t = useTranslations();
    const hoursId = useId();
    const wide = useMediaQuery("(min-width: 1056px)");
    const [tab, setTab] = useState<"overview" | "cabinets" | "facilities">(
        "overview"
    );
    const [now, setNow] = useState(() => new Date());
    const [preferred, setPreferred] = useState(preferredArcadeId === arcade.id);
    const [hoursOpen, setHoursOpen] = useState(false);
    const [notice, setNotice] = useState<{
        success: boolean;
        message: string;
    } | null>(null);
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
    const hasLocation = arcade.latitude !== null && arcade.longitude !== null;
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
    // 누르면 지정, 채운 하트를 다시 누르면 해제.
    // 결과 알림은 1056+ 레일 안 상자, 그 아래 폭은 하단 바 위 공용 토스트(바 위에 상자를 쌓지 않는다)
    function togglePreferred() {
        const clearing = preferred;
        const inRail = window.matchMedia("(min-width: 1056px)").matches;
        setNotice(null);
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
            if (inRail) setNotice(result);
            else if (result.success) toast.success(result.message);
            else toast.error(result.message);
            if (!result.success) return;
            // 액션이 updateTag 를 불러 같은 응답에 이 페이지를 다시 그려 온다(선호 인원 포함)
            setPreferred(!clearing);
        });
    }
    // 주소 복사 결과는 공용 토스트 — 정보 행 사이에 글줄을 끼워 배치를 흔들지 않는다
    async function copyAddress() {
        if (!arcade.address) return;
        try {
            await navigator.clipboard.writeText(arcade.address);
            toast.success(t("arcades.addressCopied"));
        } catch {
            toast.error(t("arcades.copyFailed"));
        }
    }

    // 선호 인원 — 3명 이상일 때만 하트 옆 숫자(개인이 드러나지 않게 서버가 3명 미만은 null)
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
                    <button
                        type="button"
                        className="nl-arcade-fact__action nl-disclosure-row nl-body"
                        aria-expanded={hoursOpen}
                        aria-controls={hoursId}
                        onClick={() => setHoursOpen((value) => !value)}
                    >
                        <span className="nl-arcade-fact__value">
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
                                <span className="nl-muted"> · {hintLabel}</span>
                            ) : null}
                        </span>
                        <Play
                            className="nl-icon-small nl-disclosure__chevron"
                            aria-hidden
                        />
                    </button>
                ) : (
                    <span className="nl-arcade-fact__value nl-body nl-muted">
                        {t("arcades.hoursUnknown")}
                    </span>
                )}
            </li>
            {hasHours ? (
                <li
                    id={hoursId}
                    className="nl-arcade-fact__detail nl-disclosure-panel"
                    hidden={!hoursOpen}
                >
                    <ArcadeHours arcade={arcade} now={now} />
                </li>
            ) : null}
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
    const cabinetNote = summary.total ? (
        <p className="nl-control">{t("arcades.cabinetNote")}</p>
    ) : null;
    const cabinetBlock = (
        <>
            {summary.total ? (
                <>
                    <div className="nl-arcade-detail__game">
                        <h2 className="nl-entity-title">NOSTALGIA</h2>
                        <p className="nl-control">
                            <span>
                                {t("arcades.cabinetSummaryTotal", {
                                    count: summary.total,
                                })}
                            </span>{" "}
                            <span className="nl-arcade-detail__running">
                                {t("arcades.cabinetSummaryRunning", {
                                    count: summary.available,
                                })}
                            </span>
                        </p>
                    </div>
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
                </>
            ) : (
                <p className="nl-body-secondary nl-muted">
                    {t("arcades.noCabinetInfo")} · {t("arcades.reportInfo")}
                </p>
            )}
        </>
    );
    if (wide)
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
                        <div className="nl-arcade-panel__actions">
                            {actions}
                            {notice ? (
                                <StatusMessage
                                    severity={
                                        notice.success ? "success" : "danger"
                                    }
                                    title={notice.message}
                                    role="status"
                                />
                            ) : null}
                        </div>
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
                                            onViewAll={() =>
                                                setTab("facilities")
                                            }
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
                                    {cabinetBlock}
                                    {cabinetNote}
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

    return (
        <PageContainer className="nl-arcade-detail">
            <div className="nl-arcade-detail__layout">
                <div className="nl-arcade-detail__main">
                    <ArcadePhotos photos={arcade.photos} />
                    <div className="nl-arcade-detail__head nl-stack nl-stack--4">
                        <h1
                            className="nl-page-title"
                            lang={arcade.nativeLanguage ?? undefined}
                        >
                            {arcade.name}
                        </h1>
                        {/* 영업 상태 · 지역 줄은 두지 않는다 — 바로 아래 정보 행(주소 · 영업시간)과 같은 글이 겹친다(2026-09-15) */}
                    </div>

                    {/* 정보 행 — 아이콘 + 값 한 줄씩. 제보는 이 목록의 끝 */}
                    <section
                        className="nl-arcade-detail__section"
                        aria-label={t("arcades.info")}
                    >
                        {facts}
                    </section>

                    {/* 시설 — 정보 행 다음 · 위치 앞, 입력한 오락실만 (2026-09-22 B2) */}
                    {arcade.facilities.length ? (
                        <section className="nl-arcade-detail__section">
                            <div className="nl-arcade-detail__section-head">
                                <h2 className="nl-section-title">
                                    {t("arcades.facilities")}
                                </h2>
                            </div>
                            <ArcadeFacilities facilities={arcade.facilities} />
                        </section>
                    ) : null}

                    {/* 위치 — 정보 행과 기체 사이 */}
                    {hasLocation ? (
                        <section className="nl-arcade-detail__section">
                            <div className="nl-arcade-detail__section-head">
                                <h2 className="nl-section-title">
                                    {t("arcades.location")}
                                </h2>
                            </div>
                            <div className="nl-arcade-detail__map">
                                <LazyLocationMap>
                                    <ArcadeDiscoveryMap
                                        appKey={appKey}
                                        arcades={[arcade]}
                                        selectedId={null}
                                        onSelect={() => {}}
                                        focusLevel={4}
                                    />
                                </LazyLocationMap>
                            </div>
                        </section>
                    ) : null}

                    <section className="nl-arcade-detail__section">
                        {cabinetBlock}
                        {cabinetNote}
                    </section>
                </div>

                <aside className="nl-arcade-detail__rail nl-arcade-detail__rail-only">
                    <div className="nl-arcade-detail__rail-box">
                        {actions}
                        {notice ? (
                            <StatusMessage
                                severity={notice.success ? "success" : "danger"}
                                title={notice.message}
                                role="status"
                            />
                        ) : null}
                    </div>
                    {recentChecks.length ? (
                        <div className="nl-arcade-detail__rail-box">
                            <h2 className="nl-component-title">
                                {t("arcades.recentChecks")}
                            </h2>
                            <ul className="nl-arcade-detail__checks nl-control">
                                {recentChecks.map((check, index) => {
                                    const days = daysAgo(check.checkedAt, now);
                                    return (
                                        <li key={`${check.checkedAt}-${index}`}>
                                            {days === null ? null : (
                                                <>
                                                    <span className="nl-muted">
                                                        {days === 0
                                                            ? t(
                                                                  "arcades.checkedToday"
                                                              )
                                                            : t(
                                                                  "arcades.checkedAgo",
                                                                  {
                                                                      count: days,
                                                                  }
                                                              )}
                                                    </span>
                                                    {" · "}
                                                </>
                                            )}
                                            {/* 선호 오락실을 숨긴 사람은 서버가 id 를 주지 않는다 — 이름 · 링크 없이 */}
                                            {check.userId === null ? (
                                                t("common.unknownUser")
                                            ) : (
                                                <IntentLink
                                                    className="nl-link"
                                                    href={href(
                                                        `/profile/${check.userId}`
                                                    )}
                                                >
                                                    {check.username ??
                                                        t("common.unknownUser")}
                                                </IntentLink>
                                            )}
                                            {" · "}
                                            {check.cabinetLabel ??
                                                t("arcades.cabinetNumber", {
                                                    count:
                                                        check.cabinetPosition +
                                                        1,
                                                })}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ) : null}
                </aside>
            </div>
            {/* 1056 미만 — 화면 아래 고정 바 */}
            <div className="nl-attached-bar nl-arcade-detail__bar">
                {actions}
            </div>
        </PageContainer>
    );
}
