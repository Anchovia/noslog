import { expect, type Page } from "@playwright/test";

// 개발자가 제어하는 제품 플래그에 맞춥니다. 라이트 경우는 다시 켤 때를 위해 남겨 둡니다.
export const reviewThemes: readonly ("dark" | "light")[] =
    process.env.NEXT_PUBLIC_ENABLE_THEME_SWITCHING === "true"
        ? ["dark", "light"]
        : ["dark"];

export const localeCopy = {
    ko: {
        openMenu: "전체 메뉴 열기",
        openMore: "더 보기 메뉴 열기",
        fullMenu: "전체 메뉴",
        moreMenu: "더 보기 메뉴",
    },
    ja: {
        openMenu: "全メニューを開く",
        openMore: "その他のメニューを開く",
        fullMenu: "全メニュー",
        moreMenu: "その他のメニュー",
    },
    en: {
        openMenu: "Open full menu",
        openMore: "Open more menu",
        fullMenu: "Full menu",
        moreMenu: "More menu",
    },
} as const;

export type TestLocale = keyof typeof localeCopy;

// 1056 이상은 이동 메뉴가 헤더에 나와 있고 햄버거 메뉴는 더 보기(설정, 피드백)만 엽니다.
export function headerMenuCopy(page: Page, locale: TestLocale) {
    const wide = (page.viewportSize()?.width ?? 0) >= 1056;
    return {
        wide,
        open: localeCopy[locale][wide ? "openMore" : "openMenu"],
        menu: localeCopy[locale][wide ? "moreMenu" : "fullMenu"],
    };
}

export async function expectNoHorizontalOverflow(page: Page) {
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
                timeout: 1000,
            }
        )
        .toBeLessThanOrEqual(1);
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
