import { Suspense } from "react";

import ArcadeDiscoveryPage from "@/features/arcades/components/arcade-discovery-page";
import { ArcadeDiscoveryLoading } from "@/features/arcades/components/arcade-loading";
import { getPublicArcades } from "@/features/arcades/server/public-arcade-service";
import MusecatArcadeListPage from "@/features/musecat/components/musecat-arcade-list-page";
import { getMusecatMode } from "@/features/musecat/server/musecat-mode";
import { getRequestOrigin } from "@/features/musecat/server/request-origin";
import { clientEnv } from "@/lib/env/client";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";

export async function generateMetadata() {
    const { locale, t } = await getServerI18n();

    return createPageMetadata({
        title: t("arcades.title"),
        description: t("arcades.metaDescription"),
        path: localizePath("/gamecenter", locale),
    });
}

// 상세(slug)가 이 목록 틀 뒤에 가려지지 않게 loading.tsx 대신 이 페이지 안에서만 Suspense 로 감싼다
export default function GamecenterPage() {
    return (
        <Suspense fallback={<ArcadeDiscoveryLoading />}>
            <GamecenterContent />
        </Suspense>
    );
}
async function GamecenterContent() {
    // 뮤즈캣 연동(2026-10-20) — MUSECAT_MODE=mock 일 때만 새 목록. live 목록은 연결 사용자 토큰 · 주변 검색 확정 뒤에 붙인다
    if (getMusecatMode() === "mock")
        return (
            <MusecatArcadeListPage
                appKey={clientEnv.NEXT_PUBLIC_KAKAO_MAP_APP_KEY ?? ""}
                initialOrigin={await getRequestOrigin()}
            />
        );
    const arcades = await getPublicArcades();
    return (
        <ArcadeDiscoveryPage
            appKey={clientEnv.NEXT_PUBLIC_KAKAO_MAP_APP_KEY ?? ""}
            arcades={arcades}
        />
    );
}
