import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// 스크립트는 DB에 바로 붙어 불러올 수 없어 질의의 표 이름만 스키마와 맞춰 봅니다.
describe("악곡 가져오기 외래 키 검사", () => {
    it("스키마의 악곡 표 이름을 찾는다", () => {
        const schema = readFileSync("prisma/schema/music.prisma", "utf8");
        const table = schema.match(
            /model Music \{[\s\S]*?@@map\("(\w+)"\)/
        )![1];
        const script = readFileSync("prisma/import-music-catalog.mjs", "utf8");

        expect(script).toContain(`ccu.table_name = '${table}'`);
    });
});
