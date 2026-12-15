import { expect, test } from "@playwright/test";
import { reviewThemes } from "./helpers";
import type { Page, Route } from "@playwright/test";
import {
    GLOBAL_RANKING_PAGE_SIZE,
    parseGlobalRankingQuery,
} from "@/features/rankings/schemas/global-ranking-schema";
import type {
    GlobalRankingPayload,
    GlobalRankingQuery,
    GlobalRankingRow,
} from "@/features/rankings/schemas/global-ranking-schema";

function fixture(
    query: GlobalRankingQuery,
    { count = 28, guest = false, mine = 926, unavailable = false } = {}
): GlobalRankingPayload {
    // 한 쪽은 20명입니다(global-ranking-schema.ts의 GLOBAL_RANKING_PAGE_SIZE).
    const size = GLOBAL_RANKING_PAGE_SIZE;
    const page = Math.min(query.page, Math.max(1, Math.ceil(count / size)));
    const players: GlobalRankingRow[] = Array.from(
        { length: count },
        (_, index) => ({
            id: 900 + index,
            username:
                index === 0
                    ? "CHOYO"
                    : index === 1
                      ? "NAGISA"
                      : index === 2
                        ? "아주긴한국어사용자이름과日本語Long"
                        : `PLAYER_${index + 1}`,
            rank: index === 0 ? 1 : index < 27 ? 2 : index + 1,
            avatar: null,
            country:
                index % 3 === 0
                    ? "ko-KR"
                    : index % 3 === 1
                      ? "ja-JP"
                      : "global",
            exam: index % 5 === 4 ? null : (index % 10) + 1,
            grade: 500_000,
            value:
                query.metric === "rating"
                    ? index === 0
                        ? 10_000
                        : 9321
                    : index === 0
                      ? 6000
                      : 5740,
        })
    );
    const current = players.find((row) => row.id === mine);
    return {
        query: { ...query, page },
        page,
        totalCount: unavailable ? 0 : count,
        status: unavailable ? "unavailable" : "available",
        viewerId: guest ? null : mine,
        rows: unavailable ? [] : players.slice((page - 1) * size, page * size),
        currentUser:
            guest || !current || unavailable
                ? null
                : {
                      ...current,
                      page: Math.floor((current.id - 900) / size) + 1,
                  },
    };
}
type FixtureOptions = Parameters<typeof fixture>[1];
async function respond(route: Route, options: FixtureOptions = {}) {
    const query = parseGlobalRankingQuery(
        new URL(route.request().url()).searchParams
    );
    await route.fulfill({
        json: {
            isSuccess: true,
            code: "SUCCESS",
            message: "",
            result: fixture(query, options),
        },
    });
}
// 지표 고르기는 정렬 메뉴(SortMenu)입니다. 트리거 `랭킹 평가 기준: {지금 값}`을 열고 menuitemradio를 고릅니다.
const metricTrigger = (page: Page) =>
    page.getByRole("button", { name: /^랭킹 평가 기준: / });
async function chooseMetric(page: Page, name: string) {
    await metricTrigger(page).click();
    await page.getByRole("menuitemradio", { name, exact: true }).click();
}

async function prepare(
    page: Page,
    options: FixtureOptions = {},
    locale = "ko"
) {
    await page.route("**/api/rankings?*", (route) => respond(route, options));
    await page.goto(`/${locale}/rankings?mode=basic&region=kr&page=1`);
    const loaded = page.waitForResponse((response) =>
        /\/api\/rankings\?.*region=all/.test(response.url())
    );
    await page.locator(".nl-global-ranking-controls [role=combobox]").click();
    await page
        .getByRole("option", {
            // 셀렉트는 전체 지역입니다(문구 rankings.region.all).
            name:
                locale === "ko"
                    ? "전체 지역"
                    : locale === "ja"
                      ? "すべての地域"
                      : "All regions",
            exact: true,
        })
        .click();
    await loaded;
    await expect(page.locator("#global-ranking-results")).toHaveAttribute(
        "aria-busy",
        "false"
    );
}

// 내 행 고정 줄도 `.nl-player-row`라서 순위표 줄만 따로 셉니다(랭킹 가이드의 내 행 고정 줄).
const tableRows = (page: Page) =>
    page.locator(
        ".nl-global-ranking-list:not(.nl-ranking-pinned) .nl-player-row"
    );

test("shows 20 tied rows, reaches the containing page, and returns with Back", async ({
    page,
}) => {
    await prepare(page);
    await expect(tableRows(page)).toHaveCount(20);
    await expect(page.getByText(/^참가자 \d+명$/)).toHaveCount(0);
    // 내 행 고정 줄은 표 줄과 같은 틀이고 순위 숫자가 내 행으로 가는 링크입니다(ranking-personal-position.tsx).
    await expect(
        page.locator(".nl-ranking-pinned .nl-player-row__rank a")
    ).toHaveText("#2");
    const mine = page.getByRole("link", { name: "내 위치 2", exact: true });
    await expect(mine).toHaveAttribute("href", /page=2#ranking-player-926$/);
    await mine.click();
    await expect(tableRows(page)).toHaveCount(8);
    await expect(page.locator("#ranking-player-926")).toBeFocused();
    await expect(
        page.locator("#ranking-player-926 .nl-player-row__rank")
    ).toHaveText("#2");
    await expect(page.locator(".nl-ranking-pinned")).toHaveCount(0);
    await page.goBack();
    await expect(tableRows(page)).toHaveCount(20);
    await expect(page.locator(".nl-ranking-pinned")).toBeVisible();
});

test("retains the selected metric across Basic and Recital and scopes Other regions accurately", async ({
    page,
}) => {
    await prepare(page);
    await chooseMetric(page, "NosLog 레이팅");
    await expect(page.locator(".nl-player-row__value").first()).toHaveText(
        "10,000 pt"
    );
    await page.getByRole("radio", { name: "Recital", exact: true }).click();
    await expect(page).toHaveURL(
        /mode=recital&metric=rating&region=all&page=1/
    );
    await expect(page.locator(".nl-exam-badge").first()).toHaveAttribute(
        "aria-label",
        "Recital 1급"
    );
    // 닫힌 직후 200ms는 다시 열기를 받지 않으므로(use-select-open.ts) 열릴 때까지 다시 누릅니다.
    const other = page.getByRole("option", { name: "기타 지역", exact: true });
    await expect(async () => {
        await page
            .locator(".nl-global-ranking-controls [role=combobox]")
            .click();
        await expect(other).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await other.click();
    await expect(page).toHaveURL(/region=global&page=1/);
    await chooseMetric(page, "공식 Grd");
    await expect(page.locator(".nl-player-row__value").first()).toHaveText(
        "6,000 Grd"
    );
    await expect(
        page.getByRole("radio", { name: "Recital", exact: true })
    ).toHaveAttribute("aria-checked", "true");
    await expect(page.locator(".nl-player-row a").first()).toHaveAttribute(
        "href",
        /mode=recital$/
    );
});

test("metric keyboard focus does not change the active comparison until activation", async ({
    page,
}) => {
    await prepare(page);
    await metricTrigger(page).click();
    const grade = page.getByRole("menuitemradio", {
        name: "공식 Grd",
        exact: true,
    });
    const rating = page.getByRole("menuitemradio", {
        name: "NosLog 레이팅",
        exact: true,
    });
    await grade.focus();
    await grade.press("ArrowDown");
    await expect(rating).toBeFocused();
    await expect(grade).toHaveAttribute("aria-checked", "true");
    await rating.press("Enter");
    await expect(page.locator(".nl-player-row__value").first()).toHaveText(
        "10,000 pt"
    );
    await metricTrigger(page).click();
    await expect(rating).toHaveAttribute("aria-checked", "true");
    await rating.focus();
    await rating.press("ArrowUp");
    await expect(grade).toBeFocused();
    await expect(rating).toHaveAttribute("aria-checked", "true");
});

test("pending controls retain committed units and an obsolete response cannot win", async ({
    page,
}) => {
    await prepare(page);
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route("**/api/rankings?*metric=rating*", async (route) => {
        await held;
        await respond(route);
    });
    await chooseMetric(page, "NosLog 레이팅");
    await expect(metricTrigger(page)).toHaveAccessibleName(/NosLog 레이팅$/);
    await expect(page.locator("#global-ranking-results")).toHaveAttribute(
        "aria-busy",
        "true"
    );
    await expect(page.locator(".nl-player-row__value").first()).toHaveText(
        "6,000 Grd"
    );
    await expect(page.locator(".nl-player-row").first()).toHaveCSS(
        "opacity",
        "1"
    );
    await chooseMetric(page, "공식 Grd");
    release();
    await expect(page.locator("#global-ranking-results")).toHaveAttribute(
        "aria-busy",
        "false"
    );
    await expect(page.locator(".nl-player-row__value").first()).toHaveText(
        "6,000 Grd"
    );
});

test("failed replacements keep the rows, resolve the pending controls, and retry the failed scope", async ({
    page,
}) => {
    await prepare(page);
    await page.route("**/api/rankings?*metric=rating*", (route) =>
        route.fulfill({
            status: 503,
            json: {
                isSuccess: false,
                code: "UNAVAILABLE",
                message: "Unavailable",
                result: null,
            },
        })
    );
    await chooseMetric(page, "NosLog 레이팅");
    await expect(
        page.locator(".nl-global-rankings [role=alert]")
    ).toContainText("랭킹을 불러오지 못했습니다.");
    await expect(tableRows(page)).toHaveCount(20);
    await expect(metricTrigger(page)).toHaveAccessibleName(/공식 Grd$/);
    await page.unroute("**/api/rankings?*metric=rating*");
    await page.getByRole("button", { name: "다시 시도", exact: true }).click();
    await expect(page.locator(".nl-player-row__value").first()).toHaveText(
        "10,000 pt"
    );
    await expect(page.locator(".nl-global-rankings [role=alert]")).toHaveCount(
        0
    );
    await expect(page.locator("#global-ranking-results")).toBeFocused();
});

for (const count of [0, 1, 20, 21])
    test(`${count} players retain correct empty and pagination boundaries`, async ({
        page,
    }) => {
        await prepare(page, { count, mine: 999 });
        await expect(page.locator(".nl-player-row")).toHaveCount(
            Math.min(count, GLOBAL_RANKING_PAGE_SIZE)
        );
        await expect(page.locator(".nl-pagination")).toHaveCount(count ? 1 : 0);
        await expect(page.locator(".nl-pagination__item")).toHaveCount(
            count > GLOBAL_RANKING_PAGE_SIZE ? 4 : count ? 3 : 0
        );
        await expect(page.locator(".nl-ranking-personal")).toHaveCount(
            count ? 1 : 0
        );
        if (count)
            await expect(page.locator(".nl-ranking-personal")).toHaveText(
                "내 순위 없음"
            );
        if (!count)
            await expect(
                page.locator(".nl-global-rankings [role=status]")
            ).toHaveText("선택한 조건의 랭킹 기록이 없습니다.");
    });

test("unavailable Rating has a distinct recovery action and guests see no personal line", async ({
    page,
}) => {
    await prepare(page, { guest: true });
    await expect(page.locator(".nl-ranking-personal")).toHaveCount(0);
    await page.route("**/api/rankings?*metric=rating*", (route) =>
        respond(route, { unavailable: true, guest: true })
    );
    await chooseMetric(page, "NosLog 레이팅");
    await expect(page.locator(".nl-player-row")).toHaveCount(0);
    await expect(
        page.locator("#global-ranking-results [role=status]")
    ).toContainText("NosLog 레이팅을 일시적으로 이용할 수 없습니다.");
    await page
        .locator("#global-ranking-results")
        .getByRole("button", { name: "공식 Grd 보기", exact: true })
        .click();
    await expect(page.locator(".nl-player-row")).toHaveCount(20);
});

for (const locale of ["ko", "ja", "en"])
    for (const theme of reviewThemes)
        test(`${locale} ${theme} keeps the ranking table geometry, text styles, and accessible reflow`, async ({
            page,
        }, testInfo) => {
            await page.addInitScript(
                (value) => localStorage.setItem("noslog-theme", value),
                theme
            );
            await prepare(page, { count: 1284, mine: 1026 }, locale);
            await expect(page.locator("html")).toHaveAttribute(
                "data-theme",
                theme
            );
            for (const width of [320, 390, 768, 1024, 1280]) {
                await page.setViewportSize({ width, height: 900 });
                await page.evaluate(() => document.fonts.ready);
                const paginationWidth = await page
                    .locator(".nl-pagination")
                    .evaluate(
                        (element) => element.getBoundingClientRect().width
                    );
                // 쪽 번호 칸은 32 정사각형이고(모든 폭, 컨트롤 크기 다섯 단계) 칸 사이는 6, 이전과 다음 단추와 숫자 묶음 사이는 24입니다. 칸은 다섯 개 또는 일곱 개입니다.
                const item = 32;
                const gap = 6;
                const edge = 24 - gap;
                const controlsWidth = (count: number) =>
                    item * count + gap * (count - 1) + edge * 2;
                const wide = controlsWidth(7);
                await expect(
                    page.locator(".nl-pagination__controls")
                ).toHaveCSS(
                    "width",
                    `${paginationWidth < wide ? controlsWidth(5) : wide}px`
                );
                // 폭이 바뀌면 명판 라벨을 다시 재므로 한 프레임 넘긴 뒤 읽습니다.
                await page.evaluate(
                    () =>
                        new Promise((resolve) =>
                            requestAnimationFrame(() =>
                                requestAnimationFrame(resolve)
                            )
                        )
                );
                const geometry = await page.evaluate(() => {
                    const box = (element: Element) =>
                        element.getBoundingClientRect();
                    const middle = (rect: DOMRect) =>
                        rect.top + rect.height / 2;
                    const center = (rect: DOMRect) =>
                        rect.left + rect.width / 2;
                    const rows = [
                        ...document.querySelectorAll<HTMLElement>(
                            ".nl-global-ranking-list .nl-player-row"
                        ),
                    ];
                    const region = document.querySelector<HTMLElement>(
                        ".nl-global-ranking-controls .nl-compact-select"
                    )!;
                    const personal = document.querySelector<HTMLElement>(
                        ".nl-ranking-pinned .nl-player-row"
                    )!;
                    const headRank = box(
                        document.querySelector(".nl-ranking-head__rank")!
                    );
                    return {
                        overflow:
                            document.documentElement.scrollWidth -
                            document.documentElement.clientWidth,
                        measure: box(
                            document.querySelector(
                                ".nl-global-rankings__measure"
                            )!
                        ).width,
                        step: box(rows[1]).top - box(rows[0]).top,
                        rows: rows.map((row) => {
                            const rank = box(
                                row.querySelector(".nl-player-row__rank")!
                            );
                            const avatar = box(
                                row.querySelector(".nl-avatar")!
                            );
                            const link = row.querySelector<HTMLElement>(
                                ".nl-player-row__link"
                            )!;
                            const identity = row.querySelector<HTMLElement>(
                                ".nl-player-row__identity"
                            )!;
                            const badge = row.querySelector(".nl-exam-badge");
                            const name = getComputedStyle(link);
                            const value = getComputedStyle(
                                row.querySelector(".nl-player-row__value")!
                            );
                            return {
                                id: row.id,
                                height: box(row).height,
                                avatar: [avatar.width, avatar.height],
                                rankWidth: rank.width,
                                rankOffset: Math.abs(
                                    center(rank) - center(headRank)
                                ),
                                name: [
                                    name.fontSize,
                                    name.lineHeight,
                                    name.fontWeight,
                                ],
                                value: [
                                    value.fontSize,
                                    value.lineHeight,
                                    value.fontWeight,
                                ],
                                truncated: link.scrollWidth > link.clientWidth,
                                label: identity.dataset.examLabel,
                                badge: badge
                                    ? {
                                          height: box(badge).height,
                                          offset: Math.abs(
                                              middle(box(badge)) -
                                                  middle(box(link))
                                          ),
                                          overhang:
                                              box(badge).right -
                                              box(identity).right,
                                      }
                                    : null,
                            };
                        }),
                        regionHeight: box(region).height,
                        firstWeight: getComputedStyle(
                            rows[0].querySelector(".nl-player-row__rank")!
                        ).fontWeight,
                        font: getComputedStyle(rows[0]).fontFamily,
                        personal: {
                            height: box(personal).height,
                            overflow:
                                personal.scrollWidth - personal.clientWidth,
                            rankTag: personal.querySelector(
                                ".nl-player-row__rank a"
                            )!.tagName,
                            buttons:
                                personal.querySelectorAll(".nl-button").length,
                        },
                    };
                });
                expect(geometry.overflow).toBeLessThanOrEqual(1);
                // 랭킹 안의 폭 768 가운데에서 좌우 24를 빼면 768 폭 화면은 720입니다.
                expect(geometry.measure).toBeLessThanOrEqual(768);
                if (width >= 816) expect(geometry.measure).toBe(768);
                expect(geometry.step).toBe(48);
                // 이름은 emphasis-label, 값은 metric-value이며 모든 언어에서 14/20, 700입니다(가이드 글자).
                const uiLine = "20px";
                for (const row of geometry.rows) {
                    expect(row.height).toBe(48);
                    expect(row.avatar).toEqual([32, 32]);
                    // 순위 칸은 오른쪽 맞춤이고 폭 672 미만은 32, 그 위는 56입니다.
                    expect(row.rankWidth).toBe(width < 672 ? 32 : 56);
                    expect(row.rankOffset).toBeLessThanOrEqual(0.5);
                    expect(row.name).toEqual(["14px", uiLine, "700"]);
                    expect(row.value).toEqual(["14px", uiLine, "700"]);
                    // 폭 672 미만은 명판과 기여 라벨을 줄에서 숨깁니다(가이드의 랭킹 폭별 절).
                    if (!row.badge || width < 672) continue;
                    // 명판 높이는 이름 글줄입니다(가이드 순위표 명판 안쪽).
                    expect(row.badge.height).toBe(parseFloat(uiLine));
                    expect(row.badge.offset).toBeLessThanOrEqual(0.5);
                    expect(row.badge.overhang).toBeLessThanOrEqual(0.5);
                    if (width >= 768) expect(row.label).toBe("full");
                }
                expect(
                    geometry.rows.find((row) => row.id === "ranking-player-904")
                        ?.badge
                ).toBeNull();
                const long = geometry.rows.find(
                    (row) => row.id === "ranking-player-902"
                )!;
                if (width <= 390)
                    expect(long).toMatchObject({
                        label: "short",
                        truncated: true,
                    });
                else expect(long.truncated).toBe(false);
                // 셀렉트 높이는 모든 폭 32입니다(컨트롤 크기 다섯 단계).
                expect(geometry.regionHeight).toBe(32);
                // 고른 뒤 포커스가 돌아온 셀렉트는 키 포커스 면 surface/control-hover #393d46입니다(가이드 foundations 올림이며 옛 값 rgb(50,50,50)은 지난 면입니다).
                // 면은 전환으로 바뀌므로 끝난 값을 기다립니다.
                await expect(
                    page.locator(
                        ".nl-global-ranking-controls .nl-compact-select"
                    )
                ).toHaveCSS("background-color", "rgb(57, 61, 70)");
                // 순위도 metric-value(700)입니다. 1, 2, 3위는 굵기 대신 시상 색을 씁니다(global-rankings.css).
                expect(geometry.firstWeight).toBe("700");
                expect(geometry.font).toContain("Pretendard JP Variable");
                // 내 행 고정 줄은 표 줄과 같은 틀 48입니다(ranking-personal-position.tsx).
                expect(geometry.personal).toEqual({
                    height: 48,
                    overflow: 0,
                    rankTag: "A",
                    buttons: 0,
                });
                if (width === 390 || width === 1280)
                    await page.screenshot({
                        path: testInfo.outputPath(
                            `p5-${locale}-${theme}-${width}.png`
                        ),
                        fullPage: true,
                    });
            }
        });
