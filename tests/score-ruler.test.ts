import { describe, expect, it } from "vitest";

import { groupPins } from "@/features/music/components/score-pins";
import { scoreDomainMin } from "@/features/music/components/score-scatter";
import type { ChartScorePlayer } from "@/features/music/schemas/chart-ranking-schema";

const player = (score: number, user_id: number): ChartScorePlayer => ({
    position: user_id,
    row_number: user_id,
    user_id,
    rank: "S",
    score,
    fc_type: 0,
    user: { id: user_id, username: `P${user_id}`, avatar: null, country: "KR" },
});

describe("score ruler", () => {
    const scores = [
        1_000_000, 998_420, 995_310, 992_870, 988_200, 983_640, 976_654,
        972_150, 961_480, 947_320, 912_050,
    ];

    it("starts the axis at 925k, narrower on phones, lower for low scores", () => {
        expect(scoreDomainMin([990_000], 340)).toBe(925_000);
        expect(scoreDomainMin([990_000], 256)).toBe(935_000);
        expect(scoreDomainMin([], 256)).toBe(935_000);
        const low = [
            ...Array.from({ length: 19 }, () => 990_000),
            812_345,
            812_345,
        ];
        expect(scoreDomainMin(low, 340)).toBe(810_000);
    });
    it("groups photo pins so that neighbours are one pin apart", () => {
        // 폭 310, 910k~100만 자에 실제 한 채보(11명)를 얹은 자리입니다.
        const players = scores.map((score, index) => player(score, index + 1));
        const x = (score: number) => ((score - 910_000) / 90_000) * 310;
        const groups = groupPins(players, null, x);
        const gaps = groups
            .map((group) => group.x)
            .sort((a, b) => a - b)
            .map((at, index, all) => (index ? at - all[index - 1] : Infinity));
        // 사진끼리 붙지 않게 합니다. 남은 핀 사이는 늘 한 핀 폭 넘게 떨어집니다.
        expect(Math.min(...gaps.slice(1))).toBeGreaterThanOrEqual(52);
        // 묶인 사람도 `+N` 안에 그대로 남습니다.
        expect(
            groups.reduce((sum, group) => sum + group.players.length, 0)
        ).toBe(scores.length);
    });
    it("never lets my photo overlap another, and keeps me as the pin", () => {
        const players = [player(995_000, 1), player(994_900, 2)];
        const x = (score: number) => ((score - 910_000) / 90_000) * 310;
        const [group, ...rest] = groupPins(players, 2, x);
        // 사진이 겹치느니 하나로 묶습니다. 대표는 나이고 옆 사람은 `+1` 안에 들어갑니다.
        expect(rest).toHaveLength(0);
        expect(group.me).toBe(true);
        expect(group.players[0].user_id).toBe(2);
        expect(group.players).toHaveLength(2);
    });
    it("keeps every pin one pin apart, mine included", () => {
        const players = scores.map((score, index) => player(score, index + 1));
        const x = (score: number) => ((score - 910_000) / 90_000) * 310;
        for (const meId of players.map((entry) => entry.user_id)) {
            const at = groupPins(players, meId, x)
                .map((group) => group.x)
                .sort((a, b) => a - b);
            const gaps = at.slice(1).map((value, index) => value - at[index]);
            expect(Math.min(...gaps)).toBeGreaterThanOrEqual(52);
        }
    });
});

describe("groupPins", () => {
    // 1점은 1px로 계산합니다.
    const x = (score: number) => score - 900_000;

    it("groups close players under the highest score", () => {
        const groups = groupPins(
            [player(990_010, 3), player(990_030, 1), player(990_020, 2)],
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
            [player(990_030, 1), player(990_020, 2), player(990_100, 3)],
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
