import { spawnSync } from "node:child_process";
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

import { judgeMasterTool } from "../.claude/hooks/rules.mjs";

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
