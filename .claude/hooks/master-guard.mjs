// /master 스킬 frontmatter에 건 PreToolUse 훅입니다. 허용 목록 밖 도구를 막고(exit 2) 모든 판정을 로그에 남깁니다.
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import {
    failOpen,
    judgeMasterTool,
    notesDir,
    readStdinJson,
} from "./rules.mjs";

function writeLog(entry) {
    try {
        mkdirSync(notesDir(), { recursive: true });
        appendFileSync(
            join(notesDir(), "master-guard.log"),
            `${JSON.stringify({ time: new Date().toISOString(), ...entry })}\n`
        );
    } catch {
        // 로그를 쓰지 못해도 판정은 그대로 따릅니다.
    }
}

let input = null;
try {
    input = await readStdinJson();
    const base = {
        session_id: input.session_id,
        tool_name: input.tool_name,
    };
    if (existsSync(join(homedir(), ".claude/noslog-master-guard-off"))) {
        writeLog({
            ...base,
            decision: "off",
            reason: "스위치 파일이 있어 모두 허용",
        });
        process.exit(0);
    }
    const { decision, reason } = judgeMasterTool({
        toolName: input.tool_name,
        toolInput: input.tool_input,
        cwd: input.cwd ?? process.cwd(),
        projectDir: process.env.CLAUDE_PROJECT_DIR ?? input.cwd,
    });
    writeLog({ ...base, decision, reason });
    if (decision === "deny") {
        process.stderr.write(`${reason}\n`);
        process.exit(2);
    }
} catch (error) {
    writeLog({
        session_id: input?.session_id,
        tool_name: input?.tool_name,
        decision: "error",
        reason: String(error?.message ?? error),
    });
    failOpen("master-guard", error);
}
