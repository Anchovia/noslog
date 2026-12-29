import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import postcss from "postcss";
import { compile } from "tailwindcss";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import {
    colorConstantFiles,
    inspectTsxTokens,
    reachableTsxFiles,
} from "../tooling/design/tsx-tokens.mjs";

const tokens = new Set([
    "--nl-spacing-4",
    "--nl-content-primary",
    "--nl-difficulty-hard",
]);
const inspect = (source: string) =>
    inspectTsxTokens("fixture.tsx", source, tokens);

const readSources = (files: string[]) =>
    files.map((file) => ({ file, source: readFileSync(file, "utf8") }));

// 공개 TSX는 관리자 밖 라우트(app/에서 /admin 제외)가 import로 닿는 모든 TSX와 TS(선언, 테스트, 스토리 제외)입니다. 관리자만 쓰는 부품은 저절로 빠집니다.
// 관리자와 채보 에디터(admin, editor 경로)는 아래 관리자 검사가 같은 방식으로 봅니다. 공개 채보 뷰어(chart-pattern)는 공개 쪽에서 봅니다.
const publicSources = readSources(
    reachableTsxFiles(resolve("."), {
        excludedRoutes: /^app\/admin(?:\/|$)/,
    }).filter((path) => !/(?:^|\/)(?:admin|editor)(?:\/|$)/.test(path))
);

function checkTokens(
    sources: ReturnType<typeof readSources>,
    allowed: { file: string; match: string; reason: string }[]
) {
    const styles = readdirSync("app/styles", { recursive: true })
        .map(String)
        .filter((file) => file.endsWith(".css"))
        .map((file) => readFileSync(join("app/styles", file), "utf8"))
        .join("\n");
    const declared = new Set(
        [...styles.matchAll(/(--nl-[\w-]+)\s*:/g)].map((match) => match[1])
    );
    // 차트 크기처럼 부품이 가진 커스텀 속성은 style 객체에 선언해도 됩니다.
    for (const { source } of sources)
        for (const match of source.matchAll(/["'](--nl-[\w-]+)["']\s*:/g))
            declared.add(match[1]);
    const violations = sources.flatMap(({ file, source }) =>
        inspectTsxTokens(file, source, declared, {
            allowColorLiterals: colorConstantFiles.has(file),
        })
    );
    const matches = (violation: string, entry: (typeof allowed)[number]) =>
        violation.startsWith(`${entry.file}:`) &&
        violation.includes(entry.match);
    return {
        rejected: violations.filter(
            (violation) => !allowed.some((entry) => matches(violation, entry))
        ),
        unused: allowed.filter(
            (entry) =>
                !violations.some((violation) => matches(violation, entry))
        ),
    };
}

describe("TSX design token checks", () => {
    it("rejects misspelled token references, including fallbacks", () => {
        expect(
            inspect(
                '<div style={{ color: "var(--nl-contnet-primary, red)" }} />'
            )
        ).toEqual(["fixture.tsx:1: unknown token --nl-contnet-primary"]);
    });
    it("accepts known tokens and declared dynamic token families", () => {
        expect(
            inspect(
                '<div style={{ padding: "var(--nl-spacing-4)", color: `var(--nl-difficulty-${difficulty})` }} />'
            )
        ).toEqual([]);
        expect(
            inspect(
                "<div style={{ color: `var(--nl-unknown-${level})` }} />"
            )[0]
        ).toContain("unknown token --nl-unknown-");
    });
    it("rejects literal appearance values through local constants and spreads", () => {
        const violations = inspect(
            'const spacing = { padding: 8 }; const style = { ...spacing, fontSize: "14px", color: "#ffffff" }; <div style={style} />'
        );
        expect(violations).toHaveLength(3);
        expect(violations.join("\n")).toContain(
            "padding must use a shared token"
        );
    });
    it("checks both conditional branches and arbitrary utility values", () => {
        expect(
            inspect(
                '<div style={open ? { gap: 8 } : { margin: "1rem" }} className="bg-[#fff] rounded-[6px]" />'
            )
        ).toHaveLength(4);
    });
    it("checks literal values inside property branches and negative lengths", () => {
        expect(
            inspect("<div style={{ marginTop: -4, gap: open ? 8 : 0 }} />")
        ).toHaveLength(2);
    });

    it("allows zero, computed geometry, data colors and caller-provided styles", () => {
        expect(
            inspect(
                '<div style={{ margin: 0, width: `${progress}%`, height: pixels, left: point.x, backgroundPosition: "center", borderStyle: "solid", clipPath: "url(#abc)", color: item.color, gap: computedGap, padding: "calc(var(--nl-spacing-4) * 2)", ...style }} />'
            )
        ).toEqual([]);
    });

    // Tailwind는 nl 별칭만 허용합니다. 기본 스케일과 임의값은 금지하고 0과 키워드 값은 허용합니다(가이드 1절)
    it("rejects Tailwind default scales and arbitrary values in class names", () => {
        expect(
            inspect(
                '<div className="p-3 md:gap-2 -mt-4 rounded-md text-sm font-bold z-10 shadow-lg opacity-50 size-4 border w-[13px]" />'
            )
        ).toHaveLength(12);
        expect(
            inspect(
                'const iconClass = "size-4"; <Icon className={cn("h-11", open && "leading-tight")} />'
            )
        ).toHaveLength(3);
    });
    it("takes floating overlay offsets from the shared constant", () => {
        expect(
            inspect(
                "<Content sideOffset={8} collisionPadding={16} alignOffset={overlayPosition.sideOffset} />"
            )
        ).toHaveLength(2);
    });
    it("allows nl aliases, zero, keywords, fractions and non-class strings", () => {
        expect(
            inspect(
                '<div className={cn("gap-nl-16 p-0 m-0 w-full min-w-0 size-full left-1/2 rounded-nl-control opacity-0 z-auto shrink-0 flex-1 grid-cols-2 nl-body data-[state=open]:px-nl-24 aria-selected:text-nl-content", open && "rounded-none")} data-rank="top-10" />'
            )
        ).toEqual([]);
    });
    // 폭 단계는 CSS media query(672, 1056)로만 쓰고 색은 nl 별칭만 씁니다. 변형 앞부분도 봅니다.
    it("rejects breakpoint variants and Tailwind palette colors", () => {
        expect(
            inspect(
                '<div className="md:px-nl-24 min-[672px]:gap-nl-8 max-sm:hidden bg-red-400/10 text-cyan-200 hover:border-white" />'
            )
        ).toHaveLength(6);
    });
    // 캔버스와 Pixi 색은 정본 상수 파일에서만 숫자로 쓰고 CSS 변수는 nl 토큰 이름만 씁니다.
    it("rejects color literals outside shared constants and non-nl CSS variables", () => {
        const source =
            'const PALETTE = { ink: "#ededed" }; context.fillStyle = "#fff"; graphics.fill({ color: 0x1c2029 }); style.getPropertyValue("--color-bg"); element.style.setProperty("--nl-spacing-4", value); const text = "var(--color-text)";';
        expect(inspectTsxTokens("fixture.ts", source, tokens)).toHaveLength(5);
        expect(
            inspectTsxTokens("fixture.ts", source, tokens, {
                allowColorLiterals: true,
            })
        ).toHaveLength(2);
    });

    it("keeps public TSX token references and literal appearance values consistent", () => {
        // 고정 크기 이미지(Satori로 만드는 프로필 카드와 공유 미리보기)는 CSS 토큰을 못 읽는 별도 계약입니다.
        const sources = publicSources.filter(
            ({ file }) =>
                file !== "features/profile/components/profile-card-image.tsx" &&
                file !== "lib/metadata/brand-image.tsx"
        );
        // 예전 폴더 목록에서 빠졌던 공개 부품 폴더도 들어오는지 확인합니다(components/profile의 아바타는 관리자 헤더만 써서 빠집니다).
        for (const folder of [
            "components/ui/",
            "components/layout/",
            "components/music/",
            "components/i18n/",
            "components/providers/",
            "components/chart-pattern/",
        ])
            expect(sources.some(({ file }) => file.startsWith(folder))).toBe(
                true
            );
        // 토큰으로 옮길 수 없는 자리만 이유와 함께 적습니다.
        const { rejected, unused } = checkTokens(sources, [
            {
                file: "app/layout.tsx",
                match: 'color literal "#000000"',
                reason: "주소창 theme-color 메타 값은 CSS 밖이라 변수를 못 읽는다(surface/canvas 다크 값)",
            },
            {
                file: "app/manifest.ts",
                match: 'color literal "#000000"',
                reason: "manifest 바탕 · 테마 색은 JSON 이라 변수를 못 읽는다(surface/canvas 다크 값)",
            },
        ]);
        expect(rejected).toEqual([]);
        expect(unused).toEqual([]);
        // 650개 남짓(TSX와 TS)을 파싱합니다. 전체 테스트와 함께 돌면 5초를 넘길 때가 있습니다.
    }, 30_000);

    // 올림 면은 제 면 위에 6%를 겹쳐 그립니다. 면 색을 바꾸는 hover:bg-* 대신 공용 nl-hover-layer(hover)를 씁니다.
    // 관리자와 에디터와 채보 뷰어까지 모든 TSX를 봅니다.
    it("paints hover surfaces with the shared state layer, not a swapped background", () => {
        const offenders: string[] = [];
        function walk(directory: string) {
            for (const entry of readdirSync(directory, {
                withFileTypes: true,
            })) {
                const path = join(directory, entry.name);
                if (entry.isDirectory()) walk(path);
                else if (path.endsWith(".tsx"))
                    readFileSync(path, "utf8")
                        .split("\n")
                        .forEach((line, index) => {
                            if (/(?:^|[\s"'`:])hover:bg-/.test(line))
                                offenders.push(`${path}:${index + 1}`);
                        });
            }
        }
        ["app", "features", "components", "lib"].forEach(walk);
        expect(offenders).toEqual([]);
    });
});

// 관리자와 채보 에디터도 공개 화면과 같은 검사를 받습니다. Tailwind는 nl 별칭만 쓰고 기본 스케일, 임의값, 중단점, 색 팔레트, 옛 이름은 금지하며,
// 캔버스 색은 정본 상수 파일에서만 씁니다. 대상은 /admin 라우트가 import로 닿는 모든 TSX와 TS(관리자 전용 부품, 채보 에디터, 에디터 옛 셸을 포함합니다).
describe("관리자 · 채보 에디터 TSX 토큰", () => {
    it("관리자 경로가 닿는 TSX 가 토큰 · nl 별칭만 쓴다", () => {
        const files = reachableTsxFiles(resolve("."), {
            routes: "app/admin",
            excludedRoutes: /^$/,
        }).filter(
            (path) =>
                !path.endsWith(".stories.tsx") &&
                // 공개 채보 뷰어(미리보기가 씁니다)는 공개 화면 검사 쪽 계약입니다.
                !path.startsWith("components/chart-pattern/")
        );
        // 관리자 화면, 에디터, 관리자 전용 기능 부품이 실제로 들어오는지 확인합니다.
        for (const path of [
            "app/admin/syncs/page.tsx",
            "components/admin/chart-pattern/chartTimingEditor.tsx",
            "components/layout/header-navigation.tsx",
            "features/tiers/components/tier-board.tsx",
            "features/arcades/components/arcade-form.tsx",
        ])
            expect(files).toContain(path);
        // 토큰으로 옮기면 모양이 바뀌는 자리만 이유와 함께 적습니다.
        const { rejected, unused } = checkTokens(readSources(files), [
            {
                file: "features/music/components/admin/music-translation-coverage.tsx",
                match: "Tailwind breakpoint sm:",
                reason: "관리자 번역 현황 두 열 — 640 기준이라 NosLog 폭(672)으로 옮기면 640–671 모양이 바뀐다. 관리자 화면은 파운데이션 값에 맞추려고 모양을 바꾸지 않는다",
            },
        ]);
        expect(rejected).toEqual([]);
        expect(unused).toEqual([]);
    }, 30_000);
});

describe("NosLog Tailwind aliases", () => {
    it("compiles aliases without changing default utility names or approved typography", async () => {
        const aliases = readFileSync(
            resolve("app/styles/tailwind-theme.css"),
            "utf8"
        );
        const theme = readFileSync(
            resolve("node_modules/tailwindcss/theme.css"),
            "utf8"
        );
        const compiler = await compile(
            `${theme}\n@tailwind utilities;\n${aliases}`
        );
        const css = postcss.parse(
            compiler.build([
                "gap-16",
                "gap-nl-16",
                "bg-nl-canvas",
                "h-nl-control",
                "rounded-nl-control",
            ])
        );
        const declarations = new Map<string, Record<string, string>>();
        css.walkRules((rule) => {
            const values: Record<string, string> = {};
            rule.walkDecls((decl) => {
                values[decl.prop] = decl.value;
            });
            declarations.set(rule.selector, values);
        });
        expect(declarations.get(".gap-16")?.gap).toBe(
            "calc(var(--spacing) * 16)"
        );
        expect(declarations.get(".gap-nl-16")?.gap).toBe(
            "var(--nl-spacing-16)"
        );
        expect(declarations.get(".bg-nl-canvas")?.["background-color"]).toBe(
            "var(--nl-surface-canvas)"
        );
        expect(declarations.get(".h-nl-control")?.height).toBe(
            "var(--nl-control-height)"
        );
        expect(declarations.get(".rounded-nl-control")?.["border-radius"]).toBe(
            "var(--nl-radius-control)"
        );
        expect(aliases).not.toMatch(/--(?:text|font-weight)-/);
    });
});

// 부품 제목 색은 components 레이어에 둡니다. 레이어 밖이면 함께 붙인 Tailwind 색(관리자 동기화 요약, 난이도 이름)을 덮습니다.
// 레이어 안으로 옮기면 Tailwind 색 클래스가 제목 색을 이기므로, 공개 화면에서는 제목에 색 클래스를 겹치지 않아야 content/strong이 그대로입니다.
describe("부품 제목 색과 Tailwind 색 유틸리티", () => {
    it("제목 색은 utilities 보다 앞선 components 레이어 안에서 content/strong 이다", () => {
        const tokens = postcss.parse(
            readFileSync(resolve("app/styles/typography.css"), "utf8")
        );
        const colors: { layer: string | null; value: string }[] = [];
        tokens.walkRules(".noslog-ui .nl-component-title", (rule) => {
            rule.walkDecls("color", (decl) => {
                const parent = rule.parent;
                colors.push({
                    layer:
                        parent?.type === "atrule" &&
                        (parent as postcss.AtRule).name === "layer"
                            ? (parent as postcss.AtRule).params
                            : null,
                    value: decl.value,
                });
            });
        });
        expect(colors).toEqual([
            { layer: "components", value: "var(--nl-content-strong)" },
        ]);
        expect(
            readFileSync(resolve("node_modules/tailwindcss/index.css"), "utf8")
        ).toMatch(/^@layer theme, base, components, utilities;/);
    });

    it("공개 화면 TSX 는 nl-component-title 에 text-nl-* 색을 겹치지 않는다", () => {
        const sources = publicSources.filter(({ file }) =>
            file.endsWith(".tsx")
        );
        expect(sources.map(({ file }) => file)).toContain(
            "components/ui/modal-dialog.tsx"
        );
        const overlaps: string[] = [];
        for (const { file, source: text } of sources) {
            const source = ts.createSourceFile(
                file,
                text,
                ts.ScriptTarget.Latest,
                true,
                ts.ScriptKind.TSX
            );
            (function visit(node: ts.Node) {
                if (
                    ts.isJsxAttribute(node) &&
                    node.name.getText(source) === "className" &&
                    node.initializer
                ) {
                    const text = node.initializer.getText(source);
                    if (
                        text.includes("nl-component-title") &&
                        /\btext-nl-[\w-]+/.test(text)
                    ) {
                        const { line } = source.getLineAndCharacterOfPosition(
                            node.getStart(source)
                        );
                        overlaps.push(`${file}:${line + 1}`);
                    }
                }
                ts.forEachChild(node, visit);
            })(source);
        }
        expect(overlaps).toEqual([]);
    }, 30_000);
});
