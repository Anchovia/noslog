import { describe, expect, it } from "vitest";

import {
    hangulRatio,
    judgeKorean,
    lastAssistantText,
    parseTail,
} from "../.claude/hooks/rules.mjs";
import { english, korean, assistant } from "./helpers/hook-fixtures";

describe("한국어 답 판정", () => {
    it("코드 블록 · 인라인 코드 · 인용 줄 · URL 은 글자 수에서 뺀다", () => {
        const text = [
            "아래 명령으로 확인합니다.",
            "```bash\nnpm run typecheck && npm run lint\n```",
            "`app/styles/tokens.css` 를 고쳤어요.",
            '> "Do not create an empty desktop dashboard"',
            "[결정](https://example.com/very/long/english/path) 참고.",
        ].join("\n");
        expect(hangulRatio(text)).toMatchObject({ latin: 0, ratio: 1 });
    });

    it("영어 답은 막고 한국어로 다시 쓰라는 이유를 준다", () => {
        expect(judgeKorean(english)).toContain("한국어로 다시 써서");
    });

    it("한국어 답 · 코드가 많은 한국어 답은 막지 않는다", () => {
        expect(judgeKorean(korean)).toBeNull();
        expect(
            judgeKorean(
                `${korean}\n\`\`\`ts\nexport const value = computeSomethingLong(input);\n\`\`\``
            )
        ).toBeNull();
    });

    it("짧은 답 · 빈 답 · 이미 한 번 막은 뒤에는 막지 않는다", () => {
        expect(judgeKorean("Done.")).toBeNull();
        expect(judgeKorean("")).toBeNull();
        expect(judgeKorean(null)).toBeNull();
        expect(judgeKorean(english, { stopHookActive: true })).toBeNull();
    });
});

describe("세션 기록 읽기", () => {
    it("잘린 첫 줄과 쓰는 중인 마지막 줄을 버린다", () => {
        const chunk = `ial":1}\n${JSON.stringify({ type: "user" })}\n{"type":"assis`;
        expect(parseTail(chunk, { truncated: true })).toEqual([
            { type: "user" },
        ]);
    });

    it("마지막 assistant 메시지의 글 조각을 모은다", () => {
        const entries = [
            assistant("a", [{ type: "text", text: "이전 답" }]),
            assistant("b", [{ type: "thinking", thinking: "..." }]),
            assistant("b", [{ type: "text", text: "첫 줄" }]),
            assistant("b", [{ type: "text", text: "둘째 줄" }]),
            assistant("c", [{ type: "text", text: "API Error" }], {
                message: { id: "c", model: "<synthetic>", content: [] },
            }),
            { type: "system", subtype: "stop_hook_summary" },
        ];
        expect(lastAssistantText(entries)).toBe("첫 줄\n둘째 줄");
    });

    it("마지막 메시지가 도구 호출뿐이면 글이 없다고 본다", () => {
        const entries = [
            assistant("a", [{ type: "text", text: "이전 답" }]),
            assistant("b", [{ type: "tool_use", name: "Bash", input: {} }]),
        ];
        expect(lastAssistantText(entries)).toBeNull();
    });
});
