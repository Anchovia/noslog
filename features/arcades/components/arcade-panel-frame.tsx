"use client";

import { useRouter } from "next/navigation";

import { useLocalizedHref } from "@/components/i18n/locale-provider";
import { useArcadeSession } from "@/features/arcades/hooks/use-arcade-session";
import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";
import useMediaQuery from "@/lib/hooks/use-media-query";

import ArcadeDiscoveryMap from "./arcade-discovery-map";

/** 주소로 바로 연 화면에는 목록을 거치지 않았으니 고른 핀만 둔다 */
export default function ArcadePanelFrame({
    appKey,
    arcade,
    all,
    children,
}: {
    appKey: string;
    arcade: PublicArcade;
    all: PublicArcade[];
    children: React.ReactNode;
}) {
    const wide = useMediaQuery("(min-width: 1056px)");
    const router = useRouter();
    const href = useLocalizedHref();
    const fromList = useArcadeSession((state) => state.selectedId) !== null;
    if (!wide) return <>{children}</>;
    const pins = fromList ? all : [arcade];
    return (
        <div className="nl-arcade-frame">
            <div className="nl-arcade-frame__map">
                <ArcadeDiscoveryMap
                    inlineError
                    wheelZoom
                    labels
                    appKey={appKey}
                    arcades={pins}
                    selectedId={arcade.id}
                    focusRequest={{ id: arcade.id, seq: 1 }}
                    onSelect={(id) => {
                        const target = pins.find((item) => item.id === id);
                        if (target && target.id !== arcade.id)
                            router.push(href(`/gamecenter/${target.slug}`));
                    }}
                />
            </div>
            <aside className="nl-arcade-frame__panel">{children}</aside>
        </div>
    );
}
