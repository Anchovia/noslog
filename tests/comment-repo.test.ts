import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
    checkComments,
    formatViolations,
} from "../tooling/comments/check-comments.mjs";

// git이 아는 리포 파일 전체에 주석 검사기를 돌려 위반이 없는지 봅니다.
// 새 위반은 규칙을 지키게 고칩니다. 테스트를 통과시키려고 예외를 더하지 않고, 예외는 검사기 코드에서 이유와 함께 정합니다.

const root = resolve(__dirname, "..");

function trackedFiles() {
    return execFileSync(
        "git",
        ["-C", root, "ls-files", "-co", "--exclude-standard", "-z"],
        { maxBuffer: 1 << 28 }
    )
        .toString("utf8")
        .split("\0")
        .filter(Boolean);
}

describe("리포 전체 주석 규칙", () => {
    it("git이 아는 모든 파일에서 위반이 0이다", () => {
        const failures: string[] = [];
        for (const path of trackedFiles()) {
            let content: string;
            try {
                content = readFileSync(resolve(root, path), "utf8");
            } catch {
                continue;
            }
            failures.push(
                ...formatViolations(path, checkComments({ path, content }))
            );
        }
        expect(
            failures,
            `주석 규칙 위반 ${failures.length}줄입니다. 각 줄의 고친 꼴대로 고칩니다.\n${failures.join("\n")}`
        ).toEqual([]);
    });
});
