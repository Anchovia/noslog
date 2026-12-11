import { z } from "zod";

export const arcadeCabinetSchema = z
    .object({
        id: z.number().int().positive(),
        label: z.string().nullable(),
        position: z.number().int().nonnegative(),
        availability: z.enum(["unknown", "available", "unavailable"]),
        condition: z.enum(["unknown", "good", "normal", "caution"]),
        // 위치 메모는 이름 옆에 보입니다.
        note: z.string().nullable(),
        // 상태 이유는 보통과 주의 상태 라벨의 팝오버에 보입니다. 나누기 전 기체는 이유가 위치 메모에 남아 있습니다.
        conditionNote: z.string().nullable(),
        // 태그(아이콘 + 글자), 특징(정해진 보기, 모르면 null), 기타 글
        tags: z.array(
            z.enum(["broadcast", "headphone", "seat", "card_payment"])
        ),
        features: z.object({
            keyWeight: z.enum(["light", "normal", "heavy"]).nullable(),
            screenLag: z.enum(["low", "normal", "high"]).nullable(),
            soundVolume: z.enum(["low", "normal", "high"]).nullable(),
        }),
        featureNote: z.string().nullable(),
        cameraNote: z.string().nullable(),
        verifiedAt: z.iso.datetime().nullable(),
        stale: z.boolean(),
        // 이용자 가동 확인은 최근 30일 안 마지막 확인 시각과 확인한 사람 수입니다.
        lastCheckedAt: z.iso.datetime().nullable(),
        checkCount: z.number().int().nonnegative(),
        // 처리되지 않은 고장과 상태 신고 수(최근 60일)와 마지막 신고 시각을 담고, 내용은 공개하지 않습니다.
        openReports: z.number().int().nonnegative(),
        latestReportAt: z.iso.datetime().nullable(),
    })
    .superRefine((cabinet, ctx) => {
        if (
            cabinet.availability !== "available" &&
            cabinet.condition !== "unknown"
        ) {
            ctx.addIssue({
                code: "custom",
                path: ["condition"],
                message: "condition_requires_available",
            });
        }
        // 나누기 전 기체는 이유가 위치 메모에 있으므로 둘 중 하나면 됩니다.
        if (
            ["normal", "caution"].includes(cabinet.condition) &&
            !cabinet.conditionNote?.trim() &&
            !cabinet.note?.trim()
        ) {
            ctx.addIssue({
                code: "custom",
                path: ["conditionNote"],
                message: "condition_note_required",
            });
        }
    });

const hoursIntervalSchema = z
    .object({
        open: z.number().int().min(0).max(1439),
        close: z.number().int().min(1).max(2880),
    })
    .refine(({ open, close }) => close > open, {
        message: "hours_interval_invalid",
    });

export const arcadeHoursSchema = z.object({
    // 월요일이 0입니다. null은 확인된 휴무일이고, 키가 없으면 모르는 날입니다.
    weekly: z.partialRecord(
        z.enum(["0", "1", "2", "3", "4", "5", "6"]),
        hoursIntervalSchema.nullable()
    ),
    exceptions: z
        .record(
            z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            hoursIntervalSchema.nullable()
        )
        .default({}),
});

export const publicArcadeSchema = z.object({
    id: z.number().int().positive(),
    slug: z.string().min(1),
    name: z.string().min(1),
    nativeLanguage: z.string().nullable(),
    region: z.string().nullable(),
    locality: z.string().nullable(),
    countryCode: z.string().length(2),
    timeZone: z.string(),
    currencyCode: z.string().length(3),
    address: z.string().nullable(),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    phone: z.string().nullable(),
    website: z.url().nullable(),
    playPrice: z.number().nonnegative().nullable(),
    coinCount: z.number().int().positive().nullable(),
    creditLabel: z.string().nullable(),
    // 시설(아이콘 + 글자, 시설 구역)
    facilities: z.array(
        z.enum([
            "parking",
            "smoking",
            "wifi",
            "restroom",
            "card_sales",
            "locker",
            "basket",
            "air_conditioner",
            "gloves",
        ])
    ),
    facilitiesAbsent: z.array(z.enum(["parking", "smoking"])),
    facilityNotes: z.record(z.string(), z.string()),
    notes: z.string().nullable(),
    preferredCount: z.number().int().min(3).nullable(),
    cabinets: z.array(arcadeCabinetSchema),
    cabinetVerifiedAt: z.iso.datetime().nullable(),
    // 오락실 단위 신선도이며 기체 확인 중 가장 최근 시각과 최근 30일 확인 인원(중복 제거)입니다.
    lastCheckedAt: z.iso.datetime().nullable(),
    checkCount: z.number().int().nonnegative(),
    hours: arcadeHoursSchema.nullable(),
    hoursVerifiedAt: z.iso.datetime().nullable(),
    hoursValidUntil: z.iso.datetime().nullable(),
    legacyHours: z.unknown(),
    photos: z
        .array(
            z.object({
                id: z.number().int().positive(),
                slot: z.number().int().min(0).max(2),
                url: z.url(),
                alt: z.string(),
                capturedAt: z.iso.datetime().nullable(),
            })
        )
        .max(3),
});

export type PublicArcade = z.infer<typeof publicArcadeSchema>;
export type ArcadeCabinet = z.infer<typeof arcadeCabinetSchema>;

export const arcadeDiscoverySchema = z.object({
    q: z.string().max(200).default(""),
    region: z.string().max(100).default(""),
    open: z.boolean().default(false),
    available: z.boolean().default(false),
    // 모르는 값(예전 최근 확인 순 링크 `?sort=verified` 등)은 이름순으로 처리하고 다른 조건까지 초기화하지 않습니다.
    sort: z
        .enum(["distance", "name", "preferred"])
        .default("name")
        .catch("name"),
    /** 내 주변만 보기입니다. 켜지면 현재 위치에서 가까운 순이 먼저이고 그 안에서 sort를 따릅니다. */
    near: z.boolean().default(false),
});
export type ArcadeDiscoveryValues = z.infer<typeof arcadeDiscoverySchema>;
