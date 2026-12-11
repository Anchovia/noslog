// PostToolUse 훅(Edit, Write, MultiEdit)입니다. 이번 편집에서 더해진 주석 줄만 검사하고 위반이면 stderr로 알립니다(exit 2)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, extname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { failOpen, readStdinJson } from "./rules.mjs";

const CHECKED_EXTENSIONS = new Set([
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".css",
    ".scss",
    ".sql",
    ".sh",
    ".yml",
    ".yaml",
    ".prisma",
]);
const CHECKED_NAMES = new Set(["Dockerfile", ".env.example"]);
const MAX_REPORTED = 20;

function lineKey(line) {
    return line.trim();
}

function toMultiset(lines) {
    const counts = new Map();
    for (const line of lines) {
        const key = lineKey(line);
        if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
}

/** 바꾼 파일이 검사 대상 종류인지 확장자와 이름으로 봅니다. 예외 경로는 검사기가 따로 거릅니다. */
export function isCheckedFile(path) {
    const name = basename(path);
    return (
        CHECKED_NAMES.has(name) ||
        name.startsWith(".env.example") ||
        CHECKED_EXTENSIONS.has(extname(name))
    );
}

/** 편집 뒤 글에서 text가 놓인 시작 줄(1부터) 목록입니다. all이 거짓이면 첫 위치만 봅니다. */
function placementLines(content, text, all) {
    const starts = [];
    let from = 0;
    for (;;) {
        const at = content.indexOf(text, from);
        if (at === -1) break;
        starts.push(content.slice(0, at).split("\n").length);
        if (!all) break;
        from = at + Math.max(text.length, 1);
    }
    return starts;
}

/** Edit 한 번이 편집 뒤 파일에 더한 줄 번호입니다. old_string에 이미 있던 줄은 뺍니다. */
export function addedLinesForEdit(content, edit) {
    const added = new Set();
    const newString = edit.new_string ?? "";
    if (!newString.trim()) return added;
    const remaining = toMultiset((edit.old_string ?? "").split("\n"));
    const newLines = newString.split("\n");
    const consumed = newLines.map((line) => {
        const key = lineKey(line);
        if (key && (remaining.get(key) ?? 0) > 0) {
            remaining.set(key, remaining.get(key) - 1);
            return true;
        }
        return false;
    });
    for (const start of placementLines(content, newString, edit.replace_all)) {
        newLines.forEach((line, index) => {
            if (!consumed[index] && lineKey(line)) added.add(start + index);
        });
    }
    return added;
}

/** Write가 더한 줄 번호입니다. 기준 글(HEAD 판)에 없는 줄만 더해진 줄로 봅니다. */
export function addedLinesForWrite(content, baseContent) {
    const remaining = toMultiset(baseContent.split("\n"));
    const added = new Set();
    content.split("\n").forEach((line, index) => {
        const key = lineKey(line);
        if (!key) return;
        if ((remaining.get(key) ?? 0) > 0) {
            remaining.set(key, remaining.get(key) - 1);
        } else {
            added.add(index + 1);
        }
    });
    return added;
}

/** 도구 종류별로 더해진 줄 번호 집합을 계산합니다. readBase는 Write의 기준 글을 돌려줍니다. */
export function computeAddedLines(toolName, toolInput, content, readBase) {
    if (toolName === "Write") {
        return addedLinesForWrite(content, readBase());
    }
    const edits =
        toolName === "MultiEdit" ? (toolInput.edits ?? []) : [toolInput];
    const added = new Set();
    for (const edit of edits) {
        for (const line of addedLinesForEdit(content, {
            ...edit,
            replace_all: edit.replace_all ?? toolInput.replace_all,
        })) {
            added.add(line);
        }
    }
    return added;
}

/** 위반 목록을 사람이 읽는 stderr 글로 만듭니다. */
export function formatReport(path, violations) {
    const lines = [
        `주석 규칙 위반 ${violations.length}건 (docs/code-style.md 「주석」 규칙).`,
    ];
    for (const v of violations.slice(0, MAX_REPORTED)) {
        lines.push(
            `${path}:${v.line} 규칙 ${v.rule}${v.sub ? `(${v.sub})` : ""}: ${v.message} / 고친 꼴: ${v.fix}`
        );
    }
    if (violations.length > MAX_REPORTED) {
        lines.push(`외 ${violations.length - MAX_REPORTED}건`);
    }
    lines.push(
        "위 줄은 이번 편집에서 더해진 주석입니다. 규칙에 맞게 고쳐 다시 저장하세요."
    );
    return lines.join("\n");
}

function relativeInsideRoot(root, filePath) {
    const absolute = isAbsolute(filePath) ? filePath : resolve(root, filePath);
    let realRoot = root;
    let realFile = absolute;
    try {
        realRoot = realpathSync(root);
        realFile = realpathSync(absolute);
    } catch {
        return null;
    }
    const rel = relative(realRoot, realFile);
    if (!rel || rel.startsWith("..") || isAbsolute(rel)) return null;
    return {
        rel: rel.split("\\").join("/"),
        absolute: realFile,
        root: realRoot,
    };
}

function readHeadVersion(root, rel) {
    try {
        return execFileSync("git", ["show", `HEAD:${rel}`], {
            cwd: root,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        });
    } catch {
        return "";
    }
}

/** 훅 본체입니다. 막을 글이 있으면 그 글을, 아니면 null을 돌려줍니다. checkComments는 검사기 함수입니다. */
export function judgeEdit(input, root, checkComments) {
    const toolName = input.tool_name;
    if (!["Edit", "Write", "MultiEdit"].includes(toolName)) return null;
    const filePath = input.tool_input?.file_path;
    if (typeof filePath !== "string" || !isCheckedFile(filePath)) return null;
    const located = relativeInsideRoot(root, filePath);
    if (!located) return null;
    let content;
    try {
        content = readFileSync(located.absolute, "utf8");
    } catch {
        return null;
    }
    const added = computeAddedLines(toolName, input.tool_input, content, () =>
        readHeadVersion(located.root, located.rel)
    );
    if (added.size === 0) return null;
    const violations = checkComments({
        path: located.rel,
        content,
        addedLines: added,
    });
    if (!violations.length) return null;
    return formatReport(located.rel, violations);
}

async function main() {
    const input = await readStdinJson();
    const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
    const checkerUrl = new URL(
        "../../tooling/comments/check-comments.mjs",
        import.meta.url
    );
    if (!existsSync(fileURLToPath(checkerUrl))) return;
    const { checkComments } = await import(checkerUrl.href);
    const report = judgeEdit(input, root, checkComments);
    if (report) {
        process.stderr.write(`${report}\n`);
        process.exit(2);
    }
}

if (
    process.argv[1] &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
    try {
        await main();
    } catch (error) {
        failOpen("comment-check", error);
    }
}
