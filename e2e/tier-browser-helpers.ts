import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type {
    TierBrowserBand,
    TierBrowserOverview,
} from "@/features/tiers/schemas/tier-browser-schema";

export const bands: TierBrowserBand[] = Array.from(
    { length: 136 },
    (_, index) => ({
        id: 9000 + index,
        position: index,
        value: Number((14.5 - index / 10).toFixed(1)),
        entries: Array.from(
            {
                length:
                    index === 0 ? 1 : index === 1 ? 2 : index === 2 ? 15 : 0,
            },
            (_, entryIndex) => ({
                id: index * 20 + entryIndex,
                chartId: index * 20 + entryIndex,
                position: entryIndex,
                chart: {
                    difficulty: entryIndex === 3 ? "Real" : "Expert",
                    level: entryIndex === 3 ? 3 : 12,
                    music: {
                        index: "bfdaadfb98501907925ecf41a076108d",
                        title:
                            entryIndex === 4
                                ? "非常に長い日本語の楽曲タイトルと 한국어 원문 긴 제목 검증 LongOriginalTitleWithoutSpaces"
                                : `STULTI ${index + 1}-${entryIndex + 1}`,
                        reading: `すとぅるてぃ ${index + 1}-${entryIndex + 1}`,
                        artist: "Camellia",
                        translations: [],
                        localizedTitle: null,
                        background: null,
                    },
                },
                record:
                    entryIndex === 4
                        ? null
                        : {
                              score:
                                  entryIndex === 2
                                      ? 1_000_000
                                      : 975_421 + entryIndex,
                              rank: entryIndex === 2 ? "P" : "S",
                              fc_type:
                                  entryIndex === 1
                                      ? 2
                                      : entryIndex === 2
                                        ? 3
                                        : 0,
                              grade: 0.42,
                              rating: entryIndex === 3 ? null : 36.5,
                          },
            })
        ),
    })
);

// 서열표 전체 공개 본문(part=list, 기록이 없습니다)과 내 기록(part=records)을 따로 한 번씩 받습니다(features/tiers/api/tier-browser.ts)
export function listResult(
    selected: TierBrowserBand[],
    params: URLSearchParams
) {
    if (params.get("part") === "records")
        return {
            records: Object.fromEntries(
                selected.flatMap((band) =>
                    band.entries
                        .filter((entry) => entry.record)
                        .map((entry) => [entry.chartId, entry.record])
                )
            ),
        };
    return {
        bands: selected
            .filter((band) => band.entries.length)
            .map((band) => ({
                ...band,
                entries: band.entries.map((entry) => ({
                    ...entry,
                    record: null,
                })),
            })),
    };
}

export async function prepare(
    page: Page,
    {
        locale = "ko",
        guest = false,
        errorList = false,
        failSummary = false,
        unpublished = false,
    } = {}
) {
    await page.route("**/api/tier-browser?*", async (route) => {
        const params = new URL(route.request().url()).searchParams;
        if (
            (!params.has("part") && failSummary) ||
            (params.get("part") === "list" && errorList)
        ) {
            await route.fulfill({
                status: 503,
                json: {
                    isSuccess: false,
                    code: "UNAVAILABLE",
                    message: "Unavailable",
                    result: null,
                },
            });
            return;
        }
        const selected = bands.map((band) => ({
            ...band,
            entries: band.entries
                .filter(
                    (entry) =>
                        (!params.get("difficulty") ||
                            params
                                .get("difficulty")!
                                .split(",")
                                .includes(entry.chart.difficulty)) &&
                        (!params.get("level") ||
                            params
                                .get("level")!
                                .split(",")
                                .includes(
                                    entry.chart.difficulty === "Real"
                                        ? `real-${entry.chart.level}`
                                        : String(entry.chart.level)
                                )) &&
                        (!params.get("q") ||
                            entry.chart.music.title
                                .toLowerCase()
                                .includes(params.get("q")!.toLowerCase()))
                )
                .map((entry) => ({
                    ...entry,
                    record: guest ? null : entry.record,
                })),
        }));
        const result = params.has("part")
            ? listResult(selected, params)
            : ({
                  viewerId: guest ? null : 900,
                  showLocalizedTitle: true,
                  theoreticalMax: 11830,
                  list: unpublished
                      ? null
                      : {
                            id: 900,
                            slug: `${params.get("mode")}-${params.get("goal")}`,
                            description:
                                "Basic 모드에서 S 달성을 목표로 하는 통합 서열표",
                            updatedAt: "2026-08-21T00:00:00Z",
                            bands: selected.map((band) => ({
                                id: band.id,
                                value: band.value,
                                position: band.position,
                                totalCount: band.entries.length,
                                achievedCount: guest
                                    ? null
                                    : band.entries.filter(
                                          (entry) => entry.record
                                      ).length,
                            })),
                        },
              } satisfies TierBrowserOverview);
        await route.fulfill({
            json: { isSuccess: true, code: "SUCCESS", message: "", result },
        });
    });
    await page.goto(`/${locale}/tiers?goal=990k&level=1`);
    await page.locator(".nl-applied__token").first().click();
    // 서열표는 제목 스위처에서 고릅니다. 모든 폭에서 같은 자리에 있습니다.
    await page
        .getByRole("combobox", {
            name: {
                ko: "서열표 선택",
                ja: "難易度表を選ぶ",
                en: "Choose tier list",
            }[locale],
            exact: true,
        })
        .click();
    await page
        .getByRole("option", {
            name: { ko: "S 서열표", ja: "S難易度表", en: "S Tier List" }[
                locale
            ],
            exact: true,
        })
        .click();
    if (failSummary)
        await expect(
            page.locator(".nl-tiers").getByRole("alert")
        ).toContainText("서열 데이터를 불러오지 못했습니다.");
    if (!failSummary && !unpublished && !errorList)
        await expect(page.locator(".nl-tier-card").first()).toBeVisible();
}

// 닫힌 직후 잠깐은 다시 열지 않습니다(useSelectOpen의 REOPEN_GUARD_MS). 그래서 열릴 때까지 다시 누릅니다.
export async function chooseTierList(
    page: Page,
    name: string,
    whileOpen?: () => Promise<void>
) {
    const option = page.getByRole("option", { name, exact: true });
    await expect(async () => {
        await page
            .getByRole("combobox", { name: "서열표 선택", exact: true })
            .click();
        await expect(option).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await whileOpen?.();
    await option.click();
}
