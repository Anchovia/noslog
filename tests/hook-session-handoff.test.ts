import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
    HANDOFF_MIN_TOKENS,
    isMachinePrompt,
    judgeHandoff,
    lastTurnState,
} from "../.claude/hooks/rules.mjs";
import { english, korean, assistant } from "./helpers/hook-fixtures";

describe("세션 넘기기 판정", () => {
    const answeredAt = "2026-10-27T01:00:00.000Z";
    const longSession = [
        { type: "user", timestamp: "2026-10-27T00:59:00.000Z" },
        assistant("a", [{ type: "text", text: "이전 답" }], {
            timestamp: answeredAt,
        }),
    ];

    it("마지막 답 시각과 input · 캐시 읽기 · 캐시 쓰기를 더한 컨텍스트 크기를 읽는다", () => {
        expect(lastTurnState(longSession)).toEqual({
            at: Date.parse(answeredAt),
            tokens: 800_502,
        });
    });

    it("컨텍스트가 기준을 넘으면 쉰 시간과 상관없이 크기와 넘기라는 글을 준다", () => {
        const context = judgeHandoff(longSession, {
            prompt: "다음 작업 해 줘",
        });
        expect(context).toContain("컨텍스트는 801k 토큰");
        expect(context).toContain("새 세션으로 넘기고");
    });

    it("컨텍스트가 기준보다 작으면 넣지 않는다", () => {
        const shortSession = [
            assistant("a", [{ type: "text", text: "이전 답" }], {
                timestamp: answeredAt,
                message: {
                    id: "a",
                    model: "claude-opus-5-6",
                    content: [],
                    usage: { input_tokens: HANDOFF_MIN_TOKENS - 1 },
                },
            }),
        ];
        expect(judgeHandoff(shortSession, { prompt: "이어서" })).toBeNull();
    });

    it("답 뒤에 압축됐으면 압축 뒤 크기로 판정한다", () => {
        const compacted = [
            ...longSession,
            {
                type: "system",
                subtype: "compact_boundary",
                compactMetadata: { preTokens: 800_502, postTokens: 26_650 },
            },
        ];
        expect(lastTurnState(compacted)?.tokens).toBe(26_650);
        expect(
            judgeHandoff(compacted, {
                prompt: "이어서",
            })
        ).toBeNull();
    });

    it("하네스가 넣은 메시지 · 답이 없는 새 세션에는 넣지 않는다", () => {
        expect(isMachinePrompt("<task-notification>\n<task-id>")).toBe(true);
        expect(isMachinePrompt("<side-sessions-event>")).toBe(true);
        expect(isMachinePrompt("다음 작업 해 줘")).toBe(false);
        expect(
            judgeHandoff(longSession, {
                prompt: "<task-notification>",
            })
        ).toBeNull();
        expect(
            judgeHandoff([{ type: "user" }], {
                prompt: "첫 메시지",
            })
        ).toBeNull();
    });
});

describe("훅 스크립트", () => {
    const directory = mkdtempSync(join(tmpdir(), "noslog-hooks-"));
    const run = (script: string, input: unknown) =>
        execFileSync("node", [`.claude/hooks/${script}`], {
            input: JSON.stringify(input),
            encoding: "utf8",
        });

    it("check-korean 은 영어 답을 막는다", () => {
        const transcript = join(directory, "english.jsonl");
        writeFileSync(
            transcript,
            `${JSON.stringify(assistant("a", [{ type: "text", text: english }]))}\n`
        );
        const output = JSON.parse(
            run("check-korean.mjs", {
                hook_event_name: "Stop",
                stop_hook_active: false,
                transcript_path: transcript,
            })
        );
        expect(output.decision).toBe("block");
    });

    it("session-handoff 는 컨텍스트가 큰 세션에 넘기기 글을 넣고, 기록이 없으면 아무것도 쓰지 않는다", () => {
        const transcript = join(directory, "idle.jsonl");
        writeFileSync(
            transcript,
            `${JSON.stringify(
                assistant("a", [{ type: "text", text: korean }], {
                    timestamp: "2026-10-27T01:00:00.000Z",
                })
            )}\n`
        );
        const output = JSON.parse(
            run("session-handoff.mjs", {
                hook_event_name: "UserPromptSubmit",
                prompt: "다음 작업 해 줘",
                transcript_path: transcript,
            })
        );
        expect(output.hookSpecificOutput.additionalContext).toContain(
            "새 세션으로 넘기고"
        );
        expect(
            run("session-handoff.mjs", {
                hook_event_name: "UserPromptSubmit",
                prompt: "첫 메시지",
                transcript_path: join(directory, "missing.jsonl"),
            })
        ).toBe("");
    });

    it("settings.json 은 UserPromptSubmit 에 session-handoff 훅을 건다", () => {
        const settings = JSON.parse(
            readFileSync(".claude/settings.json", "utf8")
        );
        const commands = settings.hooks.UserPromptSubmit.flatMap(
            (entry: { hooks: { command: string }[] }) =>
                entry.hooks.map((hook) => hook.command)
        );
        expect(commands).toContainEqual(
            expect.stringMatching(/session-handoff\.mjs"$/)
        );
    });

    it("settings.json 은 매 메시지 규칙 파일 원문 훅(turn-context)을 걸지 않는다", () => {
        const settings = JSON.parse(
            readFileSync(".claude/settings.json", "utf8")
        );
        const commands: string[] = settings.hooks.UserPromptSubmit.flatMap(
            (entry: { hooks: { command: string }[] }) =>
                entry.hooks.map((hook) => hook.command)
        );
        expect(
            commands.some((command) => command.includes("turn-context.mjs"))
        ).toBe(false);
    });
});
