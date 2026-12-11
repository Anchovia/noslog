"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import PageContainer, { PageHeading } from "@/components/layout/page-container";
import AreaTabs from "@/components/ui/area-tabs";
import SearchField from "@/components/ui/search-field";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import useMediaQuery from "@/lib/hooks/use-media-query";

import { ArcadeMapSlot, useArcadeMapActive } from "./arcade-map-host";
import ArcadeMapSheet from "./arcade-map-sheet";

const noop = () => {};

// 지도는 모양을 모르는 한 덩어리라서 지도 자신의 로딩 상태와 같은 가운데 스피너 하나를 둡니다.
// 이미 떠 있는 지도가 있으면 스피너 대신 그 지도를 그대로 둡니다.
function MapLoading() {
    const t = useTranslations();
    const mapActive = useArcadeMapActive();
    if (mapActive) return <ArcadeMapSlot />;
    return (
        <div className="nl-arcade-map" data-state="loading">
            <div className="nl-arcade-map__canvas" />
            <div className="nl-arcade-map__status nl-body-secondary">
                <span className="nl-spinner" data-size="medium" aria-hidden />
                <span className="sr-only">{t("arcades.mapLoading")}</span>
            </div>
        </div>
    );
}

export function ArcadeDiscoveryLoading() {
    const t = useTranslations();
    const popover = useMediaQuery("(min-width: 672px)");
    const sideBySide = useMediaQuery("(min-width: 1056px)");
    const sheetLayout = !sideBySide;
    return (
        <PageContainer
            className="nl-arcades"
            data-sheet-layout={sheetLayout || undefined}
            data-sheet="collapsed"
            aria-busy="true"
        >
            <LoadingStatus label={t("common.loading")} />
            <div
                className="nl-arcades__head"
                data-compact={popover ? undefined : ""}
            >
                <PageHeading title={t("arcades.title")} />
                <SearchField
                    value=""
                    onChange={noop}
                    maxLength={200}
                    aria-label={t("arcades.search")}
                    placeholder={t("arcades.searchPlaceholder")}
                    clearLabel={t("discovery.clearQuery")}
                    onClear={noop}
                />
            </div>
            <ArcadeMapSheet
                sheetLayout={sheetLayout}
                sheet="collapsed"
                onSheetChange={noop}
                toggleLabel={t("arcades.list")}
                peekSelector=".nl-arcades__list > li:first-child .nl-arcade-result__summary"
                measureKey="loading"
                map={<MapLoading />}
            >
                <ul className="nl-arcades__list" aria-hidden="true">
                    {Array.from({ length: 6 }, (_, index) => (
                        <li key={index}>
                            <div className="nl-arcade-result">
                                <div className="nl-arcade-result__summary">
                                    <span className="nl-arcade-result__photo nl-skeleton" />
                                    <span className="nl-arcade-result__copy">
                                        <span className="nl-arcade-result__heading">
                                            <SkeletonText
                                                className="nl-entity-title"
                                                width="l"
                                            />
                                        </span>
                                        <SkeletonText
                                            className="nl-control"
                                            width="m"
                                        />
                                        <SkeletonText
                                            className="nl-control"
                                            width="m"
                                        />
                                    </span>
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            </ArcadeMapSheet>
        </PageContainer>
    );
}

// 1056 미만은 실제처럼 틀 없이 패널 내용만 둡니다(지도 없는 별도 쪽)
function PanelFrame({ children }: { children: React.ReactNode }) {
    const wide = useMediaQuery("(min-width: 1056px)");
    if (!wide) return <>{children}</>;
    return (
        <div className="nl-arcade-frame">
            <div className="nl-arcade-frame__map">
                <MapLoading />
            </div>
            <aside className="nl-arcade-frame__panel">{children}</aside>
        </div>
    );
}

export function ArcadeDetailLoading() {
    const t = useTranslations();
    return (
        <PanelFrame>
            <div className="nl-arcade-panel" aria-busy="true">
                <LoadingStatus label={t("common.loading")} />
                <div
                    className="nl-arcade-panel__photo nl-skeleton"
                    aria-hidden="true"
                />
                <div className="nl-page-title nl-arcade-panel__name">
                    <SkeletonText className="nl-page-title" width="l" />
                </div>
                <AreaTabs
                    value="overview"
                    onValueChange={noop}
                    label={t("arcades.panelTabsAria")}
                    options={[
                        { value: "overview", label: t("arcades.tabOverview") },
                        { value: "cabinets", label: t("arcades.cabinets") },
                        { value: "facilities", label: t("arcades.facilities") },
                    ]}
                >
                    <div
                        className="nl-arcade-panel__actions"
                        aria-hidden="true"
                    >
                        <SkeletonText className="nl-body" width="m" />
                    </div>
                    <div className="nl-arcade-panel__band" aria-hidden />
                    <div
                        className="nl-arcade-panel__section"
                        aria-hidden="true"
                    >
                        <SkeletonText className="nl-body" />
                        <SkeletonText className="nl-body" width="m" />
                    </div>
                    <div className="nl-arcade-panel__band" aria-hidden />
                    <div
                        className="nl-arcade-panel__section"
                        aria-hidden="true"
                    >
                        <SkeletonText className="nl-body" />
                        <SkeletonText className="nl-body" width="m" />
                    </div>
                </AreaTabs>
            </div>
        </PanelFrame>
    );
}

export function ArcadeCabinetLoading() {
    const t = useTranslations();
    return (
        <PanelFrame>
            <PageContainer
                className="nl-arcade-cabinet-screen"
                aria-busy="true"
            >
                <LoadingStatus label={t("common.loading")} />
                <header
                    className="nl-arcade-cabinet-screen__head"
                    aria-hidden="true"
                >
                    <SkeletonText className="nl-entity-title" width="l" />
                </header>
                <AreaTabs
                    value="info"
                    onValueChange={noop}
                    label={t("arcades.cabinetTabsAria")}
                    options={[
                        { value: "info", label: t("arcades.cabinetInfo") },
                        { value: "recent", label: t("arcades.recentChecks") },
                    ]}
                >
                    <div
                        className="nl-arcade-cabinet-screen__body"
                        aria-hidden="true"
                    >
                        <div className="nl-arcade-cabinet-screen__box nl-control">
                            <SkeletonText className="nl-control" width="l" />
                            <SkeletonText className="nl-control" width="m" />
                        </div>
                    </div>
                </AreaTabs>
            </PageContainer>
        </PanelFrame>
    );
}
