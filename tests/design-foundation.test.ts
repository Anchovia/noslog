import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

describe("NosLog design foundation", () => {
    const directory = resolve("app/styles");
    const files = readdirSync(directory, { recursive: true })
        .map(String)
        .filter((name) => name.endsWith(".css") && name !== "pretendard-jp.css")
        .sort();
    // 토큰 파일과 글자 클래스 파일은 값을 정하는 곳이라 토큰으로만 검사에서 뺍니다.
    const definesValues = (name: string) =>
        name.startsWith("tokens/") || name === "typography.css";
    const styles = files.map((name) =>
        readFileSync(resolve(directory, name), "utf8")
    );

    it("resolves every product token from the shared foundation", () => {
        const css = styles.join("\n");
        const declared = new Set(
            [...css.matchAll(/(--nl-[\w-]+):/g)].map((match) => match[1])
        );
        const missing = [...css.matchAll(/var\((--nl-[\w-]+)/g)]
            .map((match) => match[1])
            .filter((name) => !declared.has(name));
        expect([...new Set(missing)]).toEqual([]);
    });

    it("keeps all ordinary UI selectors out of the preserved viewer and admin scope", () => {
        const unscoped: string[] = [];
        styles.forEach((css) =>
            postcss.parse(css).walkRules((rule) => {
                if (
                    rule.parent?.type === "atrule" &&
                    /keyframes$/.test(rule.parent.name)
                )
                    return;
                rule.selectors.forEach((selector) => {
                    if (!selector.includes(".noslog-ui"))
                        unscoped.push(selector);
                });
            })
        );
        expect(unscoped).toEqual([]);
    });

    // 회색 단계는 역할 토큰만 가리킵니다. 화면과 부품 CSS는 역할 토큰으로만 씁니다.
    it("keeps gray steps behind the role tokens", () => {
        const direct = files.filter(
            (name, index) =>
                !name.startsWith("tokens/") &&
                /var\(--nl-gray-\d+/.test(styles[index])
        );
        expect(direct).toEqual([]);
    });

    // 선언만 있고 쓰는 곳이 없는 토큰을 막습니다. 이름을 조합해 쓰는 토큰만 이유와 함께 아래에 적습니다.
    it("declares no token that nothing references", () => {
        const composed = new Set([
            // 악곡 탐색 레벨 슬라이더가 `--nl-difficulty-${난이도}`로 부릅니다(discovery-filters.tsx).
            "--nl-difficulty-normal",
            "--nl-difficulty-real",
            // 서열표 내보내기 이미지가 weight(heading)와 weight(semibold)로 읽습니다(tier-export-image.ts).
            "--nl-type-weight-heading",
            "--nl-type-weight-semibold",
            // 공유 미리보기 이미지가 TOKEN_VALUES.typeSize[32]로 읽습니다(brand-image.tsx).
            "--nl-type-size-32",
            // SEED palette-gray 11단 가운데 역할이 가리키지 않는 한 단입니다(대응표 1절).
            "--nl-gray-900",
        ]);
        const sources = ["app", "features", "components", "lib"]
            .flatMap((root) =>
                readdirSync(root, { recursive: true })
                    .map(String)
                    .filter(
                        (name) =>
                            /\.(css|tsx?|mjs)$/.test(name) &&
                            !name.endsWith("pretendard-jp.css")
                    )
                    .map((name) => readFileSync(resolve(root, name), "utf8"))
            )
            .join("\n");
        const declared = new Set(
            files
                .flatMap((name, index) =>
                    name.startsWith("tokens/")
                        ? [...styles[index].matchAll(/(--nl-[\w-]+)\s*:/g)]
                        : []
                )
                .map((match) => match[1])
        );
        const unused = [...declared].filter(
            (name) =>
                !composed.has(name) &&
                !new RegExp(`${name}(?![\\w-])(?!\\s*:)`).test(sources)
        );
        expect(unused).toEqual([]);
        // 예외 목록에 쓰지 않는 이름이 남지 않게 합니다.
        expect([...composed].filter((name) => !declared.has(name))).toEqual([]);
    });

    // 움직임은 tokens/animations.css의 움직임 토큰만 씁니다. 시간과 곡선을 직접 쓰지 않습니다(가이드 움직임 절).
    it("takes every transition and animation timing from the motion tokens", () => {
        const raw: string[] = [];
        files.forEach((name, index) => {
            if (definesValues(name)) return;
            postcss.parse(styles[index]).walkDecls((decl) => {
                if (!/^(transition|animation)/.test(decl.prop)) return;
                const value = decl.value
                    .replace(/var\(--nl-[\w-]+\)/g, "")
                    .replace(/\b0s\b/g, "");
                if (
                    /\d(ms|s)\b|cubic-bezier|\b(ease|ease-in|ease-out|ease-in-out|linear|steps)\b/.test(
                        value
                    )
                )
                    raw.push(`${name}: ${decl.prop}: ${decl.value}`);
            });
        });
        expect(raw).toEqual([]);
    });

    // 간격, 모서리, 색, 글자 크기와 층, 굵기, 줄 높이, 선 두께는 토큰으로만 씁니다(가이드 간격, 모서리, 높이, 아이콘 절).
    // 계산식(calc 등) 안의 크기 숫자와 폭, 높이는 보지 않습니다. 관리자 화면(admin.css)도 같은 검사를 받습니다.
    // 토큰으로 옮기면 모양이 바뀌는 값만 아래 예외에 이유와 함께 적습니다. 새 예외는 결정이 난 뒤에만 더합니다.
    describe("takes appearance values from tokens", () => {
        const allowed = new Set([
            // 랭킹 행 명판은 이름 글줄(20)에 맞춘 상자 여백 2와 6을 씁니다.
            "global-rankings.css: padding: var(--nl-spacing-2) 6px",
            // 빙고 미니 판 칸(6)과 범례 네모(12)는 모서리 토큰 4가 크기에 비해 커서 예외입니다.
            "bingos.css: border-radius: 1px",
            "bingos.css: border-radius: 2px",
            // 지도 핀 그림자는 지도 타일 위라 면 토큰과 무관한 검정을 씁니다.
            "arcades.css: filter: drop-shadow(0 1px 2px rgb(0 0 0 / 40%))",
        ]);
        // 안쪽부터 지웁니다. 이름 없는 괄호는 계산식 안의 묶음입니다.
        const functionCall =
            /(?:\b(?:var|calc|min|max|clamp)|(?<![\w-]))\([^()]*\)/g;
        function literals(check: (prop: string, bare: string) => boolean) {
            const raw: string[] = [];
            files.forEach((name, index) => {
                if (definesValues(name)) return;
                postcss.parse(styles[index]).walkDecls((decl) => {
                    if (decl.prop.startsWith("--")) return;
                    let bare = decl.value;
                    for (let previous = ""; previous !== bare;) {
                        previous = bare;
                        bare = bare.replace(functionCall, "");
                    }
                    const entry = `${name}: ${decl.prop}: ${decl.value.replace(/\s+/g, " ")}`;
                    if (check(decl.prop, bare) && !allowed.has(entry))
                        raw.push(entry);
                });
            });
            return raw;
        }
        const pixels = (value: string) =>
            (value.match(/-?\d*\.?\d+px/g) ?? []).some(
                (length) => parseFloat(length) !== 0
            );

        it("spacing", () => {
            expect(
                literals(
                    (prop, bare) =>
                        /^(gap|row-gap|column-gap|padding|margin)(-|$)/.test(
                            prop
                        ) && pixels(bare)
                )
            ).toEqual([]);
        });
        it("radius", () => {
            expect(
                literals(
                    (prop, bare) =>
                        /^border(-.+)?-radius$/.test(prop) && pixels(bare)
                )
            ).toEqual([]);
        });
        // 마스크의 #000은 색이 아니라 가림 값이라 뺍니다.
        it("color", () => {
            expect(
                literals(
                    (prop, bare) =>
                        !/mask/.test(prop) &&
                        /#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(/i.test(bare)
                )
            ).toEqual([]);
        });
        it("font size", () => {
            expect(
                literals((prop, bare) => prop === "font-size" && pixels(bare))
            ).toEqual([]);
        });
        // 토큰과 공용 부품으로만 씁니다(가이드 1절). 층, 굵기, 줄 높이, 선 두께, 헤더 높이도 숫자로 쓰지 않습니다
        // 층은 전역이면 --nl-layer-*를 쓰고, 부품 안쪽 쌓기는 calc(var(--nl-layer-above) + n)을 씁니다(아래로는 * -1).
        it("layer", () => {
            expect(
                literals(
                    (prop, bare) =>
                        prop === "z-index" &&
                        /-?\d/.test(bare) &&
                        !/^0$/.test(bare.trim())
                )
            ).toEqual([]);
        });
        it("font weight", () => {
            expect(
                literals(
                    (prop, bare) =>
                        prop === "font-weight" &&
                        /\d|\b(?:bold|bolder|lighter)\b/.test(bare)
                )
            ).toEqual([]);
        });
        it("line height", () => {
            expect(
                literals((prop, bare) => prop === "line-height" && pixels(bare))
            ).toEqual([]);
        });
        // 선 두께는 --nl-stroke-default와 -strong(outline-offset 포함, 가이드 선 두께)을 씁니다.
        it("stroke width", () => {
            expect(
                literals(
                    (prop, bare) =>
                        /^(?:border|outline)(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-width|-offset)?$/.test(
                            prop
                        ) && pixels(bare)
                )
            ).toEqual([]);
        });
        // 헤더 높이(1055 이하 56, 1056 이상 64)를 숫자로 다시 쓰지 않습니다. 높이 64는 자켓, 배지 같은 부품 크기와 겹쳐서
        // 헤더 아래에 붙이는 top에서만 잡습니다.
        it("header height", () => {
            expect(
                literals(
                    (prop, bare) =>
                        (/^(?:min-|max-)?height$/.test(prop) &&
                            /(?:^|[^\d.])(?:56|60)px/.test(bare)) ||
                        (prop === "top" &&
                            /(?:^|[^\d.])(?:56|60|64)px/.test(bare))
                )
            ).toEqual([]);
        });
    });

    // 세로 폼 칸 사이는 공용 24 하나입니다. 투표 만들기 창과 그 자세히 안은 제 간격을 두지 않아 공용 규칙을 받습니다.
    it("lets the poll builder take the shared form field gap", () => {
        const sharedGap: string[] = [];
        const builderGaps: string[] = [];
        files.forEach((name, index) => {
            postcss.parse(styles[index]).walkRules((rule) => {
                rule.walkDecls(/^(gap|row-gap)$/, (decl) => {
                    if (
                        rule.selector ===
                        ".noslog-ui :has(> .nl-field + .nl-field)"
                    )
                        sharedGap.push(decl.value);
                    if (/\.nl-poll-builder(\s|$)/.test(rule.selector))
                        builderGaps.push(
                            `${name}: ${rule.selector}: ${decl.value}`
                        );
                });
            });
        });
        expect(sharedGap).toEqual(["var(--nl-spacing-24)"]);
        expect(builderGaps).toEqual([]);
    });

    // 올림은 포인터 장치에서만 씁니다(가이드 포커스와 상태 절). :not(:hover)로 평소 색을 정하는 규칙만 밖에 둡니다.
    it("keeps every hover rule inside @media (hover: hover)", () => {
        const outside: string[] = [];
        files.forEach((name, index) => {
            postcss.parse(styles[index]).walkRules((rule) => {
                const hover = rule.selectors.filter(
                    (selector) =>
                        /:hover/.test(
                            selector.replace(/:not\(\s*:hover\s*\)/g, "")
                        ) && !/:is\(:hover, :active\)/.test(selector)
                );
                if (!hover.length) return;
                let parent: postcss.Node | undefined = rule.parent;
                for (; parent; parent = parent.parent)
                    if (
                        parent.type === "atrule" &&
                        /hover:\s*hover/.test((parent as postcss.AtRule).params)
                    )
                        return;
                outside.push(`${name}: ${hover.join(", ")}`);
            });
        });
        expect(outside).toEqual([]);
    });

    it("mounts the shared navigation progress in both application shells", () => {
        const appShell = readFileSync(
            resolve("components/layout/app-shell.tsx"),
            "utf8"
        );
        const adminShell = readFileSync(
            resolve("components/admin/admin-shell.tsx"),
            "utf8"
        );

        expect(appShell).toContain("<NavigationProgress />");
        expect(adminShell).toContain("<NavigationProgress />");
        expect(adminShell).toContain("<Suspense fallback={null}>");
    });

    it("ships the official versioned Pretendard JP dynamic subset with its license", () => {
        const fontDirectory = resolve("public/fonts/pretendard-jp/1.3.9");
        const manifest = JSON.parse(
            readFileSync(resolve(fontDirectory, "manifest.json"), "utf8")
        ) as {
            version: string;
            delivery: string;
            cssSource: string;
            licenseSha256: string;
            files: { filename: string; sha256: string }[];
        };
        expect(manifest.version).toBe("1.3.9");
        // 화면은 저작권자가 배포한 분할판을 쓰고, 한 파일 원본은 북마클릿 오버레이용으로 남깁니다.
        expect(manifest.delivery).toBe("dynamic-subset");
        expect(manifest.cssSource).toContain(
            "orioncactus/pretendard/v1.3.9/dist/web/variable/pretendardvariable-jp-dynamic-subset.css"
        );
        expect(manifest.files[0].filename).toBe("PretendardJPVariable.woff2");
        const subsetFiles = manifest.files
            .slice(1)
            .map((file) => file.filename);
        expect(subsetFiles.length).toBeGreaterThan(100);
        expect(
            subsetFiles.every((name) =>
                /^dynamic-subset\/PretendardJPVariable\.subset\.\d+\.woff2$/.test(
                    name
                )
            )
        ).toBe(true);
        expect(
            readdirSync(fontDirectory).filter((name) => name.endsWith(".woff2"))
        ).toEqual(["PretendardJPVariable.woff2"]);
        expect(
            readdirSync(resolve(fontDirectory, "dynamic-subset")).length
        ).toBe(subsetFiles.length);
        const fontCss = postcss.parse(
            readFileSync(resolve(directory, "pretendard-jp.css"), "utf8")
        );
        const faces: postcss.AtRule[] = [];
        fontCss.walkAtRules("font-face", (face) => {
            faces.push(face);
        });
        expect(faces).toHaveLength(subsetFiles.length);
        for (const face of faces) {
            const descriptors: Record<string, string> = {};
            face.walkDecls((declaration) => {
                descriptors[declaration.prop] = declaration.value;
            });
            expect(descriptors["font-family"]).toBe('"Pretendard JP Variable"');
            expect(descriptors.src).toMatch(
                /\/fonts\/pretendard-jp\/1\.3\.9\/dynamic-subset\/PretendardJPVariable\.subset\.\d+\.woff2/
            );
            expect(descriptors["font-weight"]).toBe("45 920");
            expect(descriptors["font-display"]).toBe("swap");
            expect(descriptors).toHaveProperty("unicode-range");
        }
        expect(
            readFileSync(resolve(fontDirectory, "LICENSE"), "utf8")
        ).toContain("SIL OPEN FONT LICENSE");
        expect(
            readFileSync(resolve(fontDirectory, "LICENSE"), "utf8")
        ).toContain("Reserved Font Name Pretendard JP.");
        expect(
            createHash("sha256")
                .update(readFileSync(resolve(fontDirectory, "LICENSE")))
                .digest("hex")
        ).toBe(manifest.licenseSha256);
        for (const file of manifest.files) {
            expect(
                createHash("sha256")
                    .update(readFileSync(resolve(fontDirectory, file.filename)))
                    .digest("hex")
            ).toBe(file.sha256);
        }
    });
});
