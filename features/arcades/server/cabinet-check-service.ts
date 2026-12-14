import "server-only";

import { revalidatePath, updateTag } from "next/cache";

import { seoulDateKey } from "@/features/contributions/contribution-level";
import { awardContribution } from "@/features/contributions/server/contribution-point-service";
import type { ActionResult } from "@/lib/actions/result";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { lockInTransaction } from "@/lib/daily-limit";
import db from "@/lib/db";
import { createTranslator, getMessages } from "@/lib/i18n/messages";
import { localizePath, resolveLocale } from "@/lib/i18n/routing";
import { logServerError } from "@/lib/observability/server";
import getSession from "@/lib/session";
import { claimUploadTokenQuota } from "@/lib/upload-rate-limit";

// 같은 사람이 같은 기체를 하루에 여러 번 눌러도 기록은 하나만 남습니다.
const CHECK_DEDUPE_MS = 24 * 60 * 60 * 1000;

export type CabinetCheckActionResult = ActionResult<{ checkedAt: string }>;

/**
 * 가동 확인을 한 번 누르는 동작입니다. 로그인 이용자가 기체가 지금 돌아간다고 남기는 기록이며,
 * 공개 데이터에서는 기체별 마지막 확인 시각과 확인 인원으로 드러나고 상세 레일의 최근 확인 영역(날짜, 기체, 확인한 사람 이름)에도 나옵니다.
 * 선호 오락실을 숨긴 사람은 최근 확인 영역에 이름과 프로필 링크 없이 나옵니다.
 */
export async function confirmCabinetRunning(
    cabinetId: number,
    requestedLocale = "ko"
): Promise<CabinetCheckActionResult> {
    const locale = resolveLocale(requestedLocale);
    const t = createTranslator(getMessages(locale));
    const session = await getSession();
    if (!session.id)
        return {
            success: false,
            message: t("onboarding.error.loginRequired"),
        };
    if (!Number.isInteger(cabinetId) || cabinetId <= 0)
        return { success: false, message: t("arcades.error.select") };
    // 새 확인마다 오락실 공용 캐시를 비우므로 선호 오락실처럼 설정 저장과 같은 한도로 셉니다.
    if (!(await claimUploadTokenQuota(session.id, "settings-save")).allowed)
        return { success: false, message: t("common.tooManyRequests") };

    try {
        const cabinet = await db.arcadeCabinet.findFirst({
            where: {
                id: cabinetId,
                isActive: true,
                arcade: { isActive: true },
            },
            select: {
                id: true,
                arcade: {
                    select: {
                        id: true,
                        publicDetails: { select: { slug: true } },
                    },
                },
            },
        });
        if (!cabinet)
            return { success: false, message: t("arcades.error.notFound") };

        const userId = session.id;
        const now = new Date();
        // 동시에 여러 번 눌러도 조회와 넣기 사이에 다른 요청이 끼어들지 못하게 잠급니다.
        const { recent, check } = await db.$transaction(async (tx) => {
            await lockInTransaction(
                tx,
                `cabinet-check:${userId}:${cabinet.id}`
            );
            const recent = await tx.arcadeCabinetCheck.findFirst({
                where: {
                    cabinetId: cabinet.id,
                    userId,
                    checkedAt: {
                        gte: new Date(now.getTime() - CHECK_DEDUPE_MS),
                    },
                },
                select: { checkedAt: true },
                orderBy: { checkedAt: "desc" },
            });
            const check =
                recent ??
                (await tx.arcadeCabinetCheck.create({
                    data: { cabinetId: cabinet.id, userId },
                    select: { checkedAt: true },
                }));
            return { recent, check };
        });
        // 새 확인일 때만 기여를 적립하고 공용 캐시를 비웁니다. 기체가 여럿이어도 기여는 서울 날짜로 하루 1점입니다.
        // 하루 안에 다시 누른 요청은 바뀐 것이 없어, 캐시를 비우면 반복 요청만으로 오락실 화면이 계속 캐시 없이 그려집니다.
        if (!recent) {
            await awardContribution({
                userId,
                kind: "cabinet_check",
                sourceKey: seoulDateKey(check.checkedAt),
            });
            updateTag(CACHE_TAGS.arcades);
            const slug =
                cabinet.arcade.publicDetails?.slug ?? String(cabinet.arcade.id);
            for (const path of ["/gamecenter", `/gamecenter/${slug}`]) {
                revalidatePath(path);
                revalidatePath(localizePath(path, locale));
            }
        }
        return {
            success: true,
            message: t("arcades.confirmSaved"),
            checkedAt: check.checkedAt.toISOString(),
        };
    } catch (error) {
        logServerError(error, {
            event: "arcades.cabinet-check.failed",
            routePath: "/gamecenter",
            routeType: "action",
        });
        return { success: false, message: t("arcades.confirmFailed") };
    }
}

/** 이 사용자가 24시간 안에 확인을 남긴 기체 id입니다. 상세 화면의 확인함 상태에 씁니다. */
export async function getUserCheckedCabinetIds(
    userId: number,
    cabinetIds: number[]
): Promise<number[]> {
    if (!cabinetIds.length) return [];
    const rows = await db.arcadeCabinetCheck.findMany({
        where: {
            userId,
            cabinetId: { in: cabinetIds },
            checkedAt: { gte: new Date(Date.now() - CHECK_DEDUPE_MS) },
        },
        select: { cabinetId: true },
        distinct: ["cabinetId"],
    });
    return rows.map((row) => row.cabinetId);
}

export type RecentCabinetCheck = {
    username: string | null;
    /** 선호 오락실을 숨긴 사람은 null이며 이름과 id를 내보내지 않습니다. */
    userId: number | null;
    cabinetPosition: number;
    cabinetLabel: string | null;
    checkedAt: string;
};

/** 오락실의 최근 확인 기록(레일의 최근 확인 영역)입니다. 최근 30일 안에서 사람마다 가장 최근 것 하나만 둡니다. */
export async function getRecentCabinetChecks(
    arcadeId: number,
    limit = 5
): Promise<RecentCabinetCheck[]> {
    const rows = await db.arcadeCabinetCheck.findMany({
        where: {
            cabinet: { arcadeId, isActive: true },
            checkedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
        orderBy: { checkedAt: "desc" },
        take: limit * 4,
        select: {
            userId: true,
            checkedAt: true,
            user: { select: { username: true, hidePreferredArcade: true } },
            cabinet: { select: { position: true, label: true } },
        },
    });
    const seen = new Set<number>();
    const result: RecentCabinetCheck[] = [];
    for (const row of rows) {
        if (seen.has(row.userId)) continue;
        seen.add(row.userId);
        // 어느 오락실에 다니는지 드러나므로 선호 오락실 공개 설정을 따릅니다.
        const hidden = row.user.hidePreferredArcade;
        result.push({
            username: hidden ? null : row.user.username,
            userId: hidden ? null : row.userId,
            cabinetPosition: row.cabinet.position,
            cabinetLabel: row.cabinet.label,
            checkedAt: row.checkedAt.toISOString(),
        });
        if (result.length >= limit) break;
    }
    return result;
}

export type CabinetCheckHistory = {
    total: number;
    /** 이름은 내보내지 않습니다. 기체 화면의 최근 확인은 시각만 보입니다. */
    checkedAt: string[];
};

export async function getCabinetCheckHistory(
    cabinetId: number,
    limit = 20
): Promise<CabinetCheckHistory> {
    const where = {
        cabinetId,
        checkedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    };
    const [total, rows] = await Promise.all([
        db.arcadeCabinetCheck.count({ where }),
        db.arcadeCabinetCheck.findMany({
            where,
            orderBy: { checkedAt: "desc" },
            take: limit,
            select: { checkedAt: true },
        }),
    ]);
    return { total, checkedAt: rows.map((row) => row.checkedAt.toISOString()) };
}
