import { expect, test } from "@playwright/test";
import { reviewThemes } from "./helpers";
import { chooseTierList, prepare } from "./tier-browser-helpers";

test("list rows keep 48 jackets, the goal outline and the contribution", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    await page.getByRole("radio", { name: "목록", exact: true }).click();
    await expect(page).toHaveURL(/view=list/);
    await expect(page.locator(".nl-tier-card")).toHaveCount(0);
    // 이 표(S)를 달성한 FC 라 자켓 테두리는 초록이고 기준 색 그라데이션을 씁니다.
    const fc = page
        .locator('.nl-tier-row:has([data-achievement="goal-fc"])')
        .first();
    await expect(fc).toBeVisible();
    const row = await fc.boundingBox();
    expect(row!.height).toBeCloseTo(64, 0);
    const jacket = await fc.locator(".nl-tier-row__jacket").boundingBox();
    expect(jacket!.width).toBeCloseTo(48, 0);
    expect(jacket!.height).toBeCloseTo(48, 0);
    await expect(fc).toContainText("Expert 12");
    await expect(fc).toContainText("975,422");
    // 키 포커스 면은 올림과 같이 좌우 12 를 넓힌 면이고, 선은 그 면의 안쪽 -2, 모서리 8 입니다(줄 상자에는 긋지 않습니다)
    await fc.focus();
    // 마우스로 보기를 바꾼 뒤라 키보드로 한 칸 갔다 돌아와야 :focus-visible이 됩니다.
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(fc).toBeFocused();
    const focus = await fc.evaluate((element) => {
        const row = getComputedStyle(element);
        const face = getComputedStyle(element, "::before");
        return {
            visible: element.matches(":focus-visible"),
            rowOutline: row.outlineStyle,
            faceOutline: [
                face.outlineStyle,
                face.outlineWidth,
                face.outlineOffset,
            ],
            faceRadius: face.borderTopLeftRadius,
            faceFill: face.backgroundImage !== "none",
            faceInset: [face.left, face.right],
        };
    });
    expect(focus).toEqual({
        visible: true,
        rowOutline: "none",
        faceOutline: ["solid", "2px", "-2px"],
        faceRadius: "8px",
        faceFill: false,
        faceInset: ["-12px", "-12px"],
    });
    await expect(fc).toContainText("공식 Grd +0.42");
    // 공식 Grd가 없을 때만 NosLog 레이팅을 한 줄에 하나씩 보여 줍니다.
    await expect(fc).not.toContainText("NosLog 레이팅");
    const link = new URL(
        (await fc.getAttribute("href"))!,
        "http://localhost:3000"
    );
    expect(Object.fromEntries(link.searchParams)).toMatchObject({
        tab: "tier",
        source: "tiers",
        mode: "basic",
        goal: "s",
    });
    expect(link.searchParams.get("returnTo")).toContain("view=list");
});

test("all four tier lists update the link context and guide without removing the filters", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    for (const goal of ["s", "990k", "pianist"]) {
        await chooseTierList(
            page,
            {
                s: "S 서열표",
                "990k": "990k 서열표",
                pianist: "Pianist 서열표",
            }[goal]!
        );
        await expect(page.locator(".nl-tier-card").first()).toHaveAttribute(
            "href",
            new RegExp(`mode=basic&goal=${goal}`)
        );
        await expect(
            page.getByRole("button", { name: "필터", exact: true })
        ).toBeVisible();
    }
    // Recital은 서열표가 하나뿐입니다. 같은 스위처의 Recital 묶음에서 고릅니다.
    await chooseTierList(page, "Recital 서열표", async () => {
        await expect(
            page.getByRole("group", { name: "Recital", exact: true })
        ).toBeVisible();
    });
    await expect(
        page.getByRole("combobox", { name: "서열표 선택", exact: true })
    ).toHaveText("Recital 서열표");
    await expect(page.locator(".nl-tier-card").first()).toHaveAttribute(
        "href",
        /mode=recital&goal=pianist/
    );
    await expect(
        page.getByRole("button", { name: "필터", exact: true })
    ).toBeVisible();
    await page
        .getByRole("button", { name: "Recital 서열표 안내", exact: true })
        .click();
    await expect(
        page.getByText("Recital Pianist · 1곡 기준", { exact: true })
    ).toBeVisible();
    // 운영자 설명은 한국어 데이터 글이라 화면 언어와 상관없이 한국어 줄바꿈을 씁니다.
    await expect(
        page
            .locator(".nl-tier-guide")
            .getByText("Basic 모드에서 S 달성을 목표로 하는 통합 서열표", {
                exact: true,
            })
    ).toHaveAttribute("lang", "ko");
    await expect(page.locator(".nl-tier-weight")).toBeVisible();
});

// 넓은 폭 구간 목록은 컨트롤 높이 32 x 11줄이고, 발 없는 안내 창은 본문 아래도 32 입니다.
test("wide band list keeps whole rows and the footless guide closes at 32", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await prepare(page);
    // 넓은 폭 레일의 그룹은 닫혀 시작하니 열고 나면 구간 목록은 스크롤 없이 줄 수 x 32 로 전부 보입니다.
    await page
        .getByRole("button", { name: "서열표 구간", exact: true })
        .click();
    const bandOptions = page.locator(".nl-tier-band-options");
    await expect(bandOptions.getByRole("checkbox").first()).toBeVisible();
    const optionCount = await bandOptions.getByRole("checkbox").count();
    expect(optionCount).toBeGreaterThan(0);
    await expect(bandOptions).toHaveCSS("height", `${optionCount * 32}px`);
    await page
        .getByRole("button", { name: "S 서열표 안내", exact: true })
        .click();
    const guide = page.getByRole("dialog", { name: "S 서열표 안내" });
    const body = guide.locator(".nl-dialog__body");
    await expect(body).toHaveCSS("padding-bottom", "32px");
    await expect(guide.locator(".nl-dialog__footer")).toHaveCount(0);
});

test("calculation guidance preserves chart geometry and keyboard access to exact values", async ({
    page,
}, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    await chooseTierList(page, "Pianist 서열표");
    await page
        .getByRole("button", { name: "Pianist 서열표 안내", exact: true })
        .click();
    const chart = page.locator(".nl-tier-weight");
    await expect(chart).toBeVisible();
    await expect(chart.locator(".nl-line-chart__y > span")).toHaveCount(5);
    await expect(chart.locator("table tbody tr")).toHaveCount(136);
    await expect(chart.locator(".sr-only > table")).toHaveCount(1);
    const focus = chart.locator('.nl-line-chart__target[tabindex="0"]');
    await focus.focus();
    await focus.press("Home");
    await expect(chart.getByRole("tooltip")).toContainText("1.0");
    await page.keyboard.press("End");
    await expect(chart.getByRole("tooltip")).toContainText("14.5");
    // 대화상자가 커진 채로 나타나는 움직임(1.3, 1)이 끝난 뒤 크기를 잽니다.
    await chart.evaluate((element) =>
        Promise.all(
            (element.closest('[role="dialog"]')?.getAnimations() ?? []).map(
                (animation) => animation.finished
            )
        )
    );
    expect((await chart.boundingBox())!.height).toBeLessThan(500);
    await page.screenshot({
        path: testInfo.outputPath("tier-guide.png"),
        fullPage: true,
    });
});

test("Back restores a list band scan and its practical scroll position", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    await page.getByRole("radio", { name: "목록", exact: true }).click();
    const dense = page.getByRole("region", { name: "14.3", exact: true });
    await dense.scrollIntoViewIfNeeded();
    const card = dense.locator("a.nl-tier-row").last();
    await card.scrollIntoViewIfNeeded();
    const url = page.url();
    const scroll = await page.evaluate(() => window.scrollY);
    await card.click();
    await expect(page).toHaveURL(/\/music\/.*tab=tier.*mode=basic.*goal=s/);
    await expect(page.locator(".nl-community-panel")).toBeVisible();
    // 투표와 평균이 없는 범위는 펼치지 않는 보통 줄이라(community-tier-votes.tsx) 고른 범위 줄만 확인합니다.
    await expect(
        page.locator(".nl-vote-row").filter({ hasText: "Basic · S" })
    ).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(url);
    await expect(
        page.getByRole("radio", { name: "목록", exact: true })
    ).toBeChecked();
    await expect(dense.locator("a.nl-tier-row")).toHaveCount(15);
    await expect
        .poll(async () =>
            Math.abs((await page.evaluate(() => window.scrollY)) - scroll)
        )
        .toBeLessThan(96);
});

test("song search narrows every band, keeps the filters and clears in place", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    const search = page.getByRole("searchbox", {
        name: "악곡 제목·아티스트 검색",
    });
    await search.fill("stulti 3-2");
    await expect(page).toHaveURL(/q=stulti\+3-2|q=stulti%203-2/);
    // 맞는 곡이 없는 구간은 숨깁니다.
    await expect(page.locator(".nl-tier-band")).toHaveCount(1);
    await expect(
        page.getByRole("region", { name: "14.3", exact: true })
    ).toBeVisible();
    await expect(page.locator(".nl-tier-card")).toHaveCount(1);
    await search.fill("zzqq");
    await expect(
        page.getByText("「zzqq」에 맞는 곡이 이 서열표에 없습니다.", {
            exact: true,
        })
    ).toBeVisible();
    await page
        // 검색창 안 x가 아니라 결과가 없는 상태의 보조 버튼을 누릅니다.
        .locator(".nl-tier-results .nl-button")
        .filter({ hasText: "검색어 지우기" })
        .click();
    await expect(page).not.toHaveURL(/q=/);
    await expect(search).toHaveValue("");
    await expect(page.locator(".nl-tier-band")).toHaveCount(3);
});

test("sorts songs inside each band and offers the score order only when signed in", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    const band = page.getByRole("region", { name: "14.3", exact: true });
    const firstTitle = () =>
        band.locator(".nl-tier-card").first().getAttribute("aria-label");
    const sort = page.locator(".nl-tier-scope .nl-filter-trigger");
    await expect(sort).toHaveAccessibleName("정렬: 서열표 순");
    await sort.click();
    await expect(page.getByRole("menuitemradio")).toHaveText([
        "서열표 순",
        "레벨 순",
        "일본어 읽기 순",
        "점수 낮은 순",
    ]);
    await page
        .getByRole("menuitemradio", { name: "점수 낮은 순", exact: true })
        .click();
    await expect(page).toHaveURL(/sort=score/);
    // 기록 없는 곡(5번째)이 구간 맨 앞에 오고 구간 순서는 그대로입니다.
    await expect.poll(firstTitle).toContain("LongOriginalTitleWithoutSpaces");
    await expect(page.locator(".nl-tier-band").first()).toHaveAccessibleName(
        "14.5"
    );
    await sort.click();
    await page
        .getByRole("menuitemradio", { name: "서열표 순", exact: true })
        .click();
    await expect(page).not.toHaveURL(/sort=/);
    await expect.poll(firstTitle).toContain("STULTI 3-1");

    await prepare(page, { guest: true });
    await sort.click();
    await expect(page.getByRole("menuitemradio")).toHaveText([
        "서열표 순",
        "레벨 순",
        "일본어 읽기 순",
    ]);
});

test("unachieved jackets turn grey and the jacket strip shows the official Grd", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    const band = page.getByRole("region", { name: "14.3", exact: true });
    // 목표 미달성(기록 없는 5번째)만 흑백이며, 자켓 그림에만 거는 필터입니다.
    await expect(band.locator(".nl-tier-card[data-unachieved]")).toHaveCount(1);
    const greyed = await band
        .locator(".nl-tier-card[data-unachieved]")
        .evaluate((card) => {
            const image = card.querySelector(".nl-jacket > img");
            return image ? getComputedStyle(image).filter : "grayscale(1)";
        });
    expect(greyed).toBe("grayscale(1)");
    // 띠 기본값은 공식 Grd 이고 목록 보기 기여와 같은 형식입니다.
    await expect(band.locator(".nl-tier-card__strip").first()).toHaveText(
        "+0.42"
    );
    await prepare(page, { guest: true });
    await expect(page.locator("[data-unachieved]")).toHaveCount(0);
    await expect(page.locator(".nl-tier-card__strip")).toHaveCount(0);
});

test("exports the current view as a JPEG and remembers the display options", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    // 제목 줄 오른쪽 점 세 개 메뉴로 이미지 내보내기를 엽니다.
    const more = page.getByRole("button", {
        name: "서열표 더보기",
        exact: true,
    });
    await more.click();
    await expect(page.getByRole("menuitem")).toHaveText([
        "이미지로 내보내기",
        "링크 복사",
        "S 서열표 안내",
    ]);
    await page.getByRole("menuitem", { name: "이미지로 내보내기" }).click();
    const dialog = page.getByRole("dialog", { name: "서열표 내보내기" });
    await expect(
        dialog.getByText("담기는 것 · S 서열표 · 3구간 18곡", { exact: true })
    ).toBeVisible();
    // 500곡 안이면 구간 목록은 접힌 채이고, 구간 고르기로 펼칩니다.
    const pick = dialog.getByRole("button", { name: "구간 고르기" });
    await expect(pick).toHaveAttribute("aria-expanded", "false");
    const preview = dialog.locator(".nl-tier-export__preview img");
    await expect(preview).toBeVisible({ timeout: 30_000 });
    const size = () =>
        preview.evaluate((image: HTMLImageElement) => [
            image.naturalWidth,
            image.naturalHeight,
        ]);
    const [width, compactHeight] = await size();
    expect(width).toBe(1200);
    // 폰에서는 전체 화면이고 이미지는 화면 폭 끝까지 차며 버튼 줄은 화면 아래에 고정됩니다.
    const frame = await dialog.boundingBox();
    expect([frame!.x, frame!.width]).toEqual([0, 390]);
    expect((await preview.boundingBox())!.width).toBe(390);
    const save = dialog.getByRole("button", {
        name: "이미지 저장",
        exact: true,
    });
    await expect(save).toBeInViewport();
    const names = dialog.getByRole("checkbox", {
        name: "곡 이름 표시",
        exact: true,
    });
    await expect(names).not.toBeChecked();
    await names.check();
    await expect
        .poll(async () => (await size())[1], { timeout: 30_000 })
        .toBeGreaterThan(compactHeight);
    const download = page.waitForEvent("download");
    await dialog
        .getByRole("button", { name: "이미지 저장", exact: true })
        .click();
    expect((await download).suggestedFilename()).toMatch(
        /^noslog-basic-s-\d{4}-\d{2}-\d{2}\.jpg$/
    );
    await page.keyboard.press("Escape");
    // 창을 닫으면 포커스는 점 세 개 버튼으로 돌아옵니다. 다시 열어 기억한 선택을 확인합니다.
    await expect(more).toBeFocused();
    await more.click();
    await page.getByRole("menuitem", { name: "이미지로 내보내기" }).click();
    await expect(
        page
            .getByRole("dialog", { name: "서열표 내보내기" })
            .getByRole("checkbox", { name: "곡 이름 표시", exact: true })
    ).toBeChecked();
});

// 이미지 내보내기 창은 떠 있는 대화상자(672 이상)의 안쪽 32 를 쓰고, 닫기 규칙을 받지 않고 제 값을 씁니다.
for (const width of [800, 1280]) {
    test(`export window keeps its own insets at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await prepare(page);
        if (width < 1056) {
            await page
                .getByRole("button", { name: "서열표 더보기", exact: true })
                .click();
            await page
                .getByRole("menuitem", { name: "이미지로 내보내기" })
                .click();
        } else {
            await page
                .getByRole("button", { name: "이미지로 내보내기", exact: true })
                .click();
        }
        const dialog = page.getByRole("dialog", { name: "서열표 내보내기" });
        const header = dialog.locator(".nl-dialog__header");
        const body = dialog.locator(".nl-dialog__body");
        const close = dialog.getByRole("button", { name: "닫기" });
        // 1055 이하는 아래에서 올라오는 동안 상자 크기에 소수 오차가 생깁니다.
        await dialog.evaluate((element) =>
            Promise.all(element.getAnimations().map((item) => item.finished))
        );
        await expect(body).toHaveCSS("padding-left", "0px");
        await expect(body).toHaveCSS("padding-top", "0px");
        // 아이콘 버튼 모서리는 radius/full 입니다.
        await expect(close).toHaveCSS("border-top-left-radius", "9999px");
        const closeBox = (await close.boundingBox())!;
        expect(closeBox.width).toBe(closeBox.height);
        if (width < 1056) {
            // 1055 이하에서는 전체 화면이고, 머리는 전체 화면 창 헤더 높이이며 이미지는 화면 폭 끝까지 찹니다.
            await expect(header).toHaveCSS("padding-left", "16px");
            expect((await header.boundingBox())!.height).toBe(56);
            const preview = dialog.locator(".nl-tier-export__preview img");
            await expect(preview).toBeVisible({ timeout: 30_000 });
            const box = (await preview.boundingBox())!;
            expect([box.x, box.width]).toEqual([0, width]);
        } else {
            await expect(header).toHaveCSS("padding-top", "0px");
            await expect(header).toHaveCSS("padding-left", "24px");
            expect(closeBox.height).toBe(32);
        }
    });
}

test("guest compact cards contain only jackets and preserve direct navigation", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page, { guest: true });
    await expect(page.locator(".nl-tier-card__score")).toHaveCount(0);
    await expect(page.locator(".nl-tier-card__rank")).toHaveCount(0);
    await expect(page.locator(".nl-tier-band__header > span")).toHaveCount(0);
    await expect(page.locator(".nl-tier-card").first()).toHaveAccessibleName(
        /STULTI.*Expert 12.*평가/
    );
});

for (const locale of ["ko", "ja", "en"])
    for (const theme of reviewThemes) {
        test(`${locale} ${theme} reflows grid cards and list rows at six widths`, async ({
            page,
        }, testInfo) => {
            await page.emulateMedia({ colorScheme: theme });
            await page.addInitScript(
                (value) => localStorage.setItem("noslog-theme", value),
                theme
            );
            await prepare(page, { locale });
            await expect(page.locator("html")).toHaveAttribute(
                "data-theme",
                theme
            );
            const names = {
                ko: { grid: "격자", list: "목록" },
                ja: { grid: "グリッド", list: "リスト" },
                en: { grid: "Grid", list: "List" },
            }[locale]!;
            for (const view of ["grid", "list"] as const) {
                await page.setViewportSize({ width: 390, height: 844 });
                await page
                    .locator(".nl-tier-scope, .nl-tier-toolbar")
                    .getByRole("radio", { name: names[view], exact: true })
                    .click();
                for (const width of [320, 390, 768, 1024, 1280, 1600]) {
                    await page.setViewportSize({ width, height: 900 });
                    await expect(page.locator(".nl-tier-rail")).toHaveCount(
                        width >= 1056 ? 1 : 0
                    );
                    await expect(
                        page
                            .locator(".nl-tier-scope, .nl-tier-toolbar")
                            .getByRole("radio", {
                                name: names[view],
                                exact: true,
                            })
                    ).toBeChecked();
                    await expect(
                        page
                            .locator(
                                view === "grid"
                                    ? ".nl-tier-card"
                                    : ".nl-tier-row"
                            )
                            .first()
                    ).toBeVisible();
                    const size = await page.evaluate(() => ({
                        width: document.documentElement.clientWidth,
                        scroll: document.documentElement.scrollWidth,
                        font: getComputedStyle(
                            document.querySelector(".nl-tiers")!
                        ).fontFamily,
                        columns: document.querySelector(".nl-tier-grid")
                            ? getComputedStyle(
                                  document.querySelector(".nl-tier-grid")!
                              ).gridTemplateColumns.split(" ").length
                            : 0,
                    }));
                    expect(size.scroll).toBeLessThanOrEqual(size.width);
                    expect(size.font).toContain("Pretendard JP Variable");
                    // 폰은 4열이고 672 이상은 auto-fill 입니다.
                    const expected =
                        view === "list"
                            ? {
                                  320: 0,
                                  390: 0,
                                  768: 0,
                                  1024: 0,
                                  1280: 0,
                                  1600: 0,
                              }
                            : {
                                  320: 4,
                                  390: 4,
                                  768: 6,
                                  1024: 9,
                                  1280: 8,
                                  1600: 8,
                              };
                    expect(size.columns).toBe(
                        expected[width as keyof typeof expected]
                    );
                    // 구간 머리 아래 선, 첫 카드, 행의 간격은 모든 폭에서 8 입니다. 머리가 붙기 전인 맨 위에서 잽니다.
                    const bandGap = await page.evaluate(() => {
                        scrollTo(0, 0);
                        const band = document.querySelector(
                            ".nl-tier-band:has(.nl-tier-card, .nl-tier-row)"
                        )!;
                        return (
                            band
                                .querySelector(".nl-tier-card, .nl-tier-row")!
                                .getBoundingClientRect().top -
                            band
                                .querySelector(".nl-tier-band__header")!
                                .getBoundingClientRect().bottom
                        );
                    });
                    expect(bandGap).toBeCloseTo(8, 1);
                }
            }
            await page.setViewportSize({ width: 390, height: 900 });
            await page.screenshot({
                path: testInfo.outputPath(`tiers-${locale}-${theme}.png`),
                fullPage: true,
            });
        });
    }
