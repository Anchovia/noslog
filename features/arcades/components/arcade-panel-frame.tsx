"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { useLocalizedHref } from "@/components/i18n/locale-provider";
import { useArcadeSession } from "@/features/arcades/hooks/use-arcade-session";
import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";
import type { ArcadeMapPin } from "@/features/arcades/types/arcade-geography";
import useMediaQuery from "@/lib/hooks/use-media-query";

import { ArcadeMapSlot } from "./arcade-map-host";

/** 주소로 바로 연 화면에는 목록을 거치지 않았으니 고른 핀만 둡니다. */
export default function ArcadePanelFrame({
    appKey,
    arcade,
    all,
    children,
}: {
    appKey: string;
    arcade: PublicArcade;
    all: ArcadeMapPin[];
    children: React.ReactNode;
}) {
    const wide = useMediaQuery("(min-width: 1056px)");
    const router = useRouter();
    const href = useLocalizedHref();
    const fromList = useArcadeSession((state) => state.selectedId) !== null;
    // 화면이 바뀔 때만 카메라를 옮기도록 요청 객체를 오락실마다 하나로 둡니다.
    const focusRequest = useMemo(
        () => ({ id: arcade.id, seq: 1 }),
        [arcade.id]
    );
    if (!wide) return <>{children}</>;
    const pins = fromList ? all : [arcade];
    return (
        <div className="nl-arcade-frame">
            <div className="nl-arcade-frame__map">
                <ArcadeMapSlot
                    mapProps={{
                        inlineError: true,
                        wheelZoom: true,
                        labels: true,
                        appKey,
                        arcades: pins,
                        selectedId: arcade.id,
                        focusRequest,
                        onSelect: (id) => {
                            const target = pins.find((item) => item.id === id);
                            if (target && target.id !== arcade.id)
                                router.push(href(`/gamecenter/${target.slug}`));
                        },
                    }}
                />
            </div>
            <aside className="nl-arcade-frame__panel">{children}</aside>
        </div>
    );
}
