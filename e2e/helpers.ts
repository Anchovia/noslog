import { expect, type Page } from "@playwright/test";

// 개발자가 제어하는 제품 플래그에 맞춥니다. 라이트 경우는 다시 켤 때를 위해 남겨 둡니다.
export const reviewThemes: readonly ("dark" | "light")[] =
    process.env.NEXT_PUBLIC_ENABLE_THEME_SWITCHING === "true"
        ? ["dark", "light"]
        : ["dark"];

export async function expectNoHorizontalOverflow(
    page: Page,
    tolerance = 1,
    timeout = 1000
) {
    // ResizeObserver로 그리는 차트는 뷰포트나 글꼴이 바뀐 뒤에 자리를 잡습니다.
    await expect
        .poll(
            () =>
                page.evaluate(
                    () =>
                        document.documentElement.scrollWidth -
                        document.documentElement.clientWidth
                ),
            {
                message: `Horizontal overflow at ${page.url()}`,
                timeout,
            }
        )
        .toBeLessThanOrEqual(tolerance);
}

export async function expectPageLoaded(page: Page) {
    await page.waitForLoadState("load");
    const body = page.locator("body");

    for (const errorText of [
        "페이지를 불러오지 못했습니다.",
        "ページを読み込めませんでした。",
        "This page couldn’t load",
        "Could Not Load the Page",
    ]) {
        await expect(body).not.toContainText(errorText);
    }

    const untranslatedKey = await body.evaluate((element) => {
        const text = (element as HTMLElement).innerText;
        return (
            text.match(
                /\b(?:common|header|home|music|rankings|tiers|bingo|exams|arcades|sync|profile|settings|auth|onboarding|chart|feedback)\.[a-zA-Z][\w.]*\b/
            )?.[0] ?? null
        );
    });
    expect(untranslatedKey).toBeNull();
}
