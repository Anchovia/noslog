import { expect, test } from "@playwright/test";
import { prepare } from "./tier-browser-helpers";

test("stages all three filter groups, cancels staged choices, and commits once", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    await page.getByRole("button", { name: "필터", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "서열표 조건" });
    // 0곡 구간은 목록에서 뺍니다. 곡이 있는 14.5, 14.4, 14.3 만 남습니다.
    await expect(
        dialog.locator(".nl-tier-band-options").getByRole("checkbox")
    ).toHaveCount(3);
    // 목록 높이는 줄 수로 정합니다. 폰은 컨트롤 높이 40 x 8줄이라 맨 아래 줄이 반만 보이지 않습니다.
    await expect(dialog.locator(".nl-tier-band-options")).toHaveCSS(
        "height",
        "320px"
    );
    const first = dialog.getByRole("checkbox", { name: /^14\.5 / });
    await first.click();
    await expect(first).toBeChecked();
    await expect(page).not.toHaveURL(/bands=/);
    await dialog.getByRole("button", { name: "닫기", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await page.getByRole("button", { name: "필터", exact: true }).click();
    await expect(
        dialog.getByRole("checkbox", { name: /^14\.5 / })
    ).not.toBeChecked();
    await dialog.getByRole("checkbox", { name: /^14\.3 / }).check();
    await dialog.getByRole("checkbox", { name: "Expert", exact: true }).check();
    await dialog.getByRole("checkbox", { name: "12", exact: true }).check();
    await expect(
        dialog.getByRole("button", { name: "결과 14개 보기", exact: true })
    ).toBeEnabled();
    await dialog
        .getByRole("button", { name: "결과 14개 보기", exact: true })
        .click();
    await expect(dialog).not.toBeVisible();
    await expect(page).toHaveURL(/difficulty=Expert.*level=12.*bands=14.3/);
    // 폰 필터는 아이콘 버튼 44 와 적용 개수 배지로 이루어집니다(악곡 목록과 같습니다)
    await expect(
        page.locator(".nl-filter-icon-trigger .nl-filter-count")
    ).toHaveText("3");
    await expect(page.locator(".nl-tier-band")).toHaveCount(1);
    await page
        .getByRole("button", {
            name: "서열표 구간 14.3 조건 해제",
            exact: true,
        })
        .click();
    await expect(page).not.toHaveURL(/bands=/);
    await expect(page.locator(".nl-tier-band")).toHaveCount(3);
});

test("Intermediate filters commit explicitly and clearing a constraint restores results", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await prepare(page);
    await expect(page.locator(".nl-tier-rail")).toHaveCount(0);
    await expect(
        page.getByRole("radio", { name: "목록", exact: true })
    ).toBeVisible();
    await page.getByRole("button", { name: "필터", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "서열표 조건" });
    await dialog.getByRole("checkbox", { name: "Real", exact: true }).check();
    await expect(page).not.toHaveURL(/difficulty=Real/);
    await dialog
        .getByRole("button", { name: "결과 1개 보기", exact: true })
        .click();
    await expect(page).toHaveURL(/difficulty=Real/);
    await expect(page.locator(".nl-tier-card")).toHaveCount(1);
    await page
        .getByRole("button", { name: "Real 조건 해제", exact: true })
        .click();
    await expect(page).not.toHaveURL(/difficulty=/);
    await expect(page.locator(".nl-tier-card")).toHaveCount(18);
});
