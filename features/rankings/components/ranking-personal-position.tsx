import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import type { GlobalRankingPayload } from "@/features/rankings/schemas/global-ranking-schema";

import PlayerRankingRow from "./player-ranking-row";

export default function RankingPersonalPosition({
    data,
    pageHref,
    onMyPosition,
    busy,
}: {
    data: GlobalRankingPayload;
    pageHref: (page: number) => string;
    onMyPosition: (page: number, id: number) => void;
    busy: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    if (
        !data.totalCount ||
        !data.viewerId ||
        data.query.q ||
        data.rows.some((row) => row.id === data.viewerId)
    )
        return null;
    const mine = data.currentUser;
    if (!mine)
        return (
            <p className="nl-ranking-personal nl-body-secondary nl-muted">
                {t("rankings.myUnavailable")}
            </p>
        );
    const rank = mine.rank.toLocaleString(locale);
    return (
        <ol className="nl-global-ranking-list nl-ranking-pinned">
            <PlayerRankingRow
                row={mine}
                query={data.query}
                current
                rankLink={{
                    href: `${pageHref(mine.page)}#ranking-player-${mine.id}`,
                    label: `${t("rankings.myPosition")} ${rank}`,
                    busy,
                    onSelect: () => onMyPosition(mine.page, mine.id),
                }}
            />
        </ol>
    );
}
