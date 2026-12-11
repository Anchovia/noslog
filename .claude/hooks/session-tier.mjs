// start_session용 PreToolUse 훅입니다. 세션 3층과 지시문 다섯 칸을 어기면 막고, 이유를 stderr로 알립니다(exit 2).
import {
    failOpen,
    judgeSessionBrief,
    judgeSessionTier,
    readStdinJson,
} from "./rules.mjs";

try {
    const input = await readStdinJson();
    const reason =
        judgeSessionTier(input.tool_input) ??
        judgeSessionBrief(input.tool_input);
    if (reason) {
        process.stderr.write(`${reason}\n`);
        process.exit(2);
    }
} catch (error) {
    failOpen("session-tier", error);
}
