import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { enMessages } from "@/lib/i18n/message-catalogs/en";
import { jaMessages } from "@/lib/i18n/message-catalogs/ja";
import { koMessages } from "@/lib/i18n/message-catalogs/ko";

const css = readFileSync(resolve("app/styles/community.css"), "utf8");
const rule = (selector: string) =>
    css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

describe("악곡 상세 투표 배치", () => {
    it("체감 패턴 한 줄은 이름 · 비율 · 막대 세 줄이다", () => {
        const axis = rule("\\.nl-pattern-axis");
        expect(axis).toMatch(/"name count"\s+"weak strong"\s+"bar bar"/);
    });

    it("고르는 핀은 막대 칸에 겹쳐 놓이고 양끝이 손잡이 반만큼 밖이다", () => {
        const vote = rule("\\.nl-pattern-axis__vote");
        expect(vote).toContain("grid-area: bar");
        expect(vote).toContain(
            "margin-inline: calc(var(--nl-spacing-12) * -1)"
        );
    });

    it("평가 안 함 문구는 세 언어에 있다", () => {
        expect(koMessages["pattern.vote.none"]).toBe("평가 안 함");
        expect(enMessages["pattern.vote.none"]).toBe("Not rated");
        expect(jaMessages["pattern.vote.none"]).toBe("未評価");
    });

    it("서열 투표 저장 문구는 세 언어에 있다", () => {
        expect(koMessages["community.saveVote"]).toBe("저장");
        expect(enMessages["community.saveVote"]).toBe("Save");
        expect(jaMessages["community.saveVote"]).toBe("保存");
    });
});
