import { z } from "zod";

export const arcadeCabinetSchema = z
    .object({
        id: z.number().int().positive(),
        label: z.string().nullable(),
        position: z.number().int().nonnegative(),
        availability: z.enum(["unknown", "available", "unavailable"]),
        condition: z.enum(["unknown", "good", "normal", "caution"]),
        // 위치 메모: 이름 옆
        note: z.string().nullable(),
        // 상태 이유: 보통, 주의 상태 라벨의 팝오버. 나누기 전 기체는 이유가 위치 메모에 남아 있다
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
        // 이용자 가동 확인: 최근 30일 안 마지막 확인 시각과 확인한 사람 수
        lastCheckedAt: z.iso.datetime().nullable(),
        checkCount: z.number().int().nonnegative(),
        // 처리되지 않은 고장, 상태 신고 수(최근 60일)와 마지막 신고 시각: 내용은 공개하지 않는다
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
        // 나누기 전 기체는 이유가 위치 메모에 있으므로 둘 중 하나면 된다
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
    // Monday is zero. null is a verified closed day; a missing key is unknown.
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
    // 시설(아이콘 + 글자, 「시설」 구역)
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
    // 오락실 단위 신선도: 기체 확인 중 가장 최근 시각과 최근 30일 확인 인원(중복 제거)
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
    // 모르는 값(예전 「최근 확인 순」 ?sort=verified 링크 등)은 이름순으로: 다른 조건까지 초기화하지 않는다
    sort: z
        .enum(["distance", "name", "preferred"])
        .default("name")
        .catch("name"),
    /** 내 주변만 보기: 켜지면 현재 위치에서 가까운 순이 먼저, 그 안에서 sort */
    near: z.boolean().default(false),
});
export type ArcadeDiscoveryValues = z.infer<typeof arcadeDiscoverySchema>;
