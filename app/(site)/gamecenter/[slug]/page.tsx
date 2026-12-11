import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

import ArcadeDetailPage from "@/features/arcades/components/arcade-detail-page";
import { ArcadeDetailLoading } from "@/features/arcades/components/arcade-loading";
import {
    getPublicArcade,
    getPublicArcades,
} from "@/features/arcades/server/public-arcade-service";
import MusecatArcadeDetailPage from "@/features/musecat/components/musecat-arcade-detail-page";
import { getMusecatArcadePage } from "@/features/musecat/server/musecat-arcade-service";
import { getMusecatMode } from "@/features/musecat/server/musecat-mode";
import { clientEnv } from "@/lib/env/client";
import { getLocalizedHref } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";
import { getUser } from "@/lib/user";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
    const { slug } = await params;
    const { locale, t } = await getServerI18n();
    const arcade = await getPublicArcade(slug);
    if (!arcade)
        return createPageMetadata({
            title: t("arcades.title"),
            path: getLocalizedHref("/gamecenter", locale),
            noIndex: true,
        });
    return createPageMetadata({
        title: arcade.name,
        description: t("arcades.detailMetaDescription", { name: arcade.name }),
        path: getLocalizedHref(`/gamecenter/${arcade.slug}`, locale),
    });
}

// 캐비닛이 이 상세 틀 뒤에 가려지지 않게 loading.tsx 대신 이 페이지 안에서만 Suspense로 감쌉니다.
export default function ArcadeDetailRoute({ params }: Props) {
    return (
        <Suspense fallback={<ArcadeDetailLoading />}>
            <ArcadeDetailContent params={params} />
        </Suspense>
    );
}
async function ArcadeDetailContent({ params }: Props) {
    const { slug } = await params;
    const [arcade, user, { locale }] = await Promise.all([
        getPublicArcade(slug),
        getUser(),
        getServerI18n(),
    ]);
    if (!arcade) notFound();
    if (slug !== arcade.slug)
        permanentRedirect(
            getLocalizedHref(`/gamecenter/${arcade.slug}`, locale)
        );
    const all = await getPublicArcades();
    // 뮤즈캣 연동은 MUSECAT_MODE가 켜져 있고 뮤즈캣 문서를 받았을 때만 새 상세를 보여 줍니다. 못 받으면 지금 상세 그대로입니다.
    const musecat =
        getMusecatMode() === "off"
            ? null
            : await getMusecatArcadePage(arcade.slug).catch(() => null);
    if (musecat)
        return (
            <MusecatArcadeDetailPage
                key={arcade.id}
                data={musecat.arcade}
                viewer={{
                    loggedIn: Boolean(user),
                    connected: musecat.viewer.connected,
                    needsReconnect: musecat.viewer.needsReconnect,
                    username: musecat.viewer.username,
                }}
                favorite={musecat.favorite}
                appKey={clientEnv.NEXT_PUBLIC_KAKAO_MAP_APP_KEY ?? ""}
            />
        );
    return (
        <ArcadeDetailPage
            key={arcade.id}
            arcade={arcade}
            all={all}
            appKey={clientEnv.NEXT_PUBLIC_KAKAO_MAP_APP_KEY ?? ""}
            isAuthenticated={Boolean(user)}
            preferredArcadeId={user?.preferredArcadeId ?? null}
        />
    );
}
