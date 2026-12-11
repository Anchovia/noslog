import { describe, expect, it } from "vitest";

import {
    EXEMPT_PATHS,
    RULES,
    checkComments,
    formatViolations,
    isExemptPath,
} from "../tooling/comments/check-comments.mjs";

function check(path: string, ...lines: string[]) {
    return checkComments({ path, content: lines.join("\n") + "\n" });
}

function rulesOf(path: string, ...lines: string[]) {
    return check(path, ...lines).map((v) => v.sub ?? String(v.rule));
}

describe("규칙 4 TODO", () => {
    it("한글 설명이 없는 TODO 와 FIXME 를 잡는다", () => {
        expect(rulesOf("a.ts", "// TODO", "const a = 1;")).toEqual(["4"]);
        expect(rulesOf("a.ts", "// TODO: fix later")).toContain("4");
        expect(rulesOf("a.ts", "// FIXME: 서버가 고치면 지웁니다.")).toContain(
            "4"
        );
    });
    it("TODO: 뒤에 한글 설명이 있으면 통과한다", () => {
        expect(
            check(
                "a.ts",
                "// TODO: 서버가 ids를 받으면 목록 호출을 하나로 합칩니다."
            )
        ).toEqual([]);
    });
});

describe("규칙 7 억제 지시어", () => {
    it("이유 없는 억제와 넓은 eslint-disable 을 잡는다", () => {
        expect(
            rulesOf("a.ts", "// eslint-disable-next-line no-console", "x();")
        ).toEqual(["7a"]);
        expect(rulesOf("a.ts", "x(); // @ts-ignore")).toContain("7a");
        expect(rulesOf("a.ts", "/* eslint-disable */", "x();")).toEqual(["7b"]);
        expect(
            rulesOf("a.ts", "// @ts-expect-error", "const a: number = 'x';")
        ).toContain("7a");
    });
    it("같은 줄 이유나 윗줄 이유가 있으면 통과한다", () => {
        expect(
            check(
                "a.ts",
                "// eslint-disable-next-line no-console -- 서버 로그라서 허용합니다.",
                "x();"
            )
        ).toEqual([]);
        expect(
            check(
                "a.ts",
                "// 외부 타입이 틀려서 덮습니다.",
                "// @ts-expect-error",
                "x();"
            )
        ).toEqual([]);
        expect(
            check("a.ts", "// @ts-expect-error 외부 타입이 틀렸습니다.", "x();")
        ).toEqual([]);
        expect(
            check(
                "a.ts",
                "const a = b as never; // eslint-disable-line no-console -- 이유가 있다"
            )
        ).toEqual([]);
    });
});

describe("규칙 8 작업 이력", () => {
    it.each([
        ["날짜", "// 새 플레이는 한 문장으로 넣는다(2026-10-15)"],
        ["월 일", "// 9월 2일에 바꿨습니다."],
        ["결정 코드", "// 값만 고친다(S12)"],
        ["사용자 지시", "// 사용자 지시로 이 순서를 지킵니다."],
        ["이슈 번호", "// 상위 버그 prisma/prisma#30640 때문입니다."],
        ["추가함", "// 가드를 추가함"],
        ["단계", "// 3단계 배포 때 켭니다."],
    ])("%s 를 잡는다", (_name, line) => {
        expect(rulesOf("a.ts", line)).toContain("8");
    });
    it("흔한 이름, 등급 표기, 백틱 안은 통과한다", () => {
        expect(check("a.ts", "// S3 와 R2 에 올립니다.")).toEqual([]);
        expect(check("a.ts", "// 등급은 A+ 와 B2 를 씁니다.")).toEqual([]);
        expect(check("a.ts", "// 키는 `S12`와 `2026-10-15`를 씁니다.")).toEqual(
            []
        );
        expect(check("a.ts", "// 가입 2단계 인증을 거칩니다.")).toEqual([]);
    });
});

describe("규칙 9 구분선 머리말 과장어", () => {
    it.each([
        "// ----------------------------------------",
        "// Step 1: 값을 읽습니다.",
        "// 참고: 이 값은 캐시됩니다.",
        "// NOTE: 이 값은 캐시됩니다.",
        "// 손쉽게 쓸 수 있는 헬퍼입니다.",
    ])("%s 를 잡는다", (line) => {
        expect(rulesOf("a.ts", line)).toContain("9");
    });
    it("일반 문장은 통과한다", () => {
        expect(check("a.ts", "// 값은 캐시되므로 다시 읽습니다.")).toEqual([]);
    });
});

describe("규칙 10 주석 처리한 코드", () => {
    it("코드로 보이는 주석을 잡는다", () => {
        expect(
            rulesOf("a.ts", "// const total = items.length;", "run();")
        ).toContain("10");
        expect(rulesOf("a.ts", "// return value;")).toContain("10");
    });
    it("한글 설명과 코드 예시 블록은 통과한다", () => {
        expect(check("a.ts", "// 합계는 items.length로 셉니다.")).toEqual([]);
        expect(
            check(
                "a.ts",
                "/**",
                " * 예시입니다.",
                " * ```ts",
                " * run();",
                " * ```",
                " */"
            )
        ).toEqual([]);
    });
});

describe("규칙 11 줄 끝 주석", () => {
    it("줄 끝 주석과 닫는 괄호 주석을 잡는다", () => {
        expect(
            rulesOf("a.ts", "const retry = 3; // 재시도 횟수입니다.")
        ).toEqual(["11a"]);
        expect(
            rulesOf("a.ts", "if (a) {", "    run();", "} // if 끝입니다.")
        ).toEqual(["11b"]);
    });
    it("억제 지시어와 윗줄 주석은 통과한다", () => {
        expect(
            check("a.ts", "const m = await import(/* @vite-ignore */ path);")
        ).toEqual([]);
        expect(
            check(
                "a.ts",
                "x(); // eslint-disable-line no-console -- 서버 로그라서 허용한다"
            )
        ).toEqual([]);
        expect(
            check("a.ts", "// 재시도 횟수입니다.", "const retry = 3;")
        ).toEqual([]);
    });
    it("JSX 주석과 문자열 안 슬래시는 주석으로 읽지 않는다", () => {
        expect(
            check(
                "a.tsx",
                "export const A = () => (",
                "    <div>",
                "        {/* 목록 머리입니다. */}",
                '        <a href="https://example.com/x">// 글자</a>',
                "    </div>",
                ");"
            )
        ).toEqual([]);
        expect(
            check(
                "a.ts",
                "const re = /ab\\/\\/c/;",
                "const s = `http://a.b/${x}//c`;"
            )
        ).toEqual([]);
    });
});

describe("규칙 12 영어 주석", () => {
    it("한글 없이 영어 낱말이 네 개 이상이면 잡는다", () => {
        expect(
            rulesOf("a.ts", "// Skip the cache when the viewer is admin")
        ).toEqual(["12"]);
    });
    it("식별자, 코드 조각, URL, 짧은 영어, 지시어는 통과한다", () => {
        expect(
            check("a.ts", "// 관리자는 `skip the cache`를 건너뜁니다.")
        ).toEqual([]);
        expect(check("a.ts", "// https://example.com/a/b/c/d/e")).toEqual([]);
        expect(check("a.ts", "// see getUserName")).toEqual([]);
        expect(
            check("a.ts", '/// <reference types="next" />', "export {};")
        ).toEqual([]);
        expect(
            check("a.sql", "-- squawk-ignore require-concurrent-index-creation")
        ).toEqual([]);
    });
});

describe("규칙 13 끝맺음", () => {
    it("함 음 됨 임 으로 끝나는 문장을 13a 로 잡는다", () => {
        expect(rulesOf("a.ts", "// 값이 없으면 건너뛰지 않음")).toContain(
            "13a"
        );
        expect(rulesOf("a.ts", "// 이 값은 읽기 전용임", "x();")).toContain(
            "13a"
        );
    });
    it("합니다체로 끝나는 주석에 마침표가 없으면 13b 로 잡는다", () => {
        expect(rulesOf("a.ts", "// 값이 없으면 건너뜁니다")).toEqual(["13b"]);
        expect(
            rulesOf("a.ts", "// 첫 줄입니다.", "// 둘째 줄은 숫자 3입니다")
        ).toEqual(["13b"]);
        expect(
            rulesOf(
                "a.ts",
                "/**",
                " * 요약입니다.",
                " * 둘째 문장입니다",
                " */"
            )
        ).toEqual(["13b"]);
    });
    it("마침표로 끝나면 통과한다", () => {
        expect(check("a.ts", "// 값이 없으면 건너뜁니다.")).toEqual([]);
        expect(
            check("a.ts", "/**", " * 요약입니다.", " * 둘째 문장입니다.", " */")
        ).toEqual([]);
    });
    it("연속한 한 줄 주석 묶음은 마지막 줄만 본다", () => {
        expect(
            check("a.ts", "// 첫 문장이 이어집니다", "// 둘째 줄입니다.")
        ).toEqual([]);
        expect(
            check("a.ts", "// 첫 문장입니다. 둘째 문장입니다.", "const a = 1;")
        ).toEqual([]);
    });
    it("이름표 명사구, 물음표, 쌍점, 지시 주석은 마침표를 요구하지 않는다", () => {
        expect(check("a.ts", "// 데이터베이스")).toEqual([]);
        expect(check("a.yml", "# 데이터베이스", "DB_URL: x")).toEqual([]);
        expect(check("a.ts", "// 값이 없는가?")).toEqual([]);
        expect(check("a.ts", "// 값이 더 있습니까?")).toEqual([]);
        expect(check("a.ts", "// 기본값은 이 목록입니다:")).toEqual([]);
        expect(
            check(
                "a.ts",
                "// eslint-disable-next-line no-console -- 서버 로그라서 허용합니다",
                "x();"
            )
        ).toEqual([]);
        expect(check("a.ts", "// prettier-ignore", "const a = 1;")).toEqual([]);
    });
    it("한다체 문장을 13c 로 잡는다", () => {
        expect(rulesOf("a.ts", "// 값이 없으면 건너뛴다")).toEqual(["13c"]);
        expect(rulesOf("a.ts", "// 읽기 전용이다")).toEqual(["13c"]);
        expect(rulesOf("a.ts", "// 값이 크다")).toEqual(["13c"]);
        expect(rulesOf("a.ts", "// 값이 큽니다. 둘째는 작다")).toEqual(["13c"]);
        expect(rulesOf("a.ts", "// 값이 없다.")).toContain("13c");
        expect(rulesOf("a.ts", "// 첫 줄입니다.", "// 둘째 줄이다")).toEqual([
            "13c",
        ]);
    });
    it("합니다체와 연결형, 코드 조각은 13c 로 잡지 않는다", () => {
        expect(check("a.ts", "// 값이 없으면 건너뜁니다.")).toEqual([]);
        expect(check("a.ts", "// 읽기 전용입니다. 값이 큽니다.")).toEqual([]);
        expect(check("a.ts", "// 값을 더 걷다가 멈춥니다.")).toEqual([]);
        expect(check("a.ts", "// 비었다면 건너뜁니다.")).toEqual([]);
        expect(check("a.ts", "// 그렇다고 해서 읽습니다.")).toEqual([]);
        expect(check("a.ts", "// 이 값은 `isEmpty다`와 같습니다.")).toEqual([]);
        expect(check("a.ts", "// 바다 지도를 보여 줍니다.")).toEqual([]);
        expect(check("a.ts", "// 값이 더 있습니다.")).toEqual([]);
        expect(
            check(
                "a.ts",
                "// 지시 주석 아래로 내려갑니다.",
                "// prettier-ignore"
            )
        ).toEqual([]);
    });
    it("마침표 없이 끝나거나 명사 예외이면 통과한다", () => {
        expect(check("a.ts", "// 값이 없으면 건너뜁니다.")).toEqual([]);
        expect(check("a.ts", "// 값을 정한다(기본 3)")).toEqual([]);
        expect(check("a.ts", "// 이 값은 `limit`")).toEqual([]);
        expect(check("a.ts", "// 기본값은 이 목록이다:")).toEqual([]);
        expect(check("a.ts", "// 닉네임은 글자 수를 셉니다.")).toEqual([]);
        expect(
            check("a.ts", "/**", " * 첫 줄입니다.", " * @returns 개수", " */")
        ).toEqual([]);
    });
});

describe("규칙 18 조사 띄어쓰기", () => {
    it("영문이나 식별자 뒤 조사를 띄우면 18a 로 잡는다", () => {
        expect(rulesOf("a.ts", "// DATABASE_URL 을 읽습니다.")).toEqual([
            "18a",
        ]);
        expect(rulesOf("a.ts", "// fetch 로 보냅니다.")).toEqual(["18a"]);
        expect(rulesOf("a.ts", "// `limit` 를 읽습니다.")).toEqual(["18a"]);
    });
    it("한글 낱말 뒤 조사를 띄우면 18b 로 잡는다", () => {
        expect(rulesOf("a.ts", "// 사람 에게만 보여 줍니다.")).toEqual(["18b"]);
    });
    it("붙여 쓴 조사와 숫자 뒤 낱말은 통과한다", () => {
        expect(check("a.ts", "// DATABASE_URL을 읽습니다.")).toEqual([]);
        expect(check("a.ts", "// fetch로 보냅니다.")).toEqual([]);
        expect(check("a.ts", "// 값이 1 이 아니면 건너뜁니다.")).toEqual([]);
        expect(check("a.ts", "// API 이후에 읽습니다.")).toEqual([]);
    });
});

describe("규칙 20 지시문", () => {
    it("지시문을 잡고 평서는 통과한다", () => {
        expect(rulesOf("a.ts", "// 값을 넣으세요")).toEqual(["20"]);
        expect(check("a.ts", "// 값을 넣습니다.")).toEqual([]);
    });
});

describe("규칙 21 쌍점 제목", () => {
    it("제목: 설명 꼴을 잡는다", () => {
        expect(
            rulesOf("a.ts", "// 사진 자리: 모든 오락실이 같습니다.")
        ).toEqual(["21"]);
        expect(
            rulesOf("a.ts", "// 값은 두 가지입니다. 예: 3 과 4 입니다.")
        ).toContain("21");
    });
    it("TODO 표지, 줄 끝 쌍점, 시각, 형식 중괄호는 통과한다", () => {
        expect(check("a.ts", "// TODO: 서버가 ids를 받으면 합칩니다.")).toEqual(
            []
        );
        expect(check("a.ts", "// 기본값은 이 목록입니다:")).toEqual([]);
        expect(check("a.ts", "// 시각은 12:30입니다.")).toEqual([]);
        expect(
            check("a.ts", "/**", " * @param {{ a: number }} input", " */")
        ).toEqual([]);
    });
});

describe("규칙 22 번역투", () => {
    it("금지 낱말을 잡는다", () => {
        expect(rulesOf("a.ts", "// 인증에 있어서 필요합니다.")).toEqual(["22"]);
        expect(rulesOf("a.ts", "// 이 값에 대하여 읽습니다.")).toEqual(["22"]);
        expect(rulesOf("a.ts", "// API를 통해 보냅니다.")).toEqual(["22"]);
        expect(rulesOf("a.ts", "// 만약 비면 건너뜁니다.")).toEqual(["22"]);
    });
    it("장소를 말하는 에 있어서와 평범한 문장은 통과한다", () => {
        expect(check("a.ts", "// 지도 밖에 있어서 읽지 않습니다.")).toEqual([]);
        expect(check("a.ts", "// 값을 읽어 보냅니다.")).toEqual([]);
    });
});

describe("규칙 14 줄표와 화살표", () => {
    it("줄표와 화살표를 잡는다", () => {
        expect(rulesOf("a.ts", "// 값을 읽는다 — 없으면 비웁니다.")).toEqual([
            "14",
        ]);
        expect(rulesOf("a.ts", "// 범위는 0–100 입니다.")).toEqual(["14"]);
        expect(rulesOf("a.ts", "// 상태 → 화면으로 갑니다.")).toEqual(["14"]);
        expect(rulesOf("a.ts", "// 입력 -> 출력으로 갑니다.")).toEqual(["14"]);
    });
    it("백틱 안 화살표와 하이픈은 통과한다", () => {
        expect(check("a.ts", "// 콜백은 `() => a -> b` 꼴입니다.")).toEqual([]);
        expect(
            check("a.ts", "// 값은 0 부터 100 까지입니다. e-mail은 씁니다.")
        ).toEqual([]);
    });
});

describe("규칙 15 가운뎃점", () => {
    it("가운뎃점을 잡고 17 로 겹쳐 세지 않는다", () => {
        expect(rulesOf("a.ts", "// 가입·탈퇴 때 비웁니다.")).toEqual(["15"]);
    });
    it("쉼표로 이은 문장은 통과한다", () => {
        expect(check("a.ts", "// 가입, 탈퇴 때 비웁니다.")).toEqual([]);
    });
});

describe("규칙 16 곧은 따옴표", () => {
    it("따옴표로 감싼 말을 잡는다", () => {
        expect(rulesOf("a.ts", '// 화면에는 "저장됨" 이 나옵니다.')).toEqual([
            "16",
        ]);
        expect(rulesOf("a.ts", "// 값은 'UTC' 로 맞춥니다.")).toEqual(["16"]);
    });
    it("백틱, 소유격, 축약, 코드 줄은 통과한다", () => {
        expect(check("a.ts", '// 화면에는 `"저장됨"`이 나옵니다.')).toEqual([]);
        expect(check("a.ts", "// 설정은 user's와 don't처럼 씁니다.")).toEqual(
            []
        );
        expect(check("a.ts", "// 값이 없으면 비웁니다.")).toEqual([]);
    });
});

describe("규칙 17 키보드 밖 문자", () => {
    it("낫표 이모지 수학 기호를 잡는다", () => {
        expect(rulesOf("a.ts", "// 화면에는 「저장됨」 이 나옵니다.")).toEqual([
            "17",
        ]);
        expect(rulesOf("a.ts", "// 값은 ≥ 3 입니다.")).toEqual(["17"]);
        expect(rulesOf("a.ts", "// 표시는 ✓ 입니다.")).toEqual(["17"]);
    });
    it("탭은 공백으로 보고 14, 15 의 글자는 중복 보고하지 않는다", () => {
        expect(check("a.ts", "//\t탭으로 띄웁니다.")).toEqual([]);
        expect(rulesOf("a.ts", "// 가·나 — 다 → 라")).toEqual(["14", "15"]);
    });
    it("도구 지시어 줄은 건드리지 않는다", () => {
        expect(check("a.ts", "// prettier-ignore", "const a = 1;")).toEqual([]);
    });
});

describe("파일 종류", () => {
    it("css, prisma, sql, yaml, env, sh 의 주석을 읽는다", () => {
        expect(
            rulesOf("a.css", "/* 줄표 — 있습니다. */", "a { color: red; }")
        ).toEqual(["14"]);
        expect(
            rulesOf("a.css", "a {", "    color: red; /* 색입니다. */", "}")
        ).toEqual(["11a"]);
        expect(rulesOf("schema/a.prisma", "// 가·나 입니다.")).toEqual(["15"]);
        expect(rulesOf("a.sql", "-- 날짜 2026-10-15 에 씁니다.")).toEqual([
            "8",
        ]);
        expect(
            rulesOf("a.yml", "# Skip the cache when the viewer is admin")
        ).toEqual(["12"]);
        expect(
            rulesOf(".env.example", "# 연결 문자열입니다", "DB_URL=x")
        ).toEqual(["13b"]);
        expect(
            rulesOf(".husky/pre-commit", "#!/bin/sh", "# 가·나 입니다.")
        ).toEqual(["15"]);
    });
    it("해시 값 안의 샵과 알 수 없는 확장자는 주석이 아니다", () => {
        expect(check("a.yml", "color: '#fff'", "url: http://a/b#c")).toEqual(
            []
        );
        expect(
            check("a.md", "<!-- Skip the cache when the viewer is admin. -->")
        ).toEqual([]);
    });
    it("깨진 css 는 건너뛴다", () => {
        expect(check("a.css", "a { color: red; /* 가·나 이다.")).toEqual([]);
    });
});

describe("추가 줄 필터", () => {
    const content = [
        "// 줄표 — 입니다.",
        "const a = 1;",
        "// 가·나 입니다.",
        "const b = 2;",
        "// 첫 줄입니다.",
        "// 마지막 줄은 마침표가 없습니다",
    ].join("\n");

    it("주어진 줄에 걸린 위반만 돌려준다", () => {
        const all = checkComments({ path: "a.ts", content });
        expect(all.map((v) => v.line)).toEqual([1, 3, 6]);
        expect(
            checkComments({
                path: "a.ts",
                content,
                addedLines: new Set([3]),
            }).map((v) => v.rule)
        ).toEqual([15]);
        expect(
            checkComments({ path: "a.ts", content, addedLines: [1] }).map(
                (v) => v.rule
            )
        ).toEqual([14]);
        expect(
            checkComments({ path: "a.ts", content, addedLines: [2] })
        ).toEqual([]);
    });
    it("블록 전체를 보는 규칙은 블록 어느 줄이 추가돼도 잡는다", () => {
        const hit = checkComments({
            path: "a.ts",
            content,
            addedLines: new Set([5]),
        });
        expect(hit.map((v) => v.sub)).toEqual(["13b"]);
    });
});

describe("예외 경로와 모양", () => {
    it("생성물과 적용된 마이그레이션은 빈 배열을 돌려준다", () => {
        expect(isExemptPath("lib/generated/prisma/client.ts")).toBe(true);
        expect(isExemptPath("prisma/migrations/2026/migration.sql")).toBe(true);
        expect(
            isExemptPath("features/achievements/achievement-song-sets.ts")
        ).toBe(true);
        expect(isExemptPath("features/home/a.ts")).toBe(false);
        expect(
            checkComments({
                path: "prisma/migrations/2026/migration.sql",
                content: "-- 가·나 — 이다\n",
            })
        ).toEqual([]);
        expect(
            checkComments({
                path: "a.ts",
                content:
                    "/* !!! This is code generated by Prisma. */\n// 가·나\n",
            })
        ).toEqual([]);
    });
    it("모든 예외 경로에 이유가 있다", () => {
        expect(EXEMPT_PATHS).toHaveLength(4);
        for (const e of EXEMPT_PATHS) {
            expect(e.reason.length).toBeGreaterThan(0);
        }
    });
    it("위반은 규칙 번호, 줄, 메시지, 고친 꼴을 가지고 줄 번호순이다", () => {
        const v = check(
            "a.ts",
            "// 가·나",
            "const a = 1;",
            "// 줄표 — 입니다."
        );
        expect(v.map((x) => x.line)).toEqual([1, 3]);
        for (const x of v) {
            expect(typeof x.rule).toBe("number");
            expect(x.message).not.toBe("");
            expect(x.fix).toBe(RULES[x.rule as keyof typeof RULES].fix);
        }
        expect(formatViolations("a.ts", v)[0]).toMatch(/^a\.ts:1 \[규칙 15\]/);
    });
    it("규칙 문서에 없는 종류와 빈 파일은 빈 배열이다", () => {
        expect(check("a.png", "// 가·나")).toEqual([]);
        expect(checkComments({ path: "a.ts", content: "" })).toEqual([]);
    });
});

describe("외국어 곡명 원문과 파일 머리 지시어 예외", () => {
    const title = "// 幻想即興曲 47마디에서 쉽니다.";
    it("곡명 경로의 일본어와 한자 줄은 규칙 17을 면제한다", () => {
        expect(check("lib/chart-pattern/a.ts", title)).toEqual([]);
        expect(check("lib/music/unlock-condition.ts", title)).toEqual([]);
        expect(check("tests/a.test.ts", title)).toEqual([]);
    });
    it("다른 경로는 같은 줄도 잡는다", () => {
        expect(rulesOf("features/home/a.ts", title)).toEqual(["17"]);
    });
    it("같은 줄의 다른 키보드 밖 문자와 다른 위반은 그대로 잡는다", () => {
        expect(
            rulesOf("lib/chart-pattern/a.ts", "// 幻想即興曲 ✓ 입니다.")
        ).toEqual(["17"]);
        expect(
            rulesOf("lib/chart-pattern/a.ts", "// 幻想即興曲 — 입니다.")
        ).toEqual(["14"]);
    });
    it("일본어가 없는 줄은 곡명 경로에서도 잡는다", () => {
        expect(
            rulesOf("lib/chart-pattern/a.ts", "// 값은 ≥ 3 입니다.")
        ).toEqual(["17"]);
    });
    it("파일 머리의 이유 있는 eslint-disable 은 7b에서 뺀다", () => {
        const head =
            "/* eslint-disable @next/next/no-img-element -- 직접 만든 srcSet을 씁니다. */";
        expect(check("a.tsx", head, "x();")).toEqual([]);
        expect(check("a.tsx", '"use client";', "", head, "x();")).toEqual([]);
    });
    it("이유가 없거나 코드 뒤에 오는 eslint-disable 은 7b로 잡는다", () => {
        expect(rulesOf("a.tsx", "/* eslint-disable */", "x();")).toEqual([
            "7b",
        ]);
        expect(
            rulesOf(
                "a.tsx",
                "x();",
                "/* eslint-disable no-console -- 이유가 있습니다. */"
            )
        ).toEqual(["7b"]);
    });
});
