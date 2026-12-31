import "server-only";

import { revalidatePath, updateTag } from "next/cache";

import {
    type ChartMetadataFieldName,
    chartMetadataInputFromFormData,
    chartMetadataSchema,
    type MusicMetadataFieldName,
    musicMetadataInputFromFormData,
    musicMetadataSchema,
} from "@/features/music/schemas/music-admin-schema";
import {
    normalizeMusicTranslationLocale,
    normalizeMusicTranslationStatus,
} from "@/features/music/schemas/music-translation-admin-schema";
import type { AdminMusicDetail } from "@/features/music/types/music-admin";
import {
    addChartsToCurrentTierLists,
    refreshTierListsAfterAutoEntry,
} from "@/features/tiers/server/tier-auto-entry";
import type { ActionResult } from "@/lib/actions/result";
import { actionValidationFailure } from "@/lib/actions/validation";
import { requireAdmin } from "@/lib/admin";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";
import { formatDateInput } from "@/lib/format-date";
import { logServerError } from "@/lib/observability/server";

type MusicMetadataActionResult = ActionResult<
    Record<never, never>,
    MusicMetadataFieldName
>;
type ChartMetadataActionResult = ActionResult<
    Record<never, never>,
    ChartMetadataFieldName
>;

const difficultyOrder: Record<string, number> = {
    normal: 0,
    hard: 1,
    expert: 2,
    real: 3,
};

function refreshMusicMetadata(musicIndex: string, difficulty?: string) {
    updateTag(CACHE_TAGS.musicCatalog);
    updateTag(CACHE_TAGS.musicDetails);
    revalidatePath("/admin/music");
    revalidatePath(`/admin/music/${encodeURIComponent(musicIndex)}`);
    revalidatePath(`/music/${encodeURIComponent(musicIndex)}`);
    if (difficulty) {
        revalidatePath(
            `/music/${encodeURIComponent(musicIndex)}/${difficulty.toLowerCase()}`
        );
    }
}

function logMusicAdminError(
    error: unknown,
    event: string,
    routePath: string,
    routeType = "action"
) {
    logServerError(error, {
        event,
        routePath,
        routeType,
    });
}

export async function getAdminMusicDetail(
    musicIndex: string
): Promise<AdminMusicDetail | null> {
    await requireAdmin();

    try {
        const music = await db.music.findUnique({
            where: { index: musicIndex },
            include: {
                translations: {
                    where: { locale: { in: ["ko", "en"] } },
                    orderBy: { locale: "asc" },
                },
                charts: {
                    include: {
                        levelConstantHistory: {
                            orderBy: { effectiveAt: "desc" },
                            take: 5,
                        },
                    },
                },
            },
        });
        if (!music) return null;

        const charts = [...music.charts].sort(
            (first, second) =>
                (difficultyOrder[first.difficulty.toLowerCase()] ?? 99) -
                (difficultyOrder[second.difficulty.toLowerCase()] ?? 99)
        );

        return {
            index: music.index,
            title: music.title,
            artist: music.artist,
            categoryShort: music.categoryShort,
            background: music.background,
            description: music.description ?? "",
            bpmMin:
                charts
                    .find((chart) => chart.bpmMin !== null)
                    ?.bpmMin?.toString() ?? "",
            bpmMax:
                charts
                    .find((chart) => chart.bpmMax !== null)
                    ?.bpmMax?.toString() ?? "",
            durationSeconds:
                charts
                    .find((chart) => chart.durationSeconds !== null)
                    ?.durationSeconds?.toString() ?? "",
            translations: music.translations.flatMap((translation) => {
                const locale = normalizeMusicTranslationLocale(
                    translation.locale
                );
                const status = normalizeMusicTranslationStatus(
                    translation.status
                );
                if (!locale || !status) return [];

                return [
                    {
                        locale,
                        title: translation.title,
                        status,
                    },
                ];
            }),
            charts: charts.map((chart) => ({
                id: chart.id,
                difficulty: chart.difficulty,
                level: chart.level,
                levelConstant: chart.levelConstant,
                noteCount: chart.noteCount,
                releasedAt: formatDateInput(chart.releasedAt),
                unlockCondition: chart.unlockCondition ?? "",
                playVideoUrl: chart.playVideoUrl ?? "",
                chartPreviewUrl: chart.chartPreviewUrl ?? "",
                history: chart.levelConstantHistory.map(
                    (history) => history.value
                ),
            })),
        };
    } catch (error) {
        logMusicAdminError(
            error,
            "admin.music.detail.failed",
            `/admin/music/${encodeURIComponent(musicIndex)}`,
            "page"
        );
        throw error;
    }
}

export async function saveMusicMetadata(
    formData: FormData
): Promise<MusicMetadataActionResult> {
    await requireAdmin();
    const result = musicMetadataSchema.safeParse(
        musicMetadataInputFromFormData(formData)
    );
    if (!result.success)
        return actionValidationFailure(result.error, {
            message: "악곡 공통 정보 입력을 확인해주세요.",
            preferFirstIssue: true,
            alwaysIncludeFieldErrors: true,
        });
    const input = result.data;

    try {
        await db.$transaction([
            db.music.update({
                where: { index: input.musicIndex },
                data: { description: input.description },
            }),
            db.musicChart.updateMany({
                where: { musicIdx: input.musicIndex },
                data: {
                    bpmMin: input.bpmMin,
                    bpmMax: input.bpmMax,
                    durationSeconds: input.durationSeconds,
                },
            }),
        ]);
    } catch (error) {
        logMusicAdminError(
            error,
            "admin.music.metadata.save.failed",
            `/admin/music/${encodeURIComponent(input.musicIndex)}`
        );
        return {
            success: false,
            message: "악곡 공통 정보를 저장하지 못했습니다.",
        };
    }

    refreshMusicMetadata(input.musicIndex);
    return { success: true, message: "악곡 공통 정보를 저장했습니다." };
}

export async function saveChartMetadata(
    formData: FormData
): Promise<ChartMetadataActionResult> {
    await requireAdmin();
    const result = chartMetadataSchema.safeParse(
        chartMetadataInputFromFormData(formData)
    );
    if (!result.success)
        return actionValidationFailure(result.error, {
            message: "채보 정보 입력을 확인해주세요.",
            preferFirstIssue: true,
            alwaysIncludeFieldErrors: true,
        });
    const input = result.data;

    try {
        const current = await db.musicChart.findUnique({
            where: { id: input.chartId },
            select: {
                levelConstant: true,
                difficulty: true,
                musicIdx: true,
            },
        });
        if (!current || current.musicIdx !== input.musicIndex) {
            return {
                success: false,
                message: "저장할 채보를 찾을 수 없습니다.",
            };
        }

        const tierListIds = await db.$transaction(async (transaction) => {
            await transaction.musicChart.update({
                where: { id: input.chartId },
                data: {
                    levelConstant: input.levelConstant,
                    noteCount: input.noteCount,
                    releasedAt: input.releasedAt,
                    unlockCondition: input.unlockCondition,
                    playVideoUrl: input.playVideoUrl,
                    chartPreviewUrl: input.chartPreviewUrl,
                },
            });

            if (
                input.levelConstant !== null &&
                input.levelConstant !== current.levelConstant
            ) {
                await transaction.chartLevelConstantHistory.create({
                    data: {
                        chartId: input.chartId,
                        value: input.levelConstant,
                    },
                });
            }

            // 비어 있던 상수를 처음 채울 때만 서열표에 넣습니다. 이미 있던 상수를 바꿔도 자리는 옮기지 않습니다.
            return current.levelConstant === null
                ? addChartsToCurrentTierLists(transaction, [
                      {
                          id: input.chartId,
                          levelConstant: input.levelConstant,
                      },
                  ])
                : [];
        });

        refreshTierListsAfterAutoEntry(tierListIds);
        refreshMusicMetadata(input.musicIndex, current.difficulty);
    } catch (error) {
        logMusicAdminError(
            error,
            "admin.music.chart-metadata.save.failed",
            `/admin/music/${encodeURIComponent(input.musicIndex)}`
        );
        return {
            success: false,
            message: "채보 정보를 저장하지 못했습니다.",
        };
    }

    return { success: true, message: "채보 정보를 저장했습니다." };
}
