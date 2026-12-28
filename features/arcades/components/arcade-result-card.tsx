"use client";

import { MapPin, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { memo, useId, useState } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import { foundationButtonClass } from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import StatusDot from "@/components/ui/status-dot";
import {
    arcadeCabinetSummary,
    arcadeDirections,
    arcadeOpenState,
    arcadeScheduleHint,
    arcadeTodayHours,
    formatArcadeClose,
    formatArcadePrice,
    formatArcadeTime,
} from "@/features/arcades/arcade-discovery";
import { useArcadeSession } from "@/features/arcades/hooks/use-arcade-session";
import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";
import useDisclosurePresence from "@/lib/hooks/use-disclosure-presence";

import {
    cabinetDotTone,
    cabinetLabel,
    cabinetState,
    CabinetStateText,
} from "./arcade-cabinet-row";

const DISCOVERY_KEYS = [
    "q",
    "region",
    "open",
    "available",
    "sort",
    "near",
] as const;

/**
 * 기체 한 줄은 기체 2대, 주의 1대처럼 씁니다. 가동 대수는 전체와 다를 때만 보이며(기체 2대, 가동 1대) 같으면 같은 말의 반복이라서 뺍니다.
 * 정보가 없으면 기체 정보 없음과 제보하기를 보여 줍니다.
 */
function ArcadeCabinetLine({ arcade }: { arcade: PublicArcade }) {
    const t = useTranslations();
    const summary = arcadeCabinetSummary(arcade);
    if (!summary.total)
        return (
            <>
                {t("arcades.noCabinetInfo")}
                <span className="nl-muted"> · {t("arcades.reportInfo")}</span>
            </>
        );
    // 대수만 보입니다. 가동, 주의, 미확인은 카드를 펼치면 기체마다 색 점과 상태로 보입니다.
    return <>{t("arcades.cabinetTotal", { count: summary.total })}</>;
}

/**
 * 영업 상태 한 줄은 영업 중, 23:00까지처럼 씁니다. 점도 영업 상태를 뜻합니다.
 * 영업시간을 모르면 미확인 한 단어만 씁니다. 옆 정보가 오락실이라 무엇이 미확인인지는 읽힙니다(스크린 리더에는 영업시간을 붙입니다).
 * 확인 신선도(N일 전 확인)는 목록에서 뺐습니다. 기체 줄마다 상세에 있습니다.
 */
function ArcadeOpenLine({
    arcade,
    now,
    plain = false,
}: {
    arcade: PublicArcade;
    now: Date;
    plain?: boolean;
}) {
    const t = useTranslations();
    const open = arcadeOpenState(arcade, now);
    const hint = arcadeScheduleHint(arcade, now);
    const rest = [
        hint
            ? hint.kind === "closes"
                ? t("arcades.closesAt", { time: hint.time })
                : t("arcades.opensAt", { time: hint.time })
            : null,
    ].filter(Boolean);
    const state = (
        <>
            {t(
                open === "open"
                    ? "arcades.open"
                    : open === "closed"
                      ? "arcades.closed"
                      : "arcades.unknown"
            )}
        </>
    );
    if (plain)
        return (
            <span>
                {open === "unknown" ? (
                    <span className="sr-only">{t("arcades.hours")} </span>
                ) : null}
                <span
                    className="nl-arcade-detail__open"
                    data-open={open === "open" || undefined}
                >
                    {state}
                </span>
                {rest.length ? ` · ${rest.join(" · ")}` : ""}
            </span>
        );
    return (
        <>
            <StatusDot
                tone={
                    open === "open"
                        ? "success"
                        : open === "closed"
                          ? "danger"
                          : "empty"
                }
            />
            <span>
                {open === "unknown" ? (
                    <span className="sr-only">{t("arcades.hours")} </span>
                ) : null}
                {state}
                {rest.length ? ` · ${rest.join(" · ")}` : ""}
            </span>
        </>
    );
}

/**
 * 결과 카드는 누르면 상세로 가지 않고 아래로 펼쳐집니다(지도는 페이지가 그 핀으로 옮깁니다).
 * 펼친 칸에는 카드에 없는 것만 둡니다. 주소, 오늘 영업시간, 요금, 기체별 한 줄과 자세히 보기, 지도에서 보기, 길찾기입니다.
 * 상세로 가는 길은 자세히 보기 링크 하나입니다. 카카오맵 목록의 상세보기와 같은 역할입니다.
 */
function ArcadeResultCard({
    arcade,
    distance,
    now,
    eagerPhoto = false,
    selected,
    expanded,
    onHighlight,
    onToggle,
    onShowOnMap,
    row = false,
}: {
    arcade: PublicArcade;
    distance: number | null;
    now: Date;
    eagerPhoto?: boolean;
    selected: boolean;
    expanded: boolean;
    /** 올리거나 키 포커스한 동안만 지도 핀을 강조합니다(null이면 강조를 풉니다). 고름은 누를 때만 일어납니다. */
    onHighlight: (id: number | null) => void;
    onToggle: (id: number) => void;
    /** 지도가 시트에 가려질 수 있는 폭에서만 넘깁니다. 없으면 버튼을 그리지 않습니다. */
    onShowOnMap?: (id: number) => void;
    row?: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const panelId = useId();
    const more = useDisclosurePresence(expanded);
    const photo = arcade.photos[0];
    const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
    const saveQuery = useArcadeSession((state) => state.setDiscoveryQuery);
    const selectInSession = useArcadeSession((state) => state.select);
    const summary = (
        <>
            <span className="nl-arcade-result__photo" aria-hidden>
                {photo && failedPhoto !== photo.url ? (
                    <Image
                        src={photo.url}
                        width={64}
                        height={64}
                        alt=""
                        loading={eagerPhoto ? "eager" : "lazy"}
                        onError={() => setFailedPhoto(photo.url)}
                    />
                ) : (
                    <MapPin className="nl-icon" />
                )}
            </span>
            <span className="nl-arcade-result__copy">
                <span className="nl-arcade-result__heading">
                    <span
                        className="nl-entity-title"
                        lang={arcade.nativeLanguage ?? undefined}
                    >
                        {arcade.name}
                    </span>
                    {distance !== null ? (
                        <span className="nl-metric-value nl-muted">
                            {t("arcades.distance", {
                                distance: distance.toFixed(1),
                            })}
                        </span>
                    ) : null}
                </span>
                <span className="nl-control nl-arcade-result__cabinets">
                    <ArcadeCabinetLine arcade={arcade} />
                    {arcade.region ? (
                        <span className="nl-muted">
                            {` · ${[arcade.region, arcade.locality].filter(Boolean).join(" ")}`}
                        </span>
                    ) : null}
                </span>
                <span className="nl-control nl-muted nl-arcade-result__status">
                    <ArcadeOpenLine arcade={arcade} now={now} />
                </span>
            </span>
        </>
    );
    if (row) {
        const rowPhoto = photo && failedPhoto !== photo.url ? photo : null;
        return (
            <Link
                href={href(`/gamecenter/${arcade.slug}`)}
                prefetch={false}
                className="nl-arcade-row"
                data-arcade-id={arcade.id}
                onPointerEnter={() => onHighlight(arcade.id)}
                onPointerLeave={() => onHighlight(null)}
                onFocus={() => onHighlight(arcade.id)}
                onBlur={() => onHighlight(null)}
                onClick={() => {
                    selectInSession(arcade.id);
                    const current = new URLSearchParams(window.location.search);
                    const query = new URLSearchParams();
                    for (const key of DISCOVERY_KEYS) {
                        const value = current.get(key);
                        if (value !== null) query.set(key, value);
                    }
                    saveQuery(query.toString());
                }}
            >
                <span className="nl-arcade-row__copy">
                    <span
                        className="nl-entity-title"
                        lang={arcade.nativeLanguage ?? undefined}
                    >
                        {arcade.name}
                    </span>
                    <span className="nl-control nl-arcade-row__line">
                        {arcade.address ?? (
                            <>
                                <ArcadeCabinetLine arcade={arcade} />
                                {arcade.region
                                    ? ` · ${[arcade.region, arcade.locality].filter(Boolean).join(" ")}`
                                    : null}
                            </>
                        )}
                    </span>
                    <span className="nl-control nl-arcade-row__line">
                        <ArcadeOpenLine arcade={arcade} now={now} plain />
                    </span>
                </span>
                <span className="nl-arcade-row__photo" aria-hidden>
                    {rowPhoto ? (
                        <Image
                            src={rowPhoto.url}
                            width={88}
                            height={88}
                            alt=""
                            loading={eagerPhoto ? "eager" : "lazy"}
                            onError={() => setFailedPhoto(rowPhoto.url)}
                        />
                    ) : null}
                </span>
            </Link>
        );
    }
    return (
        <div
            className="nl-arcade-result"
            data-selected={selected || undefined}
            data-expanded={expanded || undefined}
            data-arcade-id={arcade.id}
            onPointerEnter={() => onHighlight(arcade.id)}
            onPointerLeave={() => onHighlight(null)}
        >
            <button
                type="button"
                className="nl-arcade-result__summary"
                aria-expanded={expanded}
                aria-controls={panelId}
                onFocus={() => onHighlight(arcade.id)}
                onBlur={() => onHighlight(null)}
                onClick={() => onToggle(arcade.id)}
            >
                {summary}
                <Play
                    className="nl-icon-small nl-arcade-result__chevron nl-disclosure__chevron"
                    aria-hidden
                />
            </button>
            {more.mounted ? (
                <ArcadeResultMore
                    id={panelId}
                    panelProps={more.panelProps}
                    arcade={arcade}
                    now={now}
                    locale={locale}
                    detailHref={href(`/gamecenter/${arcade.slug}`)}
                    onShowOnMap={onShowOnMap}
                    onOpenDetail={() => {
                        const current = new URLSearchParams(
                            window.location.search
                        );
                        const query = new URLSearchParams();
                        for (const key of DISCOVERY_KEYS) {
                            const value = current.get(key);
                            if (value !== null) query.set(key, value);
                        }
                        saveQuery(query.toString());
                    }}
                />
            ) : null}
        </div>
    );
}

function ArcadeResultMore({
    id,
    panelProps,
    arcade,
    now,
    locale,
    detailHref,
    onShowOnMap,
    onOpenDetail,
}: {
    id: string;
    panelProps: ReturnType<typeof useDisclosurePresence>["panelProps"];
    arcade: PublicArcade;
    now: Date;
    locale: string;
    detailHref: string;
    onShowOnMap?: (id: number) => void;
    onOpenDetail: () => void;
}) {
    const t = useTranslations();
    const today = arcadeTodayHours(arcade, now);
    const price = formatArcadePrice(arcade, locale, (count) =>
        t("arcades.coins", { count })
    );
    const directions = arcadeDirections(arcade);
    return (
        <div
            id={id}
            className="nl-arcade-result__more nl-disclosure-panel"
            {...panelProps}
        >
            <dl className="nl-arcade-result__facts nl-control">
                {arcade.address ? (
                    <div>
                        <dt className="nl-muted">{t("arcades.address")}</dt>
                        <dd>{arcade.address}</dd>
                    </div>
                ) : null}
                {today !== undefined ? (
                    <div>
                        <dt className="nl-muted">{t("arcades.today")}</dt>
                        <dd>
                            {today
                                ? `${formatArcadeTime(today.open)}–${formatArcadeClose(today.close)}`
                                : t("arcades.dayOff")}
                        </dd>
                    </div>
                ) : null}
                {price ? (
                    <div>
                        <dt className="nl-muted">{t("arcades.price")}</dt>
                        <dd>{price}</dd>
                    </div>
                ) : null}
            </dl>
            {arcade.cabinets.length ? (
                <ul className="nl-arcade-result__machines nl-control">
                    {arcade.cabinets.map((cabinet) => (
                        <li key={cabinet.id}>
                            <span>
                                {cabinetLabel(cabinet, t)}
                                {cabinet.note ? (
                                    <span className="nl-muted">
                                        {` · ${cabinet.note}`}
                                    </span>
                                ) : null}
                            </span>
                            {/* 상세 기체 줄과 같은 상태 표시입니다(색 점과 글자). */}
                            <span
                                className="nl-arcade-result__machine-state nl-arcade-cabinet__state"
                                data-state={cabinetState(cabinet)}
                            >
                                <StatusDot
                                    tone={cabinetDotTone(cabinetState(cabinet))}
                                />
                                <CabinetStateText cabinet={cabinet} />
                            </span>
                        </li>
                    ))}
                </ul>
            ) : null}
            <div
                className="nl-arcade-result__actions"
                data-count={
                    1 +
                    Number(Boolean(onShowOnMap)) +
                    Number(Boolean(directions))
                }
            >
                <ButtonLink
                    href={detailHref}
                    prefetch={false}

                    onClick={onOpenDetail}
                >
                    {t("arcades.viewDetails")}
                </ButtonLink>
                {onShowOnMap ? (
                    <button
                        type="button"
                        className={foundationButtonClass({
                            variant: "secondary",
                        })}
                        onClick={() => onShowOnMap(arcade.id)}
                    >
                        {t("arcades.showOnMap")}
                    </button>
                ) : null}
                {directions ? (
                    <ButtonLink
                        plain
                        variant="secondary"
                        href={directions}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${t("arcades.directions")} · ${t("shell.externalLink")}`}
                    >
                        {t("arcades.directions")}
                    </ButtonLink>
                ) : null}
            </div>
        </div>
    );
}

// 핀 강조는 카드에 올릴 때마다 목록 화면을 다시 그립니다. 값이 같은 카드는 건너뜁니다.
export default memo(ArcadeResultCard);
