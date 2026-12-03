import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(path), "utf8");
const size = read("app/styles/tokens/size.css");
const trigger = read("app/styles/components/filter-trigger.css");

describe("검색줄 옆 아이콘 필터 트리거 크기", () => {
    it("검색칸 높이는 40 이고 트리거 높이 · 폭이 같은 토큰을 쓴다", () => {
        expect(size).toMatch(/--nl-control-height-medium:\s*40px;/);
        expect(size).toMatch(
            /--nl-search-height:\s*var\(--nl-control-height-medium\);/
        );
        const rule = trigger.match(
            /\.nl-filter-icon-trigger\s*\{([^}]*)\}/
        )?.[1];
        expect(rule).toContain("--nl-button-height: var(--nl-search-height);");
        expect(rule).toContain(
            "--nl-icon-button-size: var(--nl-search-height);"
        );
    });

    it("서열표 검색칸 옆 아이콘 단추도 같은 토큰을 쓴다", () => {
        const tiers = read("app/styles/tiers.css");
        const rules = [...tiers.matchAll(/\.nl-tier-actions\s*\{([^}]*)\}/g)];
        const css = rules.map((rule) => rule[1]).join("\n");
        expect(css).toContain("--nl-button-height: var(--nl-search-height);");
        expect(css).toContain(
            "--nl-icon-button-size: var(--nl-search-height);"
        );
    });
});
