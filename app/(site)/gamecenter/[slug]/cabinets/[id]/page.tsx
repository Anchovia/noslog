import { notFound } from "next/navigation";

import ArcadeCabinetPage from "@/features/arcades/components/arcade-cabinet-page";
import {
    getCabinetCheckHistory,
    getUserCheckedCabinetIds,
} from "@/features/arcades/server/cabinet-check-service";
import {
    getPublicArcade,
    getPublicArcades,
} from "@/features/arcades/server/public-arcade-service";
import { clientEnv } from "@/lib/env/client";
import { getLocalizedHref } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";
import { getUser } from "@/lib/user";

type Props = { params: Promise<{ slug: string; id: string }> };

async function loadCabinet(slug: string, id: string) {
    const arcade = await getPublicArcade(slug);
    const cabinet = arcade?.cabinets.find((item) => String(item.id) === id);
    return arcade && cabinet ? { arcade, cabinet } : null;
}

export async function generateMetadata({ params }: Props) {
    const { slug, id } = await params;
    const { locale, t } = await getServerI18n();
    const found = await loadCabinet(slug, id);
    if (!found)
        return createPageMetadata({
            title: t("arcades.title"),
            path: getLocalizedHref("/gamecenter", locale),
            noIndex: true,
        });
    const cabinet =
        found.cabinet.label ??
        t("arcades.cabinetNumber", { count: found.cabinet.position + 1 });
    return createPageMetadata({
        title: cabinet,
        description: t("arcades.cabinetMetaDescription", {
            arcade: found.arcade.name,
            cabinet,
        }),
        path: getLocalizedHref(`/gamecenter/${slug}/cabinets/${id}`, locale),
    });
}

export default async function ArcadeCabinetRoute({ params }: Props) {
    const { slug, id } = await params;
    const [found, user] = await Promise.all([loadCabinet(slug, id), getUser()]);
    if (!found) notFound();
    const { arcade, cabinet } = found;
    const [history, checkedIds, all] = await Promise.all([
        getCabinetCheckHistory(cabinet.id),
        user
            ? getUserCheckedCabinetIds(user.id, [cabinet.id])
            : Promise.resolve<number[]>([]),
        getPublicArcades(),
    ]);
    return (
        <ArcadeCabinetPage
            arcade={arcade}
            all={all}
            appKey={clientEnv.NEXT_PUBLIC_KAKAO_MAP_APP_KEY ?? ""}
            cabinet={cabinet}
            history={history}
            isAuthenticated={Boolean(user)}
            checkedByMe={checkedIds.includes(cabinet.id)}
        />
    );
}
