import { describe, expect, it } from "vitest";

import { groupPins } from "@/features/music/components/score-pins";
import type { ChartScorePlayer } from "@/features/music/schemas/chart-ranking-schema";

const player = (id: number, score: number): ChartScorePlayer => ({
    position: id,
    row_number: id,
    rank: "S",
    score,
    fc_type: 0,
    user_id: id,
    user: { id, username: `p${id}`, avatar: null, country: "ko-KR" },
});

describe("groupPins", () => {
    // 1점은 1px로 계산합니다.
    const x = (score: number) => score - 900_000;

    it("groups close players under the highest score", () => {
        const groups = groupPins(
            [player(3, 990_010), player(1, 990_030), player(2, 990_020)],
            null,
            x
        );
        expect(groups).toHaveLength(1);
        expect(groups[0].players.map((entry) => entry.user_id)).toEqual([
            1, 2, 3,
        ]);
    });

    it("keeps far players apart and never overlaps my photo with a neighbour", () => {
        // 3은 멀어 따로 두고 1은 내 사진과 겹칠 만큼 가까워 내 핀에 접힙니다.
        const groups = groupPins(
            [player(1, 990_030), player(2, 990_020), player(3, 990_100)],
            2,
            x
        );
        expect(groups.map((group) => group.players.length)).toEqual([1, 2]);
        const mine = groups.find((group) => group.me);
        expect(mine?.key).toBe("2");
        // 대표는 나이고 내 자리와 내 사진이 그대로 보입니다.
        expect(mine?.players[0].user_id).toBe(2);
        expect(mine?.x).toBe(x(990_020));
    });
});
