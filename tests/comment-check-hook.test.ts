import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

type Edit = { old_string?: string; new_string?: string; replace_all?: boolean };
type Checker = (args: {
    path: string;
    content: string;
    addedLines: Set<number>;
}) => Violation[];
interface HookApi {
    addedLinesForEdit: (content: string, edit: Edit) => Set<number>;
    addedLinesForWrite: (content: string, base: string) => Set<number>;
    computeAddedLines: (
        tool: string,
        input: { edits?: Edit[] },
        content: string,
        readBase: () => string
    ) => Set<number>;
    formatReport: (path: string, violations: Violation[]) => string;
    isCheckedFile: (path: string) => boolean;
    judgeEdit: (input: unknown, root: string, check: Checker) => string | null;
}

// 훅 파일 위치. 파일이 아직 없으면 이 파일의 테스트는 건너뜁니다.
const HOOK_PATH = ".claude/hooks/comment-check.mjs";
const hookExists = existsSync(HOOK_PATH);
const hookModule = hookExists
    ? await import(/* @vite-ignore */ resolve(HOOK_PATH))
    : undefined;
const {
    addedLinesForEdit,
    addedLinesForWrite,
    computeAddedLines,
    formatReport,
    isCheckedFile,
    judgeEdit,
} = (hookModule ?? {}) as HookApi;

type Violation = {
    rule: number;
    sub?: string;
    line: number;
    message: string;
    fix: string;
};

const hook = HOOK_PATH;
// 검사기가 뼈대일 때는 이어 보는 테스트를 건너뜁니다. 줄표 주석 하나를 잡아내면 완성된 것으로 봅니다.
const CHECKER_PATH = "tooling/comments/check-comments.mjs";
const checkerModule = existsSync(CHECKER_PATH)
    ? await import(/* @vite-ignore */ resolve(CHECKER_PATH))
    : undefined;
const hasChecker =
    (
        checkerModule?.checkComments?.({
            path: "a.ts",
            content: "// 가 — 나\nconst a = 1;\n",
            addedLines: new Set([1]),
        }) ?? []
    ).length > 0;

function fakeChecker(args: {
    path: string;
    content: string;
    addedLines: Set<number>;
}): Violation[] {
    return args.content.split("\n").flatMap((text, index) =>
        text.includes("BAD") && args.addedLines.has(index + 1)
            ? [
                  {
                      rule: 14,
                      line: index + 1,
                      message: "줄표를 쓰지 않는다.",
                      fix: "마침표로 끊는다.",
                  },
              ]
            : []
    );
}

function makeRoot(files: Record<string, string>) {
    const root = mkdtempSync(join(tmpdir(), "comment-hook-"));
    for (const [name, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, name)), { recursive: true });
        writeFileSync(join(root, name), text);
    }
    return root;
}

function runHook(input: unknown, root: string) {
    return spawnSync("node", [hook], {
        input: JSON.stringify(input),
        env: { ...process.env, CLAUDE_PROJECT_DIR: root },
        encoding: "utf8",
    });
}

describe.skipIf(!hookExists)("더해진 줄 계산", () => {
    it("Edit 은 new_string 이 놓인 줄 중 old_string 에 없던 줄만 더한다", () => {
        const content = ["a", "// keep", "// BAD new", "b"].join("\n");
        const added = addedLinesForEdit(content, {
            old_string: "// keep",
            new_string: "// keep\n// BAD new",
        });
        expect([...added]).toEqual([3]);
    });

    it("들여쓰기만 바뀐 줄은 기존 줄로 본다", () => {
        const content = ["    // BAD old"].join("\n");
        const added = addedLinesForEdit(content, {
            old_string: "// BAD old",
            new_string: "    // BAD old",
        });
        expect(added.size).toBe(0);
    });

    it("replace_all 이면 모든 위치를 더하고 아니면 첫 위치만 본다", () => {
        const content = ["// X", "code", "// X"].join("\n");
        const edit = { old_string: "// Y", new_string: "// X" };
        expect([...addedLinesForEdit(content, edit)]).toEqual([1]);
        expect([
            ...addedLinesForEdit(content, { ...edit, replace_all: true }),
        ]).toEqual([1, 3]);
    });

    it("new_string 이 비면 더한 줄이 없다", () => {
        expect(
            addedLinesForEdit("a\nb", { old_string: "a", new_string: "" }).size
        ).toBe(0);
    });

    it("MultiEdit 은 edits 마다 합친다", () => {
        const content = ["// one", "x", "// two"].join("\n");
        const added = computeAddedLines(
            "MultiEdit",
            {
                edits: [
                    { old_string: "o", new_string: "// one" },
                    { old_string: "t", new_string: "// two" },
                ],
            },
            content,
            () => ""
        );
        expect([...added].sort()).toEqual([1, 3]);
    });

    it("Write 는 기준 글에 없는 줄만 더한다", () => {
        const added = addedLinesForWrite(
            ["// old", "x", "// BAD new", "x"].join("\n"),
            ["// old", "x"].join("\n")
        );
        expect([...added]).toEqual([3, 4]);
    });

    it("Write 는 기준 글이 비면 비지 않은 모든 줄을 더한다", () => {
        expect([...addedLinesForWrite("a\n\nb", "")]).toEqual([1, 3]);
    });
});

describe.skipIf(!hookExists)("대상 파일 종류", () => {
    it("코드 · 스타일 · 설정 파일만 본다", () => {
        expect(isCheckedFile("a/b.ts")).toBe(true);
        expect(isCheckedFile("a/Dockerfile")).toBe(true);
        expect(isCheckedFile(".env.example")).toBe(true);
        expect(isCheckedFile("docs/a.md")).toBe(false);
        expect(isCheckedFile("a/b.png")).toBe(false);
    });
});

describe.skipIf(!hookExists)("보고 글", () => {
    it("첫 줄 · 위반 줄 · 마지막 줄 꼴이고 스무 건을 넘으면 외 M건을 붙인다", () => {
        const violations: Violation[] = Array.from({ length: 22 }, (_, i) => ({
            rule: 14,
            line: i + 1,
            message: "줄표를 쓴다.",
            fix: "마침표로 끊는다.",
        }));
        const lines = formatReport("a.ts", violations).split("\n");
        expect(lines[0]).toBe(
            "주석 규칙 위반 22건 (docs/code-style.md 「주석」 규칙)."
        );
        expect(lines[1]).toBe(
            "a.ts:1 규칙 14: 줄표를 쓴다. / 고친 꼴: 마침표로 끊는다."
        );
        expect(lines).toHaveLength(1 + 20 + 1 + 1);
        expect(lines[21]).toBe("외 2건");
        expect(lines.at(-1)).toContain("이번 편집에서 더해진 주석");
    });
});

describe.skipIf(!hookExists)("판정(가짜 검사기)", () => {
    it("더해진 줄의 위반만 알리고 기존 위반 줄은 넘어간다", () => {
        const root = makeRoot({
            "src/a.ts": "// BAD old\ncode\n// BAD added\n",
        });
        const report = judgeEdit(
            {
                tool_name: "Edit",
                tool_input: {
                    file_path: join(root, "src/a.ts"),
                    old_string: "code",
                    new_string: "code\n// BAD added",
                },
            },
            root,
            fakeChecker
        );
        expect(report).toContain("위반 1건");
        expect(report).toContain("src/a.ts:3 규칙 14");
        expect(report).not.toContain("src/a.ts:1 ");
    });

    it("루트 밖 파일 · 대상 아닌 확장자 · 없는 파일은 검사하지 않는다", () => {
        const root = makeRoot({ "a.ts": "// BAD\n" });
        const other = makeRoot({ "b.ts": "// BAD\n" });
        const edit = (file: string) => ({
            tool_name: "Edit",
            tool_input: {
                file_path: file,
                old_string: "x",
                new_string: "// BAD",
            },
        });
        expect(
            judgeEdit(edit(join(other, "b.ts")), root, fakeChecker)
        ).toBeNull();
        expect(
            judgeEdit(edit(join(root, "a.md")), root, fakeChecker)
        ).toBeNull();
        expect(
            judgeEdit(edit(join(root, "none.ts")), root, fakeChecker)
        ).toBeNull();
    });

    it("Edit · Write · MultiEdit 이 아닌 도구는 무시한다", () => {
        expect(
            judgeEdit({ tool_name: "Read", tool_input: {} }, "/", fakeChecker)
        ).toBeNull();
    });
});

describe.skipIf(!hookExists)("훅 실행(표준입력)", () => {
    it("루트 밖 파일이면 조용히 exit 0 이다", () => {
        const root = makeRoot({});
        const other = makeRoot({ "b.ts": "// 줄표 — 있음\n" });
        const result = runHook(
            {
                tool_name: "Write",
                tool_input: { file_path: join(other, "b.ts"), content: "" },
            },
            root
        );
        expect(result.status).toBe(0);
        expect(result.stderr).toBe("");
    });

    it("JSON 이 아닌 입력은 막지 않는 오류 exit 1 이다", () => {
        const result = spawnSync("node", [hook], {
            input: "not json",
            encoding: "utf8",
        });
        expect(result.status).toBe(1);
    });

    it.skipIf(!hasChecker)(
        "실제 검사기와 이어 위반 주석을 exit 2 와 규칙 번호로 알린다",
        () => {
            const root = makeRoot({});
            const file = join(root, "a.ts");
            writeFileSync(
                file,
                "const a = 1;\n// 마운트 때만 본다 — 다시 토글하지 않는다\n"
            );
            const result = runHook(
                {
                    tool_name: "Write",
                    tool_input: { file_path: file, content: "" },
                },
                root
            );
            expect(result.status).toBe(2);
            expect(result.stderr).toContain("주석 규칙 위반");
            expect(result.stderr).toMatch(/a\.ts:2 규칙 \d+/);
        }
    );
});
