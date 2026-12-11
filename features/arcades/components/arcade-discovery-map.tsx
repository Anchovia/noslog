"use client";

import * as Popover from "@radix-ui/react-popover";
import {
    createLucideIcon,
    LocateFixed,
    LocateIcon,
    LocateOff,
} from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import Button from "@/components/ui/button";
import { overlayPosition } from "@/components/ui/overlay-position";
import { StatusMessage } from "@/components/ui/status-message";
import type {
    KakaoCustomOverlay,
    KakaoMapInstance,
    KakaoOverlay,
} from "@/features/arcades/kakao-maps";
import { loadKakaoMaps } from "@/features/arcades/kakao-maps";
import { sendAnalytics } from "@/lib/analytics-client";
import { readTokenPixels } from "@/lib/design-tokens";

type KakaoApi = Awaited<ReturnType<typeof loadKakaoMaps>>;

// 목록 카드를 눌렀을 때 옮겨 갈 확대 단계입니다. 동네 골목이 보이고 이웃 핀이 따로 갈라지는 단계입니다.
const FOCUS_CARD_LEVEL = 4;
import {
    clusterDiameter,
    groupMapPoints,
} from "@/features/arcades/arcade-map-symbols";
import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";
import type { ArcadeBounds } from "@/features/arcades/types/arcade-geography";

// 핀 하나의 SVG이며 lucide map-pin 기하(24 상자)를 씁니다. 채움 핀이라 아이콘 스트로크 규칙 밖입니다.
const CLUSTER_LIST_LIMIT = 5;
const PIN_PATH =
    "M12 2C8.1 2 5 5.1 5 9c0 5.3 7 13 7 13s7-7.7 7-13c0-3.9-3.1-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z";
// lucide circle-question-mark에서 원을 뺀 물음표입니다. 둥근 버튼 배경이 원 역할을 합니다.
const QuestionMark = createLucideIcon("question-mark", [
    ["path", { d: "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3", key: "1u773s" }],
    ["path", { d: "M12 17h.01", key: "p32p05" }],
]);

/**
 * 오락실 지도입니다. 축소하면 범위 안 개수를 든 원(버블)을, 확대하면 오락실마다 핀을 보여 줍니다.
 * 핀을 누르면 그 오락실이 선택되고(목록 카드와 같은 집합), 버블을 누르면 그 범위로 확대합니다.
 * 지도를 움직이면 이 지역에서 검색 버튼이 떠서 목록을 그 범위로 좁힙니다.
 */
export default function ArcadeDiscoveryMap({
    appKey,
    arcades,
    selectedId,
    highlightedId = null,
    onSelect,
    onSearchArea,
    onStateChange,
    inlineError = false,
    focusLevel = 5,
    focusRequest = null,
    wheelZoom = false,
    onCenterChange,
    centerRequest = null,
    locate,
    labels = false,
    onBackgroundClick,
}: {
    appKey: string;
    arcades: PublicArcade[];
    selectedId: number | null;
    /** 목록 카드에 올리거나 키 포커스한 동안만 강조하는 핀입니다. 흰 핀과 이름 판을 맨 위에 두고 크기는 그대로 둡니다. */
    highlightedId?: number | null;
    onSelect: (id: number) => void;
    onSearchArea?: (bounds: ArcadeBounds) => void;
    /** 불러오는 중, 준비, 실패 상태를 알립니다. 목록 페이지는 지도가 떴을 때만 시트 배치를 씁니다. */
    onStateChange?: (state: "loading" | "ready" | "error") => void;
    inlineError?: boolean;
    /** 오락실이 하나일 때 쓰는 확대 단계입니다(상세 위치 지도는 더 가깝게 씁니다). */
    focusLevel?: number;
    /** 이 오락실로 옮겨 가 확대하라는 요청입니다. seq가 바뀔 때마다 한 번 처리하므로 같은 카드를 다시 눌러도 다시 옮깁니다. */
    focusRequest?: { id: number; seq: number } | null;
    /** 마우스 휠 확대와 축소를 켭니다. 지도 전용 영역(목록 페이지)에서만 켜고, 페이지 흐름에 끼인 지도는 스크롤이 걸려 끕니다. */
    wheelZoom?: boolean;
    /** 지도 중심이 멈출 때마다 부릅니다(뮤즈캣 목록의 지도에서 고를 때 씁니다). */
    onCenterChange?: (center: { latitude: number; longitude: number }) => void;
    /** 이 좌표로 옮기라는 요청입니다(주소 검색 결과). seq가 바뀔 때마다 한 번 처리합니다. */
    centerRequest?: { latitude: number; longitude: number; seq: number } | null;
    /**
     * 내 위치 버튼입니다(뮤즈캣 목록에서 구글 지도, 카카오맵, 스타벅스 실측과 같은 조준선 하나를 씁니다).
     * 범례 물음표 위에 같은 둥근 버튼으로 쌓습니다. 상태는 대기, 찾는 중(빈 조준선), 내 위치(채운 조준선, 정보색), 거부(사선)입니다.
     */
    locate?: {
        state: "idle" | "busy" | "active" | "denied";
        onLocate: () => void;
    };
    /** 핀 옆에 이름 판을 보여 줍니다(지도 앱 실측). 다른 이름 판과 겹치면 뒤에 그린 것을 숨깁니다. */
    labels?: boolean;
    /** 핀과 버블이 아닌 지도 바탕을 눌렀을 때 부릅니다(고른 오락실을 풉니다). */
    onBackgroundClick?: () => void;
}) {
    const t = useTranslations();
    const container = useRef<HTMLDivElement>(null);
    const mapRef = useRef<KakaoMapInstance | null>(null);
    const apiRef = useRef<KakaoApi | null>(null);
    // 코드가 옮긴 이동(카드, 핀)은 이 지역에서 검색 버튼을 띄우지 않고, 이용자가 움직였을 때만 띄웁니다.
    const programmaticMove = useRef(false);
    // 마지막으로 옮겨 간 좌표입니다. 지도 크기가 바뀌면(전체 지도 모드 전환) 다시 가운데로 옮기고, 이용자가 끌면 잊습니다.
    const focusedPoint = useRef<{ latitude: number; longitude: number } | null>(
        null
    );
    const renderRef = useRef<(() => void) | null>(null);
    const selectionRef = useRef<(() => void) | null>(null);
    const highlightRef = useRef<(() => void) | null>(null);
    // 지도 중심이 멈출 때 알립니다(뮤즈캣 목록의 지도에서 고를 때). 지도 만드는 효과 안에서 부릅니다.
    const centerChanged = useEffectEvent(
        (center: { latitude: number; longitude: number }) =>
            onCenterChange?.(center)
    );
    const [state, setState] = useState<"loading" | "ready" | "error">(
        "loading"
    );
    const [pendingBounds, setPendingBounds] = useState<ArcadeBounds | null>(
        null
    );
    const [attempt, setAttempt] = useState(0);
    const select = useEffectEvent(onSelect);
    const backgroundClick = useEffectEvent(() => onBackgroundClick?.());
    const showLabels = useEffectEvent(() => labels);
    const currentArcades = useEffectEvent(() => arcades);
    const currentSelected = useEffectEvent(() => selectedId);
    const currentHighlighted = useEffectEvent(() => highlightedId);
    const reportState = useEffectEvent((next: "loading" | "ready" | "error") =>
        onStateChange?.(next)
    );
    useEffect(() => {
        reportState(state);
    }, [state]);

    useEffect(() => {
        if (!container.current) return;
        const canvas = container.current;
        let disposed = false;
        let overlays: KakaoOverlay[] = [];
        const pins = new Map<
            number,
            { button: HTMLButtonElement; overlay: KakaoCustomOverlay }
        >();
        let previousSelected: number | null = null;
        let cleanup = () => {};
        setState("loading");
        loadKakaoMaps(appKey)
            .then((api) => {
                if (disposed || !container.current) return;
                // 외부 API 통계로 지도를 실제로 연 횟수를 셉니다(카카오 쪽 호출량의 근사치입니다).
                sendAnalytics({ type: "event", name: "kakao-map" });
                apiRef.current = api;
                const map = new api.maps.Map(container.current, {
                    center: new api.maps.LatLng(36.2, 127.5),
                    level: 12,
                    scrollwheel: wheelZoom,
                });
                mapRef.current = map;
                const mapped = currentArcades().filter(
                    (item) => item.latitude !== null && item.longitude !== null
                );
                if (mapped.length) {
                    const bounds = new api.maps.LatLngBounds();
                    mapped.forEach((item) =>
                        bounds.extend(
                            new api.maps.LatLng(item.latitude!, item.longitude!)
                        )
                    );
                    map.setBounds(bounds);
                    if (mapped.length === 1) map.setLevel(focusLevel);
                }
                const render = () => {
                    const focused =
                        document.activeElement instanceof HTMLElement &&
                        canvas.contains(document.activeElement)
                            ? document.activeElement.dataset.markerKey
                            : undefined;
                    overlays.forEach((overlay) => overlay.setMap(null));
                    overlays = [];
                    pins.clear();
                    previousSelected = currentSelected();
                    const projection = map.getProjection();
                    const points = currentArcades()
                        .filter(
                            (item) =>
                                item.latitude !== null &&
                                item.longitude !== null
                        )
                        .map((arcade) => ({
                            ...projection.containerPointFromCoords(
                                new api.maps.LatLng(
                                    arcade.latitude!,
                                    arcade.longitude!
                                )
                            ),
                            arcade,
                        }));
                    // 버블 지름은 토큰에서 가져옵니다(32에서 48까지).
                    const smallest = readTokenPixels(canvas, "--nl-spacing-32");
                    const largest = readTokenPixels(canvas, "--nl-spacing-48");
                    const named: HTMLElement[] = [];
                    for (const group of groupMapPoints(points)) {
                        const cluster = group.points.length > 1;
                        const arcade = group.points[0].arcade;
                        const selected =
                            !cluster && arcade.id === currentSelected();
                        const button = document.createElement("button");
                        button.type = "button";
                        button.className = cluster
                            ? "nl-arcade-marker nl-arcade-marker--bubble"
                            : "nl-arcade-marker nl-arcade-marker--pin";
                        button.dataset.markerKey = group.points
                            .map((point) => point.arcade.id)
                            .sort((a, b) => a - b)
                            .join("-");
                        button.setAttribute(
                            "aria-label",
                            cluster
                                ? t("arcades.cluster", {
                                      count: group.points.length,
                                  })
                                : arcade.name
                        );
                        if (cluster) {
                            const face = document.createElement("span");
                            face.className =
                                "nl-arcade-marker__bubble nl-control";
                            const diameter = clusterDiameter(
                                group.points.length,
                                smallest,
                                largest
                            );
                            face.style.width = `${diameter}px`;
                            face.style.height = `${diameter}px`;
                            face.textContent = String(group.points.length);
                            button.append(face);
                            // 올리면 묶음 안 이름 목록을 다섯까지 보여 주고 나머지는 개수로 줄입니다.
                            const list = document.createElement("span");
                            list.className =
                                "nl-floating-panel nl-arcade-marker__label nl-arcade-marker__label--hover nl-arcade-marker__label--list nl-metadata";
                            list.setAttribute("aria-hidden", "true");
                            for (const point of group.points.slice(
                                0,
                                CLUSTER_LIST_LIMIT
                            )) {
                                const name = document.createElement("span");
                                name.textContent = point.arcade.name;
                                list.append(name);
                            }
                            if (group.points.length > CLUSTER_LIST_LIMIT) {
                                const more = document.createElement("span");
                                more.textContent = t("arcades.clusterMore", {
                                    count:
                                        group.points.length -
                                        CLUSTER_LIST_LIMIT,
                                });
                                list.append(more);
                            }
                            button.append(list);
                        } else {
                            button.setAttribute(
                                "aria-pressed",
                                String(selected)
                            );
                            if (arcade.id === currentHighlighted())
                                button.dataset.highlighted = "true";
                            const svg = document.createElementNS(
                                "http://www.w3.org/2000/svg",
                                "svg"
                            );
                            svg.setAttribute("viewBox", "0 0 24 24");
                            svg.setAttribute("aria-hidden", "true");
                            svg.classList.add("nl-arcade-marker__pin");
                            const path = document.createElementNS(
                                "http://www.w3.org/2000/svg",
                                "path"
                            );
                            path.setAttribute("d", PIN_PATH);
                            svg.append(path);
                            button.append(svg);
                            // 이름은 버튼의 접근성 이름이 이미 말하므로 판은 보이기만 합니다.
                            // 이름 판을 켜지 않은 지도는 올림이나 키 포커스 때만 띄웁니다.
                            const label = document.createElement("span");
                            label.className = showLabels()
                                ? "nl-arcade-marker__label nl-arcade-marker__label--name nl-caption nl-caption--medium"
                                : "nl-floating-panel nl-arcade-marker__label nl-arcade-marker__label--hover nl-metadata";
                            label.setAttribute("aria-hidden", "true");
                            label.textContent = arcade.name;
                            button.append(label);
                            if (showLabels()) named.push(label);
                        }
                        button.addEventListener("click", () => {
                            if (cluster) {
                                const bounds = new api.maps.LatLngBounds();
                                group.points.forEach((point) =>
                                    bounds.extend(
                                        new api.maps.LatLng(
                                            point.arcade.latitude!,
                                            point.arcade.longitude!
                                        )
                                    )
                                );
                                map.setBounds(bounds);
                            } else select(arcade.id);
                        });
                        const latitude =
                            group.points.reduce(
                                (sum, point) => sum + point.arcade.latitude!,
                                0
                            ) / group.points.length;
                        const longitude =
                            group.points.reduce(
                                (sum, point) => sum + point.arcade.longitude!,
                                0
                            ) / group.points.length;
                        const overlay = new api.maps.CustomOverlay({
                            map,
                            position: new api.maps.LatLng(latitude, longitude),
                            content: button,
                            xAnchor: 0.5,
                            // 핀은 끝이 좌표를 가리키고, 버블은 중심이 좌표를 가리킵니다.
                            yAnchor: cluster ? 0.5 : 1,
                            zIndex: button.dataset.highlighted
                                ? 4
                                : selected
                                  ? 3
                                  : cluster
                                    ? 1
                                    : 2,
                        });
                        overlays.push(overlay);
                        // 올리거나 포커스한 마커의 이름 판이 이웃 핀 아래로 가려지지 않게 맨 위로 올립니다.
                        const raise = () => overlay.setZIndex(4);
                        const lower = () =>
                            overlay.setZIndex(
                                button.dataset.highlighted
                                    ? 4
                                    : button.getAttribute("aria-pressed") ===
                                        "true"
                                      ? 3
                                      : cluster
                                        ? 1
                                        : 2
                            );
                        button.addEventListener("pointerenter", raise);
                        button.addEventListener("pointerleave", lower);
                        button.addEventListener("focus", raise);
                        button.addEventListener("blur", lower);
                        if (!cluster) pins.set(arcade.id, { button, overlay });
                        if (focused === button.dataset.markerKey)
                            button.focus({ preventScroll: true });
                    }
                    // 이름 판끼리 겹치면 고른 핀과 먼저 그린 핀의 것을 남기고 나머지는 숨깁니다.
                    if (named.length)
                        requestAnimationFrame(() => {
                            const kept: DOMRect[] = [];
                            const ordered = [...named].sort(
                                (a, b) =>
                                    Number(
                                        b.parentElement?.getAttribute(
                                            "aria-pressed"
                                        ) === "true"
                                    ) -
                                    Number(
                                        a.parentElement?.getAttribute(
                                            "aria-pressed"
                                        ) === "true"
                                    )
                            );
                            for (const label of ordered) {
                                label.hidden = false;
                                const box = label.getBoundingClientRect();
                                const hit = kept.some(
                                    (other) =>
                                        box.left < other.right &&
                                        box.right > other.left &&
                                        box.top < other.bottom &&
                                        box.bottom > other.top
                                );
                                const pin = label.parentElement;
                                if (hit) {
                                    label.hidden = true;
                                    if (pin) pin.dataset.dot = "true";
                                } else {
                                    kept.push(box);
                                    if (pin) delete pin.dataset.dot;
                                }
                            }
                        });
                };
                renderRef.current = render;
                // 선택만 바뀌면 기존 핀의 상태와 겹침 순서만 갱신하고 포커스와 DOM은 유지합니다.
                selectionRef.current = () => {
                    const selected = currentSelected();
                    if (selected === previousSelected) return;
                    for (const id of [previousSelected, selected]) {
                        const pin = id === null ? undefined : pins.get(id);
                        if (!pin) continue;
                        pin.button.setAttribute(
                            "aria-pressed",
                            String(id === selected)
                        );
                        pin.overlay.setZIndex(id === selected ? 3 : 2);
                    }
                    previousSelected = selected;
                    if (showLabels()) render();
                };
                // 강조만 바뀌면 그 두 핀의 표시와 겹침 순서만 바꿉니다.
                let previousHighlighted: number | null = null;
                highlightRef.current = () => {
                    const highlighted = currentHighlighted();
                    if (highlighted === previousHighlighted) return;
                    for (const id of [previousHighlighted, highlighted]) {
                        const pin = id === null ? undefined : pins.get(id);
                        if (!pin) continue;
                        if (id === highlighted) {
                            pin.button.dataset.highlighted = "true";
                            pin.overlay.setZIndex(4);
                        } else {
                            delete pin.button.dataset.highlighted;
                            pin.overlay.setZIndex(
                                pin.button.getAttribute("aria-pressed") ===
                                    "true"
                                    ? 3
                                    : 2
                            );
                        }
                    }
                    previousHighlighted = highlighted;
                };
                const markBounds = () => {
                    if (programmaticMove.current) return;
                    focusedPoint.current = null;
                    const bounds = map.getBounds();
                    const southWest = bounds.getSouthWest();
                    const northEast = bounds.getNorthEast();
                    setPendingBounds({
                        south: southWest.getLat(),
                        west: southWest.getLng(),
                        north: northEast.getLat(),
                        east: northEast.getLng(),
                    });
                };
                const settle = () => {
                    programmaticMove.current = false;
                };
                const reportCenter = () => {
                    const center = map.getCenter();
                    centerChanged({
                        latitude: center.getLat(),
                        longitude: center.getLng(),
                    });
                };
                api.maps.event.addListener(map, "idle", render);
                api.maps.event.addListener(map, "idle", settle);
                api.maps.event.addListener(map, "idle", reportCenter);
                api.maps.event.addListener(map, "dragend", markBounds);
                api.maps.event.addListener(map, "click", backgroundClick);
                api.maps.event.addListener(map, "zoom_changed", markBounds);
                const observer = new ResizeObserver(() => {
                    map.relayout();
                    const point = focusedPoint.current;
                    // 크기가 바뀌는 순간에는 애니메이션 없이 제자리로 둡니다.
                    if (point) {
                        programmaticMove.current = true;
                        map.setCenter(
                            new api.maps.LatLng(point.latitude, point.longitude)
                        );
                    }
                    render();
                });
                observer.observe(container.current);
                cleanup = () => {
                    observer.disconnect();
                    api.maps.event.removeListener(map, "idle", render);
                    api.maps.event.removeListener(map, "idle", settle);
                    api.maps.event.removeListener(map, "idle", reportCenter);
                    api.maps.event.removeListener(map, "dragend", markBounds);
                    api.maps.event.removeListener(
                        map,
                        "click",
                        backgroundClick
                    );
                    api.maps.event.removeListener(
                        map,
                        "zoom_changed",
                        markBounds
                    );
                };
                render();
                setState("ready");
            })
            .catch(() => {
                if (!disposed) setState("error");
            });
        return () => {
            disposed = true;
            cleanup();
            overlays.forEach((overlay) => overlay.setMap(null));
            renderRef.current = null;
            selectionRef.current = null;
            highlightRef.current = null;
            pins.clear();
            mapRef.current = null;
            apiRef.current = null;
            canvas.replaceChildren();
        };
    }, [appKey, attempt, focusLevel, t, wheelZoom]);

    useEffect(() => {
        renderRef.current?.();
    }, [arcades]);

    useEffect(() => {
        selectionRef.current?.();
    }, [selectedId]);

    useEffect(() => {
        highlightRef.current?.();
    }, [highlightedId]);

    // 카드를 누르면 그 핀으로 옮깁니다. 이미 더 가까이 보고 있으면 확대 단계는 그대로 두고 옮기기만 합니다.
    const focusArcade = useEffectEvent((id: number) => {
        const map = mapRef.current;
        const api = apiRef.current;
        const arcade = arcades.find((item) => item.id === id);
        if (
            !map ||
            !api ||
            !arcade ||
            arcade.latitude === null ||
            arcade.longitude === null
        )
            return;
        programmaticMove.current = true;
        focusedPoint.current = {
            latitude: arcade.latitude,
            longitude: arcade.longitude,
        };
        // 모드 전환으로 크기가 막 바뀐 경우를 위해 먼저 크기를 다시 읽습니다(ResizeObserver보다 먼저 올 수 있습니다).
        map.relayout();
        if (map.getLevel() > FOCUS_CARD_LEVEL) map.setLevel(FOCUS_CARD_LEVEL);
        // 지도는 핀으로 곧바로 옮깁니다(움직임이 없습니다).
        map.setCenter(new api.maps.LatLng(arcade.latitude, arcade.longitude));
    });
    useEffect(() => {
        if (focusRequest && state === "ready") focusArcade(focusRequest.id);
    }, [focusRequest, state]);
    const moveTo = useEffectEvent((latitude: number, longitude: number) => {
        const map = mapRef.current;
        const api = apiRef.current;
        if (!map || !api) return;
        programmaticMove.current = true;
        focusedPoint.current = { latitude, longitude };
        if (map.getLevel() > FOCUS_CARD_LEVEL) map.setLevel(FOCUS_CARD_LEVEL);
        map.setCenter(new api.maps.LatLng(latitude, longitude));
    });
    useEffect(() => {
        if (centerRequest && state === "ready")
            moveTo(centerRequest.latitude, centerRequest.longitude);
    }, [centerRequest, state]);

    return (
        <div
            className="nl-arcade-map"
            data-state={state}
            data-inline-error={(inlineError && state === "error") || undefined}
            aria-label={t("arcades.distributionMap")}
        >
            <div className="nl-arcade-map__canvas" ref={container} />
            {state !== "ready" ? (
                <div
                    className="nl-arcade-map__status nl-body-secondary"
                    role="status"
                >
                    {state === "loading" ? (
                        // 모양을 모르는 한 덩어리이므로 가운데 스피너 하나만 두고 문장은 화면 읽기에만 씁니다.
                        <>
                            <span
                                className="nl-spinner"
                                data-size="medium"
                                aria-hidden
                            />
                            <span className="sr-only">
                                {t("arcades.mapLoading")}
                            </span>
                        </>
                    ) : (
                        // 실패는 공용 상태 메시지로 보여 줍니다. 목록 지도는 오류 글자를, 위치 지도는 흐린 한 줄(구역 불러오기 실패)을 쓰고 둘 다 고스트 M 다시 시도 버튼을 둡니다.
                        <StatusMessage
                            severity={inlineError ? "danger" : "info"}
                            tone={inlineError ? "inline" : "quiet"}
                            title={t("arcades.mapLoadError")}
                            action={
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                        setAttempt((value) => value + 1)
                                    }
                                >
                                    {t("common.retry")}
                                </Button>
                            }
                        />
                    )}
                </div>
            ) : (
                <>
                    {/* 확대와 축소 버튼은 없고, 목록과 상세 지도 모두 두 손가락(목록은 휠도)으로 확대합니다. */}
                    {pendingBounds && onSearchArea ? (
                        <button
                            className="nl-arcade-map__area nl-control"
                            type="button"
                            onClick={() => {
                                onSearchArea(pendingBounds);
                                setPendingBounds(null);
                            }}
                        >
                            {t("arcades.searchArea")}
                        </button>
                    ) : null}
                </>
            )}
            {/* 오른쪽 아래 둥근 버튼 묶음이며 내 위치(있으면)가 위에, 범례가 아래에 놓입니다. */}
            <div className="nl-arcade-map__controls">
                {locate && !(inlineError && state === "error") ? (
                    <button
                        type="button"
                        className="nl-arcade-map__legend nl-arcade-map__locate nl-focus-inset"
                        data-state={locate.state}
                        aria-label={t(
                            locate.state === "busy"
                                ? "arcades.nearMeBusy"
                                : locate.state === "denied"
                                  ? "arcades.myLocationDenied"
                                  : "arcades.myLocation"
                        )}
                        title={t(
                            locate.state === "denied"
                                ? "arcades.myLocationDenied"
                                : "arcades.myLocation"
                        )}
                        aria-busy={locate.state === "busy" || undefined}
                        onClick={locate.onLocate}
                    >
                        {locate.state === "busy" ? (
                            <LocateIcon className="nl-icon" aria-hidden />
                        ) : locate.state === "denied" ? (
                            <LocateOff className="nl-icon" aria-hidden />
                        ) : (
                            <LocateFixed className="nl-icon" aria-hidden />
                        )}
                    </button>
                ) : null}
                {/* 범례는 오른쪽 아래 둥근 물음표 버튼이고, 누르면 버튼 위로 팝오버가 뜹니다(바깥을 누르거나 Esc로 닫힙니다). */}
                {onSearchArea && !(inlineError && state === "error") ? (
                    <Popover.Root>
                        <Popover.Trigger asChild>
                            <button
                                type="button"
                                className="nl-arcade-map__legend nl-focus-inset"
                                aria-label={t("arcades.legend")}
                            >
                                <QuestionMark className="nl-icon" aria-hidden />
                            </button>
                        </Popover.Trigger>
                        <Popover.Portal>
                            <Popover.Content
                                side="top"
                                align="end"
                                sideOffset={overlayPosition.sideOffset}
                                collisionPadding={
                                    overlayPosition.collisionPadding
                                }
                                className="noslog-ui nl-floating-panel nl-arcade-map__legend-popover"
                            >
                                <strong className="nl-emphasis-label">
                                    {t("arcades.legend")}
                                </strong>
                                <ul className="nl-control">
                                    {(
                                        [
                                            "arcades.legendPin",
                                            "arcades.legendBubble",
                                            "arcades.legendSelected",
                                        ] as const
                                    ).map((key) => (
                                        <li key={key}>{t(key)}</li>
                                    ))}
                                </ul>
                            </Popover.Content>
                        </Popover.Portal>
                    </Popover.Root>
                ) : null}
            </div>
        </div>
    );
}
