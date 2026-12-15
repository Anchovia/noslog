import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
    judgeSendMessage,
    findSelf,
    loadSessionMetas,
} from "../.claude/hooks/rules.mjs";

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
