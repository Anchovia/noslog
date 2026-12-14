import { execFileSync, spawnSync } from "node:child_process";
import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
    HANDOFF_MIN_TOKENS,
    hangulRatio,
    isMachinePrompt,
    descendantSessionIds,
    judgeReviewGate,
    currentArtifactVersion,
    judgeSendMessage,
    judgeSessionBrief,
    parseReviewRecords,
    readNotes,
    sessionDepth,
    findSelf,
    loadSessionMetas,
    judgeHandoff,
    judgeKorean,
    judgeMasterTool,
    judgeSessionTier,
    lastAssistantText,
    lastTurnState,
    parseTail,
} from "../.claude/hooks/rules.mjs";

const english =
    "Checks pass. Now I'll look at the screen with mocked responses in two states and update the guide.";
const korean =
    "검사를 모두 통과했어요. 이제 두 상태의 화면을 확인하고 가이드를 고치겠습니다. 바꾼 파일은 세 개입니다.";

function assistant(
    id: string,
    content: unknown[],
    extra: Record<string, unknown> = {}
) {
    return {
        type: "assistant",
        isSidechain: false,
        message: {
            id,
            model: "claude-opus-5-5",
            content,
            usage: {
                input_tokens: 2,
                cache_read_input_tokens: 800_000,
                cache_creation_input_tokens: 500,
            },
        },
        ...extra,
    };
}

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
                    model: "claude-opus-5-5",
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

const metas = [
    { sessionId: "local_top", cliSessionId: "c-top", title: "master" },
    {
        sessionId: "local_mid",
        cliSessionId: "c-mid",
        title: "취합",
        spawnedFrom: { sessionId: "local_top", name: "gather" },
    },
    {
        sessionId: "local_low",
        cliSessionId: "c-low",
        title: "조사",
        spawnedFrom: { sessionId: "local_mid", name: "worker" },
    },
];

describe("SendMessage 대상", () => {
    const mid = metas[1];
    const low = metas[2];

    it("바로 위 세션 id · 이름 · parent 는 통과", () => {
        for (const to of ["local_top", "master", "parent", "main"])
            expect(judgeSendMessage({ to, self: mid, metas })).toBeNull();
    });

    it("위 세션을 건너뛰면 막고 바로 위 세션 id 를 알린다", () => {
        expect(
            judgeSendMessage({ to: "local_top", self: low, metas })
        ).toContain("local_mid");
    });

    it("세션 메타에 있는 옆 세션은 막는다", () => {
        const sibling = {
            sessionId: "local_sib",
            title: "형제",
            spawnedFrom: { sessionId: "local_mid" },
        };
        expect(
            judgeSendMessage({
                to: "local_sib",
                self: low,
                metas: [...metas, sibling],
            })
        ).toContain("바로 위 세션");
    });

    it("세션 메타에 없는 이름 · agentId(자기 서브에이전트)는 통과", () => {
        expect(
            judgeSendMessage({ to: "researcher", self: low, metas })
        ).toBeNull();
        expect(
            judgeSendMessage({ to: "a1b2c3-d4e5", self: low, metas })
        ).toBeNull();
    });

    it("이 세션이 띄운 아래 세션에게 보내는 것은 통과", () => {
        expect(
            judgeSendMessage({ to: "local_low", self: mid, metas })
        ).toBeNull();
        expect(judgeSendMessage({ to: "worker", self: mid, metas })).toBeNull();
    });

    it("위 세션이 없는 최상위 · 서브에이전트 · 알 수 없는 세션은 통과", () => {
        expect(
            judgeSendMessage({ to: "anyone", self: metas[0], metas })
        ).toBeNull();
        expect(
            judgeSendMessage({ to: "x", self: low, metas, isSubagent: true })
        ).toBeNull();
        expect(judgeSendMessage({ to: "x", self: null, metas })).toBeNull();
    });

    it("최상위로 떼어 낸 세션(lineageDetached)은 위 세션이 없는 것으로 보고 기존 하위 세션에도 보낼 수 있다", () => {
        const detached = { ...mid, lineageDetached: true };
        expect(
            judgeSendMessage({ to: "local_top", self: detached, metas })
        ).toBeNull();
        expect(
            judgeSendMessage({ to: "local_other", self: detached, metas })
        ).toBeNull();
    });

    it("메타 파일에서 cliSessionId 로 자기 세션을 찾는다", () => {
        const dir = mkdtempSync(join(tmpdir(), "sessions-"));
        mkdirSync(join(dir, "a", "b"), { recursive: true });
        writeFileSync(
            join(dir, "a", "b", "local_mid.json"),
            JSON.stringify(mid)
        );
        writeFileSync(join(dir, "a", "b", "local_broken.json"), "{");
        const loaded = loadSessionMetas(dir);
        expect(findSelf(loaded, "c-mid")?.sessionId).toBe("local_mid");
        expect(findSelf(loaded, "nope")).toBeNull();
    });

    it("send-message 스크립트는 막을 때 exit 2, 메타를 못 찾으면 exit 0", () => {
        const dir = mkdtempSync(join(tmpdir(), "sessions-"));
        mkdirSync(join(dir, "a", "b"), { recursive: true });
        for (const m of metas)
            writeFileSync(
                join(dir, "a", "b", `${m.sessionId}.json`),
                JSON.stringify(m)
            );
        const run = (session_id: string, to: string) =>
            spawnSync("node", [".claude/hooks/send-message.mjs"], {
                input: JSON.stringify({
                    hook_event_name: "PreToolUse",
                    tool_name: "SendMessage",
                    session_id,
                    tool_input: { to, message: "m" },
                }),
                encoding: "utf8",
                env: { ...process.env, CLAUDE_SESSIONS_DIR: dir },
            });
        const blocked = run("c-low", "local_top");
        expect(blocked.status).toBe(2);
        expect(blocked.stderr).toContain("local_mid");
        expect(run("c-low", "local_mid").status).toBe(0);
        expect(run("unknown", "local_top").status).toBe(0);
    });
});

const slug = "H5Lu1JRhUy3uAmpctf6RFJ";
function publishEntries(name: string, version: string, text: string) {
    return [
        {
            type: "assistant",
            message: {
                id: "m1",
                content: [
                    {
                        type: "tool_use",
                        id: "t1",
                        name,
                        input: { slug },
                    },
                ],
            },
        },
        {
            type: "user",
            message: {
                content: [
                    {
                        type: "tool_result",
                        tool_use_id: "t1",
                        content: `${text} https://claude.ai/artifact/${slug} (Version 2, version id ${version})`,
                    },
                ],
            },
        },
    ];
}
const report = `판을 올렸습니다. https://claude.ai/artifact/${slug}`;
const record = (version: string, reviewer: string, writer: string) =>
    parseReviewRecords(
        `- review: ${slug} version=${version} 검수=${reviewer} 쓴=${writer}`
    );

describe("검수 기록 Stop 게이트", () => {
    const read = publishEntries(
        "mcp__claude-artifacts__get_artifact",
        "1792852303-06a7",
        "Live"
    );

    it("review 줄을 읽는다", () => {
        expect(record("1792852303-06a7", "local_a", "local_b")).toEqual([
            {
                target: slug,
                version: "1792852303-06a7",
                reviewer: "local_a",
                writer: "local_b",
            },
        ]);
    });

    it("지금 버전의 검수 기록이 있고 검수 ≠ 쓴 세션이면 통과", () => {
        expect(
            judgeReviewGate({
                text: report,
                entries: read,
                records: record("1792852303-06a7", "local_a", "local_b"),
                depth: 0,
            })
        ).toBeNull();
    });

    it("검수 기록이 없으면 막는다", () => {
        expect(
            judgeReviewGate({
                text: report,
                entries: read,
                records: [],
                depth: 0,
            })
        ).toContain("검수 기록이 없습니다");
    });

    it("새 버전이 나오면 옛 버전 기록은 무효", () => {
        expect(
            judgeReviewGate({
                text: report,
                entries: read,
                records: record("1792850278-719f", "local_a", "local_b"),
                depth: 0,
            })
        ).toContain("1792852303-06a7");
    });

    it("version 은 그 아티팩트 결과의 version 표지 뒤 id 만 읽고 파일 이름의 숫자-해시는 무시한다", () => {
        const entries = publishEntries(
            "mcp__claude-artifacts__get_artifact",
            "1792852303-06a7",
            "Live REVIEW-GHTp-1795606662-f20c.md"
        );
        expect(currentArtifactVersion(entries, slug).version).toBe(
            "1792852303-06a7"
        );
        const json = publishEntries(
            "mcp__claude-artifacts__get_artifact",
            "x",
            ""
        );
        json[1].message.content = [
            {
                type: "tool_result",
                tool_use_id: "t1",
                content: JSON.stringify({
                    slug,
                    version: "1792852303-06a7",
                    file: "REVIEW-GHTp-1795606662-f20c.md",
                }),
            },
        ];
        expect(currentArtifactVersion(json, slug).version).toBe(
            "1792852303-06a7"
        );
    });

    describe("줄 끝 판정", () => {
        const v = "1792852303-06a7";
        const line = (
            verdict: string,
            reviewer = "local_a",
            writer = "local_b"
        ) =>
            `review: ${slug} version=${v} 검수=${reviewer} 쓴=${writer}${verdict}`;
        const judge = (...lines: string[]) =>
            judgeReviewGate({
                text: report,
                entries: read,
                records: parseReviewRecords(lines.join("\n")),
                depth: 0,
            });

        it("통과나 불통과로 시작하는 줄 끝 말을 판정으로 읽고 다른 말은 판정이 아니다", () => {
            const verdicts = parseReviewRecords(
                [
                    line(" 통과"),
                    line(" 불통과(1회째, 걸림 둘)"),
                    line(" 멈춤(master 지시)"),
                    line(""),
                ].join("\n")
            ).map((r) => r.verdict);
            expect(verdicts).toEqual(["통과", "불통과", undefined, undefined]);
        });

        it("판정= 이나 결과= 바로 뒤의 통과 · 불통과도 판정으로 읽고 걸림은 판정이 아니다", () => {
            const verdicts = parseReviewRecords(
                [
                    line(" 판정=통과"),
                    line(" 판정=불통과(걸림 5)"),
                    line(" 결과=통과 기록=a.md"),
                    line(" 결과=불통과(걸림 8) 기록=b.md"),
                    line(" 판정=걸림1(a.md:3)"),
                ].join("\n")
            ).map((r) => r.verdict);
            expect(verdicts).toEqual([
                "통과",
                "불통과",
                "통과",
                "불통과",
                undefined,
            ]);
        });

        it("접두 꼴 통과는 통과", () => {
            expect(judge(line(" 판정=통과(걸림 0)"))).toBeNull();
        });

        it("접두 꼴 불통과는 막는다", () => {
            expect(judge(line(" 결과=불통과(걸림 8) 기록=a.md"))).toContain(
                "마지막 검수 판정이 불통과입니다"
            );
        });

        it("접두 꼴 불통과 뒤에 같은 version 의 접두 꼴 통과가 이어지면 통과", () => {
            expect(
                judge(line(" 판정=불통과(걸림 5)"), line(" 판정=통과"))
            ).toBeNull();
        });

        it("마지막 판정이 통과면 통과", () => {
            expect(judge(line(" 통과(1회째)"))).toBeNull();
        });

        it("마지막 판정이 불통과면 막는다", () => {
            expect(judge(line(" 불통과(걸림 2)"))).toContain(
                "마지막 검수 판정이 불통과입니다"
            );
        });

        it("불통과 뒤에 같은 version 의 통과가 이어지면 통과", () => {
            expect(
                judge(line(" 불통과(1회째)"), line(" 통과(2회째)"))
            ).toBeNull();
        });

        it("통과 뒤에 불통과가 이어지면 막는다", () => {
            expect(
                judge(line(" 통과(1회째)"), line(" 불통과(2회째)"))
            ).toContain("불통과입니다");
        });

        it("판정 말이 없는 줄이 뒤따라도 불통과는 풀리지 않는다", () => {
            expect(judge(line(" 불통과"), line(""))).toContain("불통과입니다");
        });

        it("판정 말이 없는 줄만 있으면 지금처럼 통과", () => {
            expect(judge(line(""))).toBeNull();
        });

        it("쓴 세션이 직접 남긴 통과 줄은 독립 검수의 불통과를 덮지 못한다", () => {
            expect(
                judge(
                    line(" 불통과", "local_a", "local_b"),
                    line(" 통과", "local_b", "local_b")
                )
            ).toContain("불통과입니다");
        });

        it("다른 version 의 불통과는 보지 않는다", () => {
            const other = `review: ${slug} version=1792850278-719f 검수=local_a 쓴=local_b 불통과`;
            expect(judge(other, line(" 통과"))).toBeNull();
        });

        it("불통과여도 막힌 뒤 다시 멈추는 재시도는 통과", () => {
            expect(
                judgeReviewGate({
                    text: report,
                    entries: read,
                    records: parseReviewRecords(line(" 불통과")),
                    depth: 0,
                    stopHookActive: true,
                })
            ).toBeNull();
        });
    });

    it("검수 세션이 쓴 세션과 같으면 막는다", () => {
        expect(
            judgeReviewGate({
                text: report,
                entries: read,
                records: record("1792852303-06a7", "local_b", "local_b"),
                depth: 0,
            })
        ).toContain("쓴 세션은 자기 결과를 통과시키지 못합니다");
    });

    it("지금 version id 를 기록에서 못 찾으면 확인하라고 막는다", () => {
        expect(
            judgeReviewGate({
                text: report,
                entries: [],
                records: [],
                depth: 0,
            })
        ).toContain("get_artifact");
    });

    it("이 세션이 직접 게시한 버전 · 조사 층(깊이 2) · 세션 메타를 못 읽은 세션 · 아티팩트 없는 보고 · 재시도는 통과(교착 방지)", () => {
        const own = publishEntries(
            "mcp__claude-artifacts__publish_version",
            "1792852303-06a7",
            "Published"
        );
        const base = { text: report, records: [] };
        expect(judgeReviewGate({ ...base, entries: own, depth: 0 })).toBeNull();
        expect(
            judgeReviewGate({
                ...base,
                entries: read,
                depth: 2,
            })
        ).toBeNull();
        expect(
            judgeReviewGate({ ...base, entries: read, depth: null })
        ).toBeNull();
        expect(judgeReviewGate({ ...base, entries: read, depth: 1 })).toContain(
            "검수 기록이 없습니다"
        );
        expect(
            judgeReviewGate({
                text: "끝났습니다",
                entries: read,
                records: [],
                depth: 0,
            })
        ).toBeNull();
        expect(
            judgeReviewGate({
                ...base,
                entries: read,
                depth: 0,
                stopHookActive: true,
            })
        ).toBeNull();
    });
});

describe("세션 층 깊이", () => {
    const tree = [
        { sessionId: "local_top" },
        { sessionId: "local_mid", spawnedFrom: { sessionId: "local_top" } },
        { sessionId: "local_low", spawnedFrom: { sessionId: "local_mid" } },
    ];
    it("최상위 0, 조사 취합 1, 조사 2 로 센다", () => {
        expect(sessionDepth(tree, tree[0])).toBe(0);
        expect(sessionDepth(tree, tree[1])).toBe(1);
        expect(sessionDepth(tree, tree[2])).toBe(2);
    });
    it("최상위로 떼어 낸 세션은 위 세션이 있어도 0 에서 센다", () => {
        const detached = [
            { sessionId: "local_old" },
            {
                sessionId: "local_top",
                spawnedFrom: { sessionId: "local_old" },
                lineageDetached: true,
            },
            { sessionId: "local_mid", spawnedFrom: { sessionId: "local_top" } },
        ];
        expect(sessionDepth(detached, detached[1])).toBe(0);
        expect(sessionDepth(detached, detached[2])).toBe(1);
    });
    it("순환이나 빠진 위 세션이 있어도 끝난다", () => {
        const loop = [
            { sessionId: "a", spawnedFrom: { sessionId: "b" } },
            { sessionId: "b", spawnedFrom: { sessionId: "a" } },
        ];
        expect(sessionDepth(loop, loop[0])).toBe(2);
        expect(
            sessionDepth([], {
                sessionId: "x",
                spawnedFrom: { sessionId: "y" },
            })
        ).toBe(1);
    });
});

describe("검수 기록 폴더 고르기", () => {
    const metas = [
        { sessionId: "local_a" },
        { sessionId: "local_b", spawnedFrom: { sessionId: "local_a" } },
        { sessionId: "local_c", spawnedFrom: { sessionId: "local_b" } },
        { sessionId: "local_d", spawnedFrom: { sessionId: "local_x" } },
    ];
    it("자손 세션 id 를 사슬로 모은다", () => {
        expect(descendantSessionIds(metas, "local_a").sort()).toEqual([
            "local_b",
            "local_c",
        ]);
        expect(descendantSessionIds(metas, "local_c")).toEqual([]);
    });
    it("손자 폴더의 검수 기록은 통과하고 없는 version 은 막는다", () => {
        const dir = mkdtempSync(join(tmpdir(), "notes-"));
        mkdirSync(join(dir, "local_c"));
        writeFileSync(
            join(dir, "local_c", "REVIEW.md"),
            "review: SLUG version=v1 검수=local_r 쓴=local_w\n"
        );
        const records = parseReviewRecords(
            readNotes(
                descendantSessionIds(metas, "local_a").map((id) =>
                    join(dir, id)
                )
            )
        );
        expect(
            records.some((r) => r.target === "SLUG" && r.version === "v1")
        ).toBe(true);
        expect(records.some((r) => r.version === "v2")).toBe(false);
    });
});

describe("settings.json 훅 등록", () => {
    it("SendMessage 와 Stop 에 새 훅을 건다", () => {
        const settings = JSON.parse(
            readFileSync(".claude/settings.json", "utf8")
        );
        const send = settings.hooks.PreToolUse.find(
            (item: { matcher: string }) => /SendMessage/.test(item.matcher)
        );
        expect(send.hooks[0].command).toMatch(/send-message\.mjs"$/);
        const stop = JSON.stringify(settings.hooks.Stop);
        expect(stop).toContain("review-gate.mjs");
        expect(stop).toContain("check-korean.mjs");
    });
});

describe("master 도구 허용 목록 판정", () => {
    const project = realpathSync(
        mkdtempSync(join(tmpdir(), "master-project-"))
    );
    const home = realpathSync(mkdtempSync(join(tmpdir(), "master-home-")));
    const outside = realpathSync(
        mkdtempSync(join(tmpdir(), "master-outside-"))
    );
    mkdirSync(join(project, ".claude/templates"), { recursive: true });
    mkdirSync(join(project, "app"), { recursive: true });
    writeFileSync(join(project, ".claude/templates/session-brief.md"), "양식");
    writeFileSync(join(project, ".claude/templates/other.md"), "다른 양식");
    writeFileSync(join(project, "app/page.tsx"), "export {};");
    for (const dir of [
        "noslog-research",
        "Library/Application Support/Claude/side-session-notes",
        ".claude/projects",
        "noslog-research-evil",
    ])
        mkdirSync(join(home, dir), { recursive: true });
    writeFileSync(join(home, "noslog-research/report.md"), "보고");
    writeFileSync(join(home, "noslog-research-evil/report.md"), "보고");
    writeFileSync(join(outside, "secret.ts"), "export {};");
    writeFileSync(join(outside, "shot.png"), "png");
    symlinkSync(
        join(outside, "secret.ts"),
        join(home, "noslog-research/link.md")
    );
    symlinkSync(join(outside, "secret.ts"), join(outside, "fake.png"));
    symlinkSync(outside, join(home, "noslog-research/dir"));

    const judge = (toolName: string, toolInput: unknown = {}) =>
        judgeMasterTool({
            toolName,
            toolInput,
            cwd: project,
            projectDir: project,
            home,
        });
    const read = (file_path: string) => judge("Read", { file_path }).decision;

    it("지시 · 세션 관리 · 캡처 열기 도구는 허용한다", () => {
        for (const name of [
            "Skill",
            "ToolSearch",
            "SendMessage",
            "mcp__ccd_session__start_session",
            "mcp__ccd_session_mgmt__detach_session",
            "mcp__ccd_turn__wrap_up",
            "mcp__claude-in-chrome__navigate",
            "mcp__claude-artifacts__get_artifact",
            "mcp__claude-artifacts__read_artifact",
            "mcp__claude-artifacts__list_files",
            "mcp__claude-artifacts__read_file",
        ])
            expect(judge(name).decision, name).toBe("allow");
    });

    it("손작업 도구와 허용 목록에 없는 MCP 도구와 모르는 도구는 막고 하위 세션에 맡기라고 안내한다", () => {
        for (const name of [
            "Bash",
            "Write",
            "Edit",
            "MultiEdit",
            "NotebookEdit",
            "Agent",
            "Grep",
            "Glob",
            "WebFetch",
            "WebSearch",
            "mcp__claude-artifacts__publish_version",
            "mcp__claude-artifacts__delete_artifact",
            "mcp__ccd_session_x__start_session",
            "mcp__ccd_turn_x",
            "mcp__unknown__tool",
            "NewTool",
            "",
        ]) {
            const verdict = judge(name);
            expect(verdict.decision, name).toBe("deny");
            expect(verdict.reason).toContain("하위 세션");
        }
        expect(judge("Bash").reason).toContain("Bash");
        expect(
            judgeMasterTool({ toolName: undefined, toolInput: {} }).decision
        ).toBe("deny");
    });

    it("Read 는 정한 폴더와 이미지 파일과 지시문 양식만 허용한다", () => {
        const allowed = [
            join(home, "noslog-research/report.md"),
            join(home, "noslog-research/없는 파일.md"),
            join(
                home,
                "Library/Application Support/Claude/side-session-notes/a/b.md"
            ),
            join(home, ".claude/projects/memory/x.md"),
            "/private/tmp/claude-501/s/abc/scratchpad/out.txt",
            join(outside, "shot.png"),
            join(project, ".claude/templates/session-brief.md"),
            ".claude/templates/session-brief.md",
        ];
        for (const path of allowed) expect(read(path), path).toBe("allow");
        const denied = [
            join(project, "app/page.tsx"),
            "app/page.tsx",
            join(project, ".claude/templates/other.md"),
            join(project, "AGENTS.md"),
            join(home, "noslog-research-evil/report.md"),
            join(outside, "secret.ts"),
            "/private/tmp/claude-502/x.txt",
            "/etc/hosts",
        ];
        for (const path of denied) expect(read(path), path).toBe("deny");
        expect(judge("Read", {}).decision).toBe("deny");
        expect(judge("Read", { file_path: 3 }).decision).toBe("deny");
        expect(judge("Read").decision).toBe("deny");
    });

    it("Read 의 .. 이탈과 심볼릭 링크는 실제 경로로 풀어 판정한다", () => {
        expect(read(join(home, "noslog-research/../../etc/hosts"))).toBe(
            "deny"
        );
        expect(
            read(join(home, "noslog-research/../.claude/projects/x.md"))
        ).toBe("allow");
        expect(read(join(home, "noslog-research/link.md"))).toBe("deny");
        expect(read(join(home, "noslog-research/dir/secret.ts"))).toBe("deny");
        expect(read(join(outside, "fake.png"))).toBe("deny");
        const reason = judge("Read", {
            file_path: join(home, "noslog-research/link.md"),
        }).reason;
        expect(reason).toContain(join(outside, "secret.ts"));
    });
});

describe("master-guard 훅 스크립트", () => {
    const dirs = () => {
        const home = realpathSync(mkdtempSync(join(tmpdir(), "guard-home-")));
        const project = realpathSync(
            mkdtempSync(join(tmpdir(), "guard-project-"))
        );
        mkdirSync(join(project, ".claude/templates"), { recursive: true });
        writeFileSync(
            join(project, ".claude/templates/session-brief.md"),
            "양식"
        );
        const notes = join(home, "notes");
        return { home, project, notes, log: join(notes, "master-guard.log") };
    };
    const run = (
        d: ReturnType<typeof dirs>,
        input: unknown,
        env: Record<string, string> = {}
    ) =>
        spawnSync("node", [".claude/hooks/master-guard.mjs"], {
            input: typeof input === "string" ? input : JSON.stringify(input),
            encoding: "utf8",
            env: {
                ...process.env,
                HOME: d.home,
                CLAUDE_NOTES_DIR: d.notes,
                CLAUDE_PROJECT_DIR: d.project,
                ...env,
            },
        });
    const call = (
        d: ReturnType<typeof dirs>,
        tool_name: string,
        tool_input = {}
    ) => ({
        hook_event_name: "PreToolUse",
        session_id: "s-master",
        cwd: d.project,
        tool_name,
        tool_input,
    });
    const lines = (d: ReturnType<typeof dirs>) =>
        readFileSync(d.log, "utf8")
            .trim()
            .split("\n")
            .map((line) => JSON.parse(line));

    it("막을 때 exit 2 와 한국어 안내를 내고 허용할 때 exit 0 을 내며 판정마다 로그 한 줄을 남긴다", () => {
        const d = dirs();
        const blocked = run(d, call(d, "Bash", { command: "ls" }));
        expect(blocked.status).toBe(2);
        expect(blocked.stderr).toContain("하위 세션");
        const allowed = run(d, call(d, "Skill", { skill: "master" }));
        expect(allowed.status).toBe(0);
        expect(allowed.stderr).toBe("");
        const read = run(
            d,
            call(d, "Read", {
                file_path: join(
                    d.project,
                    ".claude/templates/session-brief.md"
                ),
            })
        );
        expect(read.status).toBe(0);
        const [first, second, third] = lines(d);
        expect(first).toMatchObject({
            session_id: "s-master",
            tool_name: "Bash",
            decision: "deny",
        });
        expect(first.reason).toContain("하위 세션");
        expect(Number.isNaN(Date.parse(first.time))).toBe(false);
        expect(second).toMatchObject({ tool_name: "Skill", decision: "allow" });
        expect(third).toMatchObject({ tool_name: "Read", decision: "allow" });
    });

    it("스위치 파일이 있으면 모두 허용하고 로그에 off 로 남긴다", () => {
        const d = dirs();
        mkdirSync(join(d.home, ".claude"), { recursive: true });
        writeFileSync(join(d.home, ".claude/noslog-master-guard-off"), "");
        const result = run(d, call(d, "Bash", { command: "ls" }));
        expect(result.status).toBe(0);
        expect(lines(d)).toEqual([
            expect.objectContaining({ tool_name: "Bash", decision: "off" }),
        ]);
    });

    it("입력 JSON 이 깨지면 막지 않고(exit 1) 로그에 오류를 남긴다", () => {
        const d = dirs();
        const result = run(d, "{ 깨진");
        expect(result.status).toBe(1);
        expect(result.stderr).toContain("master-guard");
        expect(lines(d)).toEqual([
            expect.objectContaining({ decision: "error" }),
        ]);
    });

    it("로그를 쓰지 못해도 판정은 그대로 따른다", () => {
        const d = dirs();
        writeFileSync(join(d.home, "file"), "");
        const env = { CLAUDE_NOTES_DIR: join(d.home, "file", "notes") };
        expect(run(d, call(d, "Bash"), env).status).toBe(2);
        expect(run(d, call(d, "Skill"), env).status).toBe(0);
    });
});

describe("master 스킬 훅 등록", () => {
    it("frontmatter 에 PreToolUse 훅이 걸려 있고 시작 순서 여섯 단계 본문이 그대로다", () => {
        const text = readFileSync(".claude/skills/master/SKILL.md", "utf8");
        const [, front, body] = text.split(/^---$/m);
        expect(front).toContain("hooks:");
        expect(front).toContain("PreToolUse:");
        expect(front).toContain('matcher: "*"');
        expect(front).toContain("type: command");
        expect(front).toContain(
            "command: 'node \"${CLAUDE_PROJECT_DIR}/.claude/hooks/master-guard.mjs\"'"
        );
        expect(front).toContain("timeout: 10");
        expect(front).not.toContain("onFailure");
        for (let n = 1; n <= 6; n += 1)
            expect(body).toMatch(new RegExp(`^${n}\\. `, "m"));
        expect(body).not.toMatch(/^7\. /m);
    });
});
