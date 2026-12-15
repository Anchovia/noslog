"use client";

import {
    type ComponentProps,
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { createPortal } from "react-dom";

import ArcadeDiscoveryMap from "./arcade-discovery-map";

type MapProps = ComponentProps<typeof ArcadeDiscoveryMap>;
type MapState = "loading" | "ready" | "error";

type HostContext = {
    host: HTMLDivElement | null;
    active: boolean;
    mapState: MapState;
    register: (props: MapProps) => void;
    mountSlot: () => () => void;
};

const MapHostContext = createContext<HostContext | null>(null);

/**
 * 오락실 목록, 상세, 기체 화면이 한 지도를 나눠 씁니다. 지도는 이 레이아웃에서 한 번만 만들고,
 * 화면이 바뀌면 지도 DOM을 새 화면의 자리(`ArcadeMapSlot`)로 옮겨 카메라만 움직입니다.
 */
export function ArcadeMapHost({ children }: { children: ReactNode }) {
    // 서버에는 DOM이 없습니다. 지도는 화면이 자리를 등록한 뒤에야 그려지므로 하이드레이션 마크업은 같습니다.
    const [host] = useState(() => {
        if (typeof document === "undefined") return null;
        const element = document.createElement("div");
        element.className = "nl-arcade-map-host";
        return element;
    });
    const [props, setProps] = useState<MapProps | null>(null);
    const [mapState, setMapState] = useState<MapState>("loading");
    const slots = useRef(0);
    // 화면이 바뀌는 사이 자리가 잠깐 비어도 지도를 지우지 않습니다. 자리가 끝내 없을 때만 내립니다.
    const mountSlot = useCallback(() => {
        slots.current += 1;
        return () => {
            slots.current -= 1;
            window.setTimeout(() => {
                if (slots.current === 0) setProps(null);
            }, 0);
        };
    }, []);
    const value = useMemo<HostContext>(
        () => ({
            host,
            active: props !== null,
            mapState,
            register: setProps,
            mountSlot,
        }),
        [host, props, mapState, mountSlot]
    );
    return (
        <MapHostContext.Provider value={value}>
            {children}
            {host && props
                ? createPortal(
                      <ArcadeDiscoveryMap
                          {...props}
                          onStateChange={setMapState}
                      />,
                      host
                  )
                : null}
        </MapHostContext.Provider>
    );
}

export function useArcadeMapActive() {
    return useContext(MapHostContext)?.active ?? false;
}

/**
 * 지도가 들어갈 자리입니다. `mapProps`가 있으면 그 화면의 핀, 선택, 이동 요청을 지도에 넘기고,
 * 없으면(로딩 틀) 이미 떠 있는 지도를 그대로 보여 주기만 합니다.
 */
export function ArcadeMapSlot({
    mapProps,
}: {
    mapProps?: Omit<MapProps, "onStateChange"> & {
        onStateChange?: MapProps["onStateChange"];
    };
}) {
    const context = useContext(MapHostContext);
    const slot = useRef<HTMLDivElement>(null);
    const host = context?.host ?? null;
    const mountSlot = context?.mountSlot;
    const register = context?.register;
    useLayoutEffect(() => {
        const element = slot.current;
        if (!element || !host) return;
        element.appendChild(host);
    }, [host]);
    useLayoutEffect(() => mountSlot?.(), [mountSlot]);
    useLayoutEffect(() => {
        if (mapProps) register?.(mapProps);
    });
    const mapState = context?.mapState ?? "loading";
    const onStateChange = mapProps?.onStateChange;
    useEffect(() => {
        onStateChange?.(mapState);
    }, [mapState, onStateChange]);
    return <div ref={slot} className="nl-arcade-map-slot" />;
}
