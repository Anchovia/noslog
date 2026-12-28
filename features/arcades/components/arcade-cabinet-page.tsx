"use client";

import { ArrowLeft, Check, MapPin, Stamp, Wrench } from "lucide-react";
import { useState, useTransition } from "react";

import { confirmCabinetRunning } from "@/app/(site)/gamecenter/actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import PageContainer from "@/components/layout/page-container";
import ActionButton from "@/components/ui/action-button";
import AreaTabs from "@/components/ui/area-tabs";
import ButtonLink from "@/components/ui/button-link";
import IntentLink from "@/components/ui/intent-link";
import { StatusMessage } from "@/components/ui/status-message";
import { daysAgo } from "@/features/arcades/arcade-discovery";
import type {
    ArcadeCabinet,
    PublicArcade,
} from "@/features/arcades/schemas/public-arcade-schema";
import type { CabinetCheckHistory } from "@/features/arcades/server/cabinet-check-service";
import type { ArcadeMapPin } from "@/features/arcades/types/arcade-geography";

import { cabinetLabel, CabinetStateText } from "./arcade-cabinet-row";
import ArcadePanelFrame from "./arcade-panel-frame";
import ArcadeReportDialog from "./arcade-report-dialog";
import { CabinetFeatures } from "./arcade-traits";

type Tab = "info" | "recent";

export default function ArcadeCabinetPage({
    arcade,
    cabinet,
    history,
    isAuthenticated,
    checkedByMe,
    all,
    appKey,
}: {
    all: ArcadeMapPin[];
    appKey: string;
    arcade: PublicArcade;
    cabinet: ArcadeCabinet;
    history: CabinetCheckHistory;
    isAuthenticated: boolean;
    checkedByMe: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const [tab, setTab] = useState<Tab>("info");
    const [checked, setChecked] = useState(checkedByMe);
    const [times, setTimes] = useState(history.checkedAt);
    const [total, setTotal] = useState(history.total);
    const [busy, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [now] = useState(() => new Date());
    const label = cabinetLabel(cabinet, t);
    const lastCheckedDays = daysAgo(cabinet.lastCheckedAt, now);
    const lastChecked =
        lastCheckedDays === null
            ? t("arcades.neverChecked")
            : lastCheckedDays === 0
              ? t("arcades.checkedToday")
              : t("arcades.checkedAgo", { count: lastCheckedDays });
    const timeFormat = new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Seoul",
    });
    const formatTime = (date: Date) => {
        if (locale !== "ko") return timeFormat.format(date);
        const part = (type: string) =>
            timeFormat.formatToParts(date).find((item) => item.type === type)
                ?.value ?? "";
        return `${part("year")}.${part("month")}.${part("day")} ${part("hour")}:${part("minute")}`;
    };
    const loginHref = `${href("/login")}?returnTo=${encodeURIComponent(href(`/gamecenter/${arcade.slug}/cabinets/${cabinet.id}`))}`;

    function confirm() {
        setError(null);
        startTransition(async () => {
            const result = await confirmCabinetRunning(
                cabinet.id,
                locale
            ).catch(() => ({
                success: false as const,
                message: t("arcades.confirmFailed"),
            }));
            if (!result.success) {
                setError(result.message);
                return;
            }
            setChecked(true);
            setTimes((list) =>
                list.includes(result.checkedAt)
                    ? list
                    : [result.checkedAt, ...list]
            );
            setTotal((count) =>
                times.includes(result.checkedAt) ? count : count + 1
            );
        });
    }
    const actions = (
        <div className="nl-arcade-cabinet-screen__actions">
            {isAuthenticated ? (
                <ActionButton
                    variant="secondary"
                    busy={busy}
                    busyLabel={t("arcades.confirmRunning")}
                    disabled={checked}
                    aria-pressed={checked}
                    onClick={confirm}
                >
                    <Check className="nl-icon-small" aria-hidden />
                    {t(
                        checked
                            ? "arcades.confirmedRunning"
                            : "arcades.confirmRunning"
                    )}
                </ActionButton>
            ) : (
                <ButtonLink variant="secondary" href={loginHref}>
                    <Check className="nl-icon-small" aria-hidden />
                    {t("arcades.confirmRunning")}
                </ButtonLink>
            )}
            <ArcadeReportDialog
                arcade={arcade}
                isAuthenticated={isAuthenticated}
                initialCabinetId={cabinet.id}
                initialReportType="unavailable"
                triggerLabel={t("arcades.reportBroken")}
                triggerIcon={Wrench}
                triggerAriaLabel={t("arcades.reportBrokenAria", { label })}
            />
        </div>
    );

    return (
        <ArcadePanelFrame appKey={appKey} arcade={arcade} all={all}>
            <PageContainer className="nl-arcade-cabinet-screen">
                <header className="nl-arcade-cabinet-screen__head">
                    <IntentLink
                        className="nl-arcade-cabinet-screen__back"
                        href={href(`/gamecenter/${arcade.slug}`)}
                        aria-label={t("arcades.cabinetBackAria", {
                            name: arcade.name,
                        })}
                    >
                        <ArrowLeft aria-hidden />
                    </IntentLink>
                    <h1 className="nl-entity-title">NOSTALGIA {label}</h1>
                </header>
                <AreaTabs
                    value={tab}
                    onValueChange={setTab}
                    label={t("arcades.cabinetTabsAria")}
                    options={[
                        { value: "info", label: t("arcades.cabinetInfo") },
                        {
                            value: "recent",
                            label: (
                                <>
                                    {t("arcades.recentChecks")}
                                    <span className="nl-filter-count nl-metadata nl-arcade-cabinet-screen__count">
                                        {total}
                                    </span>
                                </>
                            ),
                        },
                    ]}
                >
                    {tab === "info" ? (
                        <div className="nl-arcade-cabinet-screen__body">
                            <h2 className="nl-section-title">
                                {t("arcades.cabinetOverview")}
                            </h2>
                            <div className="nl-arcade-cabinet-screen__box nl-control">
                                <p className="nl-arcade-cabinet-screen__line">
                                    <MapPin
                                        className="nl-icon-small"
                                        aria-hidden
                                    />
                                    {arcade.name}
                                    {cabinet.note ? ` · ${cabinet.note}` : ""}
                                </p>
                                <p className="nl-arcade-cabinet-screen__line">
                                    <Stamp
                                        className="nl-icon-small"
                                        aria-hidden
                                    />
                                    NOSTALGIA
                                </p>
                                <hr className="nl-arcade-cabinet-screen__divider" />
                                <p>
                                    <CabinetStateText cabinet={cabinet} />
                                </p>
                                <p className="nl-metadata">
                                    {lastChecked}
                                    {cabinet.checkCount
                                        ? ` · ${t("arcades.checkedBy", { count: cabinet.checkCount })}`
                                        : ""}
                                </p>
                            </div>
                            {actions}
                            <CabinetFeatures
                                tags={cabinet.tags}
                                features={cabinet.features}
                                note={cabinet.featureNote}
                                cameraNote={cabinet.cameraNote}
                                heading
                            />
                        </div>
                    ) : (
                        <div
                            className={
                                times.length
                                    ? "nl-arcade-cabinet-screen__body nl-arcade-cabinet-screen__body--flush"
                                    : "nl-arcade-cabinet-screen__body"
                            }
                        >
                            {times.length ? (
                                <ul className="nl-arcade-cabinet-screen__checks">
                                    {times.map((time) => (
                                        <li key={time}>
                                            <Check
                                                className="nl-icon"
                                                aria-hidden
                                            />
                                            <span className="nl-emphasis-label">
                                                {t("arcades.confirmRunning")}
                                            </span>
                                            <time
                                                className="nl-metadata"
                                                dateTime={time}
                                            >
                                                {formatTime(new Date(time))}
                                            </time>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="nl-body-secondary nl-muted">
                                    {t("arcades.noRecentChecks")}
                                </p>
                            )}
                        </div>
                    )}
                </AreaTabs>
                {error ? (
                    <StatusMessage
                        severity="danger"
                        role="alert"
                        title={error}
                    />
                ) : null}
            </PageContainer>
        </ArcadePanelFrame>
    );
}
