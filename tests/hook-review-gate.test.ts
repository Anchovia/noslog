import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
    descendantSessionIds,
    judgeReviewGate,
    currentArtifactVersion,
    parseReviewRecords,
    readNotes,
    sessionDepth,
} from "../.claude/hooks/rules.mjs";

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
