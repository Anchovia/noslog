"use client";

import { LocateFixed } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

import { listMusecatArcadesAction } from "@/app/(site)/gamecenter/musecat-actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import PageContainer from "@/components/layout/page-container";
import ActionButton from "@/components/ui/action-button";
import FilterChips from "@/components/ui/filter-chips";
import Pagination from "@/components/ui/pagination";
import SearchField from "@/components/ui/search-field";
import { StatusMessage } from "@/components/ui/status-message";
import {
    findPlace,
    reverseGeocode,
} from "@/features/arcades/api/geocode-arcade-address";
import ArcadeDiscoveryMap from "@/features/arcades/components/arcade-discovery-map";
import ArcadeMapSheet, {
    type MapSheetState,
} from "@/features/arcades/components/arcade-map-sheet";
import type { ArcadeBounds } from "@/features/arcades/types/arcade-geography";
import MusecatListRow from "@/features/musecat/components/musecat-list-row";
import type { RequestOrigin } from "@/features/musecat/server/request-origin";
import useMediaQuery from "@/lib/hooks/use-media-query";

type ListResult = NonNullable<
    Awaited<ReturnType<typeof listMusecatArcadesAction>>
>;
/** 기준 위치입니다. 어디서 왔는지에 따라 캡션이 바뀝니다(내 위치는 가까운 순이고 나머지는 지역 이름 기준입니다). */
interface Origin {
    lat: number;
    lon: number;
    label: string | null;
    source: "device" | "search" | "area" | "ip" | "default";
}
type Point = { latitude: number; longitude: number };

/** 마지막 기준 위치는 이 기기에만 남기고 주소와 서버에는 남기지 않습니다. */
const LOCATION_KEY = "noslog.musecat.origin";

function readOrigin(): Origin | null {
    try {
        const raw = window.localStorage.getItem(LOCATION_KEY);
        if (!raw) return null;
        const value = JSON.parse(raw) as Origin;
        return Number.isFinite(value?.lat) && Number.isFinite(value?.lon)
            ? value
            : null;
    } catch {
        return null;
    }
}

function writeOrigin(origin: Origin) {
    try {
        window.localStorage.setItem(LOCATION_KEY, JSON.stringify(origin));
    } catch {
        // 저장이 막힌 브라우저에서는 이번 방문에만 씁니다.
    }
}

/**
 * 뮤즈캣 오락실 목록입니다(위치 정하기는 구글 지도, 카카오맵, 스타벅스 코리아 실측과 Google Store Locator 모범 사례를 따릅니다).
 * 목록은 바로 보입니다. 처음 기준은 이 기기의 마지막 위치이고, 없으면 접속 지역(IP), 그것도 없으면 서울입니다.
 * 내 위치는 지도 오른쪽 아래의 조준선 하나로 정하며 누를 때 권한을 묻고 바로 적용하므로 확인 버튼이 없습니다. 직접 고르기는 검색칸과 지도를 옮긴 뒤 이 지역에서 검색으로 합니다.
 * 거부되면 조준선에 사선을 긋고 검색칸 아래에 한 줄을 보여 줍니다(색 상자는 없습니다).
 * 배치는 검색칸 자리 안 2를 따릅니다(구글 지도 홈, Bing, 다방, 올리브영, 스타벅스 코리아, 이디야). 1056 미만에서는 지도가 화면을 채우고 검색이 지도 위에 떠 있으며
 * 목록은 오락실 찾기와 같은 아래 시트(공용 ArcadeMapSheet)입니다. 1056 이상에서는 화면 폭 지도 위에 왼쪽 패널(제목, 검색, 칩, 목록)을 둡니다. 값은 모두 토큰과 공용 부품을 씁니다.
 */
export default function MusecatArcadeListPage({
    appKey,
    initialOrigin,
}: {
    appKey: string;
    initialOrigin: RequestOrigin;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const [origin, setOrigin] = useState<Origin>({
        lat: initialOrigin.lat,
        lon: initialOrigin.lon,
        label: initialOrigin.city,
        source: initialOrigin.source,
    });
    const [locate, setLocate] = useState<"idle" | "busy" | "active" | "denied">(
        "idle"
    );
    const [locateError, setLocateError] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [searching, setSearching] = useState(false);
    const [centerRequest, setCenterRequest] = useState<
        (Point & { seq: number }) | null
    >(null);
    const [country, setCountry] = useState<string | null>(null);
    const [region, setRegion] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<ListResult | null>(null);
    const [failed, setFailed] = useState(false);
    const [busy, startTransition] = useTransition();
    // 핀을 누르면 그 줄을 고릅니다. 폰은 시트에 그 줄 하나를 보여 주고 넓은 화면은 패널에서 그 줄을 고릅니다. 줄을 누르면 상세로 갑니다.
    const [selectedId, setSelectedId] = useState<number | null>(null);
    // 영업 상태 기준 시각은 목록을 받은 뒤에만 그리므로 첫 그림과 어긋나지 않습니다.
    const [now] = useState(() => new Date());
    const seq = useRef(0);
    const bodyRef = useRef<HTMLDivElement>(null);
    // 안 2에서 1056 미만은 지도를 가득 채우고 그 위에 검색이 떠 있으며 아래 시트에 목록을 둡니다. 1056 이상은 지도 위 왼쪽 패널에 둡니다.
    const wide = useMediaQuery("(min-width: 1056px)");
    const [mapState, setMapState] = useState<"loading" | "ready" | "error">(
        "loading"
    );
    const sheetLayout = !wide && mapState !== "error";
    const [sheet, setSheet] = useState<MapSheetState>("collapsed");
    const regionNames = new Intl.DisplayNames([locale], { type: "region" });

    useEffect(() => {
        // 이 기기에 저장된 마지막 기준 위치가 있으면 그것부터 씁니다(브라우저에만 있어서 그린 뒤에 읽습니다).
        const saved = readOrigin();
        if (saved) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- 저장된 기준 위치는 브라우저에만 있어서 그린 뒤 효과에서 읽어 상태에 넣습니다
            setOrigin(saved);
            seq.current += 1;
            setCenterRequest({
                latitude: saved.lat,
                longitude: saved.lon,
                seq: seq.current,
            });
        }
    }, []);

    useEffect(() => {
        startTransition(async () => {
            const next = await listMusecatArcadesAction({
                lat: origin.lat,
                lon: origin.lon,
                country,
                region,
                page,
            }).catch(() => null);
            setFailed(next === null);
            if (next) {
                setResult(next);
                setSelectedId(null);
            }
        });
    }, [origin, country, region, page, attempt]);

    function apply(next: Origin) {
        writeOrigin(next);
        setOrigin(next);
        setPage(1);
        seq.current += 1;
        setCenterRequest({
            latitude: next.lat,
            longitude: next.lon,
            seq: seq.current,
        });
    }
    // 조준선을 누르는 순간 권한을 묻고, 받으면 바로 내 위치와 가까운 순으로 바꿉니다(Apple HIG와 web.dev가 말하는 쓰려는 순간에 묻기입니다).
    function locateMe() {
        if (locate === "busy") return;
        if (!navigator.geolocation || !window.isSecureContext) {
            setLocate("denied");
            setLocateError(t("musecat.list.locationError"));
            return;
        }
        setLocate("busy");
        setLocateError(null);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLocate("active");
                apply({
                    lat: position.coords.latitude,
                    lon: position.coords.longitude,
                    label: null,
                    source: "device",
                });
            },
            (error) => {
                setLocate("denied");
                setLocateError(
                    t(
                        error.code === error.PERMISSION_DENIED
                            ? "musecat.list.locationDenied"
                            : "musecat.list.locationError"
                    )
                );
            },
            { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 }
        );
    }
    // 검색에서 고르면 바로 그 위치로 바꿉니다(확인 버튼이 없습니다).
    async function search() {
        const text = query.trim();
        if (!text) return;
        setSearching(true);
        const point = await findPlace(appKey, text).catch(() => null);
        setSearching(false);
        if (!point) {
            setLocateError(t("musecat.list.searchFailed"));
            return;
        }
        setLocateError(null);
        if (locate === "active") setLocate("idle");
        apply({
            lat: point.latitude,
            lon: point.longitude,
            label: text,
            source: "search",
        });
    }
    // 지도를 옮긴 뒤 이 지역에서 검색하면 보이는 범위의 가운데를 기준으로 삼습니다.
    async function searchArea(bounds: ArcadeBounds) {
        const lat = (bounds.north + bounds.south) / 2;
        const lon = (bounds.east + bounds.west) / 2;
        const label = await reverseGeocode(appKey, lat, lon).catch(() => null);
        if (locate === "active") setLocate("idle");
        apply({ lat, lon, label, source: "area" });
    }
    const distance = (km: number | null) =>
        km === null
            ? null
            : km < 1
              ? `${Math.round(km * 1000)}m`
              : `${km.toLocaleString(locale, { maximumFractionDigits: 1 })}km`;
    // 목록 위 위치 줄은 카카오맵 목록을 그대로 따릅니다. 위치 라벨과 지금 기준 위치를 보여 주고 개수 문장은 없습니다.
    const place =
        origin.source === "device"
            ? t("musecat.list.whereDevice")
            : (origin.label ?? t("musecat.list.defaultPlace"));
    const countryEntries = result
        ? Object.entries(result.countryTotals).sort((a, b) => b[1] - a[1])
        : [];
    const items =
        result?.items.filter(
            (item) =>
                wide || selectedId === null || item.arcade.id === selectedId
        ) ?? [];
    function selectArcade(id: number) {
        setSelectedId(id);
        if (!wide) {
            setSheet("collapsed");
            return;
        }
        requestAnimationFrame(() =>
            bodyRef.current
                ?.querySelector(`[data-arcade-id="${id}"]`)
                ?.scrollIntoView({ block: "nearest" })
        );
    }
    const regionEntries = result
        ? Object.entries(result.regionTotals).sort((a, b) => b[1] - a[1])
        : [];

    const searchForm = (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                void search();
            }}
        >
            <SearchField
                floating={!wide}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onClear={() => setQuery("")}
                clearLabel={t("musecat.list.clear")}
                busy={searching}
                busyLabel={t("musecat.list.searching")}
                placeholder={t("musecat.list.searchPlaceholder")}
                aria-label={t("musecat.list.searchPlaceholder")}
            />
        </form>
    );
    const notice = locateError ? (
        <p className="nl-body-secondary nl-muted" role="status">
            {locateError}
        </p>
    ) : null;

    return (
        <PageContainer
            className="nl-arcades nl-musecat-arcades"
            data-sheet-layout={sheetLayout || undefined}
            data-sheet={sheet}
        >
            <h1 className="sr-only">{t("arcades.title")}</h1>
            <ArcadeMapSheet
                sheetLayout={sheetLayout}
                sheet={sheet}
                onSheetChange={setSheet}
                toggleLabel={t("musecat.list.sheet")}
                // 내린 시트에는 줄을 두 개까지 보여 줍니다(하나뿐이면 그 줄만 보여 줍니다).
                peekSelector=".nl-musecat-lines > li:nth-child(2), .nl-musecat-lines > li:only-child, [data-sheet-peek]"
                measureKey={`${items.length}-${regionEntries.length}-${countryEntries.length}-${locateError ?? ""}`}
                bodyRef={bodyRef}
                map={
                    <>
                        {wide ? null : (
                            <div className="nl-musecat-float">{searchForm}</div>
                        )}
                        <ArcadeDiscoveryMap
                            inlineError
                            appKey={appKey}
                            arcades={
                                result?.items.map((item) => item.arcade) ?? []
                            }
                            selectedId={selectedId}
                            wheelZoom={wide}
                            labels
                            onSelect={selectArcade}
                            onBackgroundClick={() => setSelectedId(null)}
                            onSearchArea={(bounds) => void searchArea(bounds)}
                            onStateChange={setMapState}
                            centerRequest={centerRequest}
                            locate={{ state: locate, onLocate: locateMe }}
                        />
                    </>
                }
                head={
                    <>
                        {wide ? searchForm : null}
                        {notice}
                        <p className="nl-musecat-where">
                            <LocateFixed
                                className="nl-icon-small"
                                aria-hidden
                            />
                            <span className="nl-emphasis-label nl-musecat-where__label">
                                {t("musecat.list.where")}
                            </span>
                            <span className="nl-control nl-musecat-where__value">
                                {place}
                            </span>
                        </p>
                    </>
                }
            >
                {/* 나라가 하나면 칩 줄을 두지 않고 칩에 개수를 넣지 않습니다(요약 줄 하나로 보여 줍니다). */}
                {countryEntries.length > 1 ? (
                    <FilterChips
                        label={t("musecat.list.countries")}
                        row
                        multiple={false}
                        value={[country ?? "all"]}
                        onValueChange={(values) => {
                            const next = values[0];
                            setCountry(!next || next === "all" ? null : next);
                            setRegion(null);
                            setPage(1);
                        }}
                        options={[
                            { value: "all", label: t("musecat.list.all") },
                            ...countryEntries.map(([code]) => ({
                                value: code,
                                label: regionNames.of(code) ?? code,
                            })),
                        ]}
                    />
                ) : null}
                {regionEntries.length > 1 ? (
                    <FilterChips
                        label={t("musecat.list.regions")}
                        row
                        multiple={false}
                        value={region ? [region] : []}
                        onValueChange={(values) => {
                            setRegion(
                                values[0] && values[0] !== region
                                    ? values[0]
                                    : null
                            );
                            setPage(1);
                        }}
                        options={regionEntries.map(([name]) => ({
                            value: name,
                            label: name,
                        }))}
                    />
                ) : null}
                {failed ? (
                    <div data-sheet-peek>
                        <StatusMessage
                            severity="info"
                            tone="quiet"
                            title={t("musecat.list.failed")}
                            action={
                                <ActionButton
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                        setAttempt((value) => value + 1)
                                    }
                                >
                                    {t("musecat.list.retry")}
                                </ActionButton>
                            }
                        />
                    </div>
                ) : null}
                {result && items.length ? (
                    <section className="nl-musecat-section" aria-busy={busy}>
                        <ul className="nl-musecat-lines">
                            {items.map((item) => (
                                <li key={item.arcade.id}>
                                    <MusecatListRow
                                        arcade={item.arcade}
                                        href={href(
                                            `/gamecenter/${item.arcade.slug}`
                                        )}
                                        distance={
                                            origin.source === "device"
                                                ? distance(item.distanceKm)
                                                : null
                                        }
                                        nostalgiaCount={item.nostalgiaCount}
                                        openFlags={item.openFlags}
                                        closed={item.closed}
                                        selected={item.arcade.id === selectedId}
                                        now={now}
                                    />
                                </li>
                            ))}
                        </ul>
                        {selectedId !== null && !wide ? null : (
                            <Pagination
                                page={result.page}
                                totalPages={result.lastPage}
                                onPageChange={(value) => {
                                    setPage(value);
                                    // 쪽을 넘기면 목록 맨 위로 되돌립니다.
                                    bodyRef.current?.scrollTo({ top: 0 });
                                }}
                                busy={busy}
                                label={t("musecat.list.pages")}
                                pageLabel={(value) =>
                                    t("musecat.list.page", { page: value })
                                }
                                previousLabel={t("musecat.list.previous")}
                                nextLabel={t("musecat.list.next")}
                            />
                        )}
                    </section>
                ) : result && !busy && !failed ? (
                    <p className="nl-body-secondary nl-muted" data-sheet-peek>
                        {t("musecat.list.empty")}
                    </p>
                ) : null}
            </ArcadeMapSheet>
        </PageContainer>
    );
}
