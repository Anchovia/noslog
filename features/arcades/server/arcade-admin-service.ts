import "server-only";

import { Prisma } from "@prisma/client";
import { revalidatePath, updateTag } from "next/cache";
import type { ZodError } from "zod";

import {
    ARCADE_WEEKDAYS,
    type PublicArcadeWeekly,
    readPublicArcadeWeekly,
    toPublicArcadeWeekly,
} from "@/features/arcades/arcade-details";
import { inferLegacyArcadeRegion } from "@/features/arcades/arcade-regions";
import {
    arcadeFormInputFromFormData,
    arcadeFormSchema,
    type ArcadeFormValues,
    arcadeUpdateInputFromFormData,
    arcadeUpdateSchema,
    type ArcadeValues,
} from "@/features/arcades/schemas/arcade-schema";
import { arcadeHoursSchema } from "@/features/arcades/schemas/public-arcade-schema";
import type { ActionResult } from "@/lib/actions/result";
import { actionValidationFailure } from "@/lib/actions/validation";
import { requireAdmin } from "@/lib/admin";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";
import { localizePath, SUPPORTED_LOCALES } from "@/lib/i18n/routing";
import { logServerError } from "@/lib/observability/server";

type ArcadeFieldName = Extract<keyof ArcadeFormValues, string> | "id";
type ArcadeActionResult = ActionResult<Record<never, never>, ArcadeFieldName>;

// 공개 정보가 없던 오락실에 처음 쓸 때의 기본값이며 공개 페이지가 쓰는 대체값과 같습니다.
const PUBLIC_DETAILS_DEFAULTS = {
    countryCode: "KR",
    timeZone: "Asia/Seoul",
    currencyCode: "KRW",
} as const;

const CABINET_MISMATCH_MESSAGE =
    "기체 목록이 바뀌었습니다. 새로고침한 뒤 다시 저장해주세요.";
const ARCADE_MESSAGE_FIELDS = [
    "id",
    "name",
    "region",
    "address",
    "latitude",
    "longitude",
    "playPrice",
    "coinCount",
    "creditLabel",
    "phone",
    "website",
    "businessHours",
    "hoursExceptions",
    "cabinets",
    "notes",
] as const satisfies readonly ArcadeFieldName[];

class CabinetMismatchError extends Error {}

function invalidArcadeInput(error: ZodError): ArcadeActionResult {
    return actionValidationFailure<ArcadeFieldName>(error, {
        message: "입력 내용을 확인해주세요.",
        messageFields: ARCADE_MESSAGE_FIELDS,
        alwaysIncludeFieldErrors: true,
    });
}

function arcadeData(input: ArcadeValues) {
    return {
        name: input.name,
        // 지역과 주소는 공개 정보(ArcadePublicDetails)가 정본입니다.
        latitude: input.latitude,
        longitude: input.longitude,
        playPrice: input.playPrice,
        coinCount: input.coinCount,
        businessHours:
            input.businessHours === null
                ? Prisma.DbNull
                : (input.businessHours as Prisma.InputJsonValue),
        notes: input.notes,
    };
}

function weeklyKey(weekly: PublicArcadeWeekly | null) {
    return JSON.stringify(
        ARCADE_WEEKDAYS.map((_, index) => {
            const day = weekly?.[String(index)];
            return day === undefined ? "unknown" : day;
        })
    );
}

// 날짜별 예외를 날짜순으로 비교합니다. 입력 순서만 달라도 바뀐 것으로 치지 않습니다.
function exceptionsKey(
    exceptions: Record<string, { open: number; close: number } | null>
) {
    return JSON.stringify(
        Object.entries(exceptions).sort(([a], [b]) => a.localeCompare(b))
    );
}

// 기체와 영업시간을 공개 페이지가 읽는 표에 씁니다. 기체는 바꿨거나 오늘 확인한 것만 확인 시각을 지금으로 남깁니다.
// 영업시간은 확인 단계 없이 입력값을 그대로 쓰며 틀리면 이용자 제보로 고칩니다.
async function syncPublicFacts(
    tx: Prisma.TransactionClient,
    arcadeId: number,
    input: ArcadeValues,
    now: Date
) {
    const existing = await tx.arcadeCabinet.findMany({ where: { arcadeId } });
    const byId = new Map(existing.map((cabinet) => [cabinet.id, cabinet]));
    let nextPosition = existing.reduce(
        (max, cabinet) => Math.max(max, cabinet.position + 1),
        0
    );
    const kept = new Set<number>();
    let cabinetVerified = false;

    for (const cabinet of input.cabinets) {
        const current =
            cabinet.cabinetId === null
                ? undefined
                : byId.get(cabinet.cabinetId);
        if (cabinet.cabinetId !== null && !current)
            throw new CabinetMismatchError();
        const values = {
            label: cabinet.label,
            note: cabinet.note,
            conditionNote: cabinet.conditionNote,
            availability: cabinet.availability,
            condition: cabinet.condition,
            // 태그와 특징은 오래 가는 설명이라 바꿔도 가동 확인 시각은 그대로 둡니다(아래 changed에 넣지 않습니다).
            tags: cabinet.tags,
            keyWeight: cabinet.keyWeight,
            screenLag: cabinet.screenLag,
            soundVolume: cabinet.soundVolume,
            featureNote: cabinet.featureNote,
            cameraNote: cabinet.cameraNote,
        };
        const changed =
            !current ||
            !current.isActive ||
            current.label !== cabinet.label ||
            current.note !== cabinet.note ||
            current.conditionNote !== cabinet.conditionNote ||
            current.availability !== cabinet.availability ||
            current.condition !== cabinet.condition;
        // 미확인은 확인한 사실이 없으므로 확인 시각을 비웁니다.
        const verify =
            cabinet.availability !== "unknown" && (changed || cabinet.confirm);
        const clear = cabinet.availability === "unknown" && changed;
        const verification = verify
            ? { verifiedAt: now, verificationSource: "admin" }
            : clear
              ? { verifiedAt: null, verificationSource: null }
              : {};
        if (verify) cabinetVerified = true;

        if (current) {
            kept.add(current.id);
            await tx.arcadeCabinet.update({
                where: { id: current.id },
                data: { ...values, isActive: true, ...verification },
            });
        } else {
            await tx.arcadeCabinet.create({
                data: {
                    arcadeId,
                    position: nextPosition++,
                    ...values,
                    ...verification,
                },
            });
        }
    }

    // 목록에서 뺀 기체는 지우지 않고 숨깁니다. 확인과 신고 기록과 번호를 보존합니다.
    const removed = existing
        .filter((cabinet) => cabinet.isActive && !kept.has(cabinet.id))
        .map((cabinet) => cabinet.id);
    if (removed.length > 0) {
        await tx.arcadeCabinet.updateMany({
            where: { id: { in: removed } },
            data: { isActive: false },
        });
    }

    const details = await tx.arcadePublicDetails.findUnique({
        where: { arcadeId },
        select: {
            slug: true,
            hours: true,
            administrativeArea: true,
            addressLines: true,
            phone: true,
            website: true,
            creditLabel: true,
            facilities: true,
        },
    });
    const weekly = input.businessHours
        ? toPublicArcadeWeekly(input.businessHours.weekly)
        : null;
    const hoursChanged =
        weeklyKey(weekly) !== weeklyKey(readPublicArcadeWeekly(details?.hours));
    // 요일 영업시간이나 날짜별 예외가 바뀌면 영업시간 JSON을 다시 씁니다.
    const currentHours = arcadeHoursSchema.safeParse(details?.hours);
    const currentExceptions = currentHours.success
        ? currentHours.data.exceptions
        : {};
    // 예외 칸 없이 온 저장(옛 화면)은 저장된 예외를 그대로 둡니다.
    const exceptions = input.hoursExceptions ?? currentExceptions;
    const exceptionsChanged =
        exceptionsKey(exceptions) !== exceptionsKey(currentExceptions);
    const contact = {
        phone: input.phone,
        website: input.website,
        creditLabel: input.creditLabel,
    };
    // 시설 칸 없이 온 저장(옛 화면)은 저장된 시설을 그대로 둡니다.
    const facilities = input.facilities ?? details?.facilities ?? [];
    // 지역과 주소는 공개 정보가 정본입니다. 주소는 줄마다 한 칸에 저장하고 화면은 줄바꿈으로 다시 잇습니다.
    // 공개 지역은 관리자 목록(7개)보다 자세할 수 있어(울산, 부산 ...) 편집 화면은 기타로 보여 줍니다.
    // 관리자가 지역을 바꿨을 때만 덮어써서 다른 칸만 고친 저장이 공개 지역을 기타로 바꾸지 않게 합니다.
    const storedAddress = (details?.addressLines ?? []).join("\n");
    const shownRegion = inferLegacyArcadeRegion(
        details?.administrativeArea,
        storedAddress
    );
    const location = {
        administrativeArea:
            details?.administrativeArea && input.region === shownRegion
                ? details.administrativeArea
                : input.region || null,
        addressLines: input.address ? input.address.split("\n") : [],
    };
    const locationChanged =
        (details?.administrativeArea ?? null) !== location.administrativeArea ||
        storedAddress !== location.addressLines.join("\n");
    const contactChanged =
        (details?.phone ?? null) !== contact.phone ||
        (details?.website ?? null) !== contact.website ||
        (details?.creditLabel ?? null) !== contact.creditLabel ||
        (details?.facilities ?? []).join() !== facilities.join();

    if (
        hoursChanged ||
        exceptionsChanged ||
        cabinetVerified ||
        contactChanged ||
        locationChanged
    ) {
        const hasExceptions = Object.keys(exceptions).length > 0;
        const data = {
            ...(hoursChanged || exceptionsChanged
                ? {
                      hours:
                          weekly === null && !hasExceptions
                              ? Prisma.DbNull
                              : ({
                                    weekly: weekly ?? {},
                                    exceptions,
                                } as Prisma.InputJsonValue),
                  }
                : {}),
            ...(cabinetVerified ? { cabinetVerifiedAt: now } : {}),
            ...(contactChanged ? { ...contact, facilities } : {}),
            ...(locationChanged ? location : {}),
        };
        await tx.arcadePublicDetails.upsert({
            where: { arcadeId },
            create: {
                arcadeId,
                slug: String(arcadeId),
                ...PUBLIC_DETAILS_DEFAULTS,
                ...data,
            },
            update: data,
        });
    }

    return details?.slug ?? String(arcadeId);
}

function cabinetMismatch(): ArcadeActionResult {
    return {
        success: false,
        message: CABINET_MISMATCH_MESSAGE,
        fieldErrors: { cabinets: [CABINET_MISMATCH_MESSAGE] },
    };
}

// 사진 관리(arcadePhotoAdminService)도 같은 캐시와 경로를 새로 고칩니다.
export function refreshArcades(includeProfiles: boolean, slug: string) {
    updateTag(CACHE_TAGS.arcades);
    if (includeProfiles) updateTag(CACHE_TAGS.userProfiles);
    revalidatePath("/admin/arcades");
    for (const path of ["/gamecenter", `/gamecenter/${slug}`]) {
        revalidatePath(path);
        for (const locale of SUPPORTED_LOCALES)
            revalidatePath(localizePath(path, locale));
    }
}

export async function createArcade(
    formData: FormData
): Promise<ArcadeActionResult> {
    await requireAdmin();
    const result = arcadeFormSchema.safeParse(
        arcadeFormInputFromFormData(formData)
    );
    if (!result.success) {
        return invalidArcadeInput(result.error);
    }

    let slug: string;
    try {
        const now = new Date();
        slug = await db.$transaction(async (tx) => {
            const arcade = await tx.arcade.create({
                data: arcadeData(result.data),
                select: { id: true },
            });
            return syncPublicFacts(tx, arcade.id, result.data, now);
        });
    } catch (error) {
        if (error instanceof CabinetMismatchError) return cabinetMismatch();
        logServerError(error, {
            event: "admin.arcade.create.failed",
            routePath: "/admin/arcades",
            routeType: "action",
        });
        return {
            success: false,
            message: "오락실을 추가하지 못했습니다.",
        };
    }

    refreshArcades(false, slug);
    return { success: true, message: "오락실을 추가했습니다." };
}

export async function updateArcade(
    formData: FormData
): Promise<ArcadeActionResult> {
    await requireAdmin();
    const result = arcadeUpdateSchema.safeParse(
        arcadeUpdateInputFromFormData(formData)
    );
    if (!result.success) {
        return invalidArcadeInput(result.error);
    }
    const { id, ...input } = result.data;

    let slug: string;
    try {
        const now = new Date();
        slug = await db.$transaction(async (tx) => {
            await tx.arcade.update({
                where: { id },
                data: { ...arcadeData(input), isActive: input.isActive },
            });
            return syncPublicFacts(tx, id, input, now);
        });
    } catch (error) {
        if (error instanceof CabinetMismatchError) return cabinetMismatch();
        logServerError(error, {
            event: "admin.arcade.update.failed",
            routePath: "/admin/arcades",
            routeType: "action",
        });
        return {
            success: false,
            message: "오락실 정보를 저장하지 못했습니다.",
        };
    }

    refreshArcades(true, slug);
    return { success: true, message: "오락실 정보를 저장했습니다." };
}
