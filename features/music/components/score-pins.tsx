"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import { useLocale } from "@/components/i18n/locale-provider";
import Avatar from "@/components/ui/avatar";
import type { ChartScorePlayer } from "@/features/music/schemas/chart-ranking-schema";

/** 이 거리(px)보다 가까운 핀은 대표 한 명과 `+N`으로 묶습니다. 핀 폭 28에 사진 사이 간격을 더한 값입니다. */
const CLUSTER_DISTANCE = 52;

interface PinGroup {
    key: string;
    x: number;
    y: number;
    me: boolean;
    players: ChartScorePlayer[];
}

/**
 * 점수가 높은 순으로 훑으며 가까운 핀을 묶습니다. 사진끼리 겹치지 않게 나도 같은 거리 규칙을 따릅니다.
 * 내가 이웃과 묶이면 그 핀의 대표가 나가 되고 나머지는 `+N`으로 접힙니다(내 자리는 늘 보입니다).
 */
export function groupPins(
    players: ChartScorePlayer[],
    meId: number | null,
    x: (score: number) => number
) {
    const groups: Omit<PinGroup, "y">[] = [];
    for (const player of [...players].sort((a, b) => b.score - a.score)) {
        const me = player.user_id === meId;
        const at = x(player.score);
        const group = groups.find(
            (candidate) => Math.abs(candidate.x - at) < CLUSTER_DISTANCE
        );
        if (!group) {
            groups.push({
                key: String(player.user_id),
                x: at,
                me,
                players: [player],
            });
            continue;
        }
        if (me) {
            // 내가 낀 핀은 내 사진을 내 자리에 두고, 같이 묶인 사람은 `+N` 안에 남깁니다.
            group.key = String(player.user_id);
            group.x = at;
            group.me = true;
            group.players.unshift(player);
        } else group.players.push(player);
    }
    return groups;
}

/**
 * 점수 자 위 사진 핀입니다. 핀 끝이 자 위 점수 자리를 가리키고, 핀 줄은 한 줄 고정입니다(높이에 뜻이 없습니다).
 * 가까운 사람은 가장 높은 점수의 대표와 `+N`으로 묶고, 내가 끼면 대표가 나(크게, 노랑)입니다. 누르면 창을 열지 않고 바로 그 사람 순위 줄로 갑니다
 * (사람이 많아지면 창이 오히려 불편하기 때문입니다).
 */
export default function ScorePins({
    players,
    meId,
    x,
    y,
    width,
    inset,
    onShowPlayer,
}: {
    players: ChartScorePlayer[];
    meId: number | null;
    x: (score: number) => number;
    /** 핀 줄은 점수 자 한 줄에 고정하며 높이에는 뜻이 없습니다. */
    y: number;
    /** 점수 자 폭 */
    width: number;
    /** 끝 핀을 자 안쪽으로 당기는 거리이며 사진이 자 밖으로 넘치지 않게 합니다. 점은 제자리에 둡니다. */
    inset: number;
    onShowPlayer: (player: ChartScorePlayer) => void;
}) {
    const t = useTranslations();
    const locale = useLocale();
    // 묶음은 점수 자리로 정하고, 그린 자리만 양 끝에서 안쪽으로 당깁니다.
    const groups = groupPins(players, meId, x).map((group) => ({
        ...group,
        x: Math.min(Math.max(group.x, inset), Math.max(inset, width - inset)),
        y,
    }));
    return (
        <div className="nl-score-pins">
            {/* 나를 맨 앞에 둡니다. DOM 순서가 겹칠 때 위가 되기 때문입니다. */}
            {[...groups]
                .sort((a, b) => Number(a.me) - Number(b.me))
                .map((group) => {
                    const [lead] = group.players;
                    const name =
                        lead.user.username ?? t("ranking.unknownPlayer");
                    const single = group.players.length === 1;
                    return (
                        <button
                            key={group.key}
                            type="button"
                            className="nl-score-pin"
                            data-me={group.me || undefined}
                            style={{ left: group.x, top: group.y }}
                            aria-label={
                                single
                                    ? t("ranking.pin.player", {
                                          name,
                                          rank: lead.position.toLocaleString(
                                              locale
                                          ),
                                      })
                                    : t("ranking.pin.group", {
                                          name,
                                          count: group.players.length - 1,
                                      })
                            }
                            onClick={() => onShowPlayer(lead)}
                        >
                            <span className="nl-score-pin__shape" aria-hidden />
                            <Avatar
                                src={lead.user.avatar}
                                fallbackName={lead.user.username}
                                className="nl-score-pin__photo"
                            />
                            {single ? null : (
                                <span
                                    className="nl-filter-count nl-metadata nl-score-pin__count"
                                    aria-hidden
                                >
                                    +{group.players.length - 1}
                                </span>
                            )}
                        </button>
                    );
                })}
        </div>
    );
}
