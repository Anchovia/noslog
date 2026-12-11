import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// 업적 보기 전환은 공용 세그먼트 알약 그대로입니다(docs/design/components/segmented-control.md). 안쪽과 모서리를 이 자리에서 바꾸지 않고 칸 사이만 4입니다.
const css = readFileSync(
    join(process.cwd(), "app/styles/achievements.css"),
    "utf8"
);
const block = css.match(/\.nl-achievements-view \{([^}]*)\}/)?.[1] ?? "";

describe("업적 보기 전환 알약", () => {
    it("칸 사이만 4 로 바꾼다", () => {
        expect(block).toContain("--nl-segments-gap: var(--nl-spacing-4)");
        expect(block).not.toContain("--nl-segments-padding");
        expect(block).not.toContain("border-radius");
    });
    it("칸 모서리를 따로 정하지 않는다", () => {
        expect(css).not.toMatch(/\.nl-achievements-view\s+\.nl-segments__item/);
    });
});
