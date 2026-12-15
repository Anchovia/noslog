import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
    judgeSessionBrief,
    judgeSessionTier,
} from "../.claude/hooks/rules.mjs";

describe("세션 3층 판정", () => {
    const delegate =
        "실측 · 캡처 찍기 · 판 조립 · 게시는 Sonnet 세션을 띄워 맡긴다.";

    it("model 이 있고 손작업 낱말이 없으면 통과", () => {
        expect(
            judgeSessionTier({
                initiation: "user_asked",
                model: "opus",
                prompt: "숫자를 대조하고 정리한다",
            })
        ).toBeNull();
        expect(
            judgeSessionTier({ model: "sonnet", prompt: "캡처를 찍는다" })
        ).toBeNull();
    });

    it("model 이 없으면 막는다", () => {
        expect(
            judgeSessionTier({ initiation: "user_asked", prompt: "정리" })
        ).toContain("model 을 적으세요");
    });

    it("opus 에 손작업 낱말이 있으면 막는다", () => {
        expect(
            judgeSessionTier({ model: "opus", prompt: "9개를 다시 게시한다" })
        ).toContain("Opus 세션에 손작업이 들어 있습니다");
    });

    it("opus 라도 Sonnet 세션 위임 문장이 있으면 통과", () => {
        expect(
            judgeSessionTier({
                model: "opus",
                prompt: `대조한다. ${delegate}`,
            })
        ).toBeNull();
    });

    it("proposal_id 만 있는 호출은 통과", () => {
        expect(judgeSessionTier({ proposal_id: "p1" })).toBeNull();
    });

    it("proposal_id 가 있으면 prompt · background 가 함께 와도 model 없이 통과", () => {
        expect(
            judgeSessionTier({
                proposal_id: "p1",
                prompt: "9개를 다시 게시한다",
                background: true,
            })
        ).toBeNull();
    });

    it("offer 는 통과", () => {
        expect(
            judgeSessionTier({ initiation: "offer", title: "게시 작업" })
        ).toBeNull();
    });

    it("session-tier 스크립트는 막을 때 exit 2 와 stderr, 통과할 때 exit 0", () => {
        const run = (tool_input: unknown) =>
            spawnSync("node", [".claude/hooks/session-tier.mjs"], {
                input: JSON.stringify({
                    hook_event_name: "PreToolUse",
                    tool_name: "mcp__ccd_session__start_session",
                    tool_input,
                }),
                encoding: "utf8",
            });
        const blocked = run({ initiation: "user_asked", prompt: "정리" });
        expect(blocked.status).toBe(2);
        expect(blocked.stderr).toContain("model 을 적으세요");
        expect(run({ proposal_id: "p1" }).status).toBe(0);
    });

    it("settings.json 은 start_session 에 session-tier 훅을 건다", () => {
        const settings = JSON.parse(
            readFileSync(".claude/settings.json", "utf8")
        );
        const entry = settings.hooks.PreToolUse.find(
            (item: { matcher: string }) =>
                item.matcher === "mcp__ccd_session__start_session"
        );
        expect(entry.hooks[0].command).toMatch(/session-tier\.mjs"$/);
    });
});

const brief = [
    "목적: 대조",
    "출력 형식: 파일 하나",
    "도구와 출처: 기록",
    "범위 경계: 문서만",
    "투입 한도: 세션 하나",
].join("\n");

describe("지시문 다섯 칸", () => {
    it("다섯 칸이 모두 있으면 통과", () => {
        expect(
            judgeSessionBrief({ initiation: "user_asked", prompt: brief })
        ).toBeNull();
    });

    it("칸이 빠지면 빠진 칸 이름을 알리고 막는다", () => {
        const reason = judgeSessionBrief({
            prompt: brief.replace("투입 한도: 세션 하나", ""),
        });
        expect(reason).toContain("투입 한도:");
        expect(reason).not.toContain("「목적:」");
    });

    it("칸 이름이 줄 머리가 아니면 없는 것으로 본다", () => {
        expect(judgeSessionBrief({ prompt: "이 목적: 은 문장 안" })).toContain(
            "목적:"
        );
    });

    it("proposal_id · offer 는 통과", () => {
        expect(judgeSessionBrief({ proposal_id: "p1" })).toBeNull();
        expect(judgeSessionBrief({ initiation: "offer" })).toBeNull();
    });
});
