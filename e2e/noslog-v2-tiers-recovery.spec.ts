import { expect, test } from "@playwright/test";
import { bands, listResult, prepare } from "./tier-browser-helpers";

test("unpublished lists and request failures retain the scope controls", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page, { unpublished: true });
    await expect(
        page.getByText("선택한 목표의 공개 서열표가 없습니다.", { exact: true })
    ).toBeVisible();
    await expect(
        page.getByRole("combobox", { name: "서열표 선택", exact: true })
    ).toBeVisible();
    await prepare(page, { failSummary: true });
    await expect(page.locator(".nl-tiers").getByRole("alert")).toContainText(
        "서열 데이터를 불러오지 못했습니다."
    );
    await expect(
        page.getByRole("button", { name: "다시 시도", exact: true })
    ).toBeVisible();
});

test("a list failure shows one error and retries without losing the selected scope", async ({
    page,
}) => {
    await prepare(page, { errorList: true });
    // 서열표를 바꾸며 나간 목록 요청이 모두 끝난 뒤의 오류 상태를 봅니다.
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".nl-tiers").getByRole("alert")).toContainText(
        "서열 데이터를 불러오지 못했습니다."
    );
    await expect(page.locator(".nl-tier-card")).toHaveCount(0);
    await page.route("**/api/tier-browser?*", async (route) => {
        const params = new URL(route.request().url()).searchParams;
        if (params.get("part") !== "list") return route.fallback();
        await route.fulfill({
            json: {
                isSuccess: true,
                code: "SUCCESS",
                message: "",
                result: listResult(bands, params),
            },
        });
    });
    await page.getByRole("button", { name: "다시 시도", exact: true }).click();
    await expect(
        page
            .getByRole("region", { name: "14.5", exact: true })
            .locator(".nl-tier-card")
    ).toHaveCount(1);
    await expect(page).toHaveURL(/goal=s/);
});
