import { describe, expect, it } from "vitest";
import {
    arcadeDirections,
    arcadeDistance,
    arcadeOpenState,
    selectArcades,
    arcadeScheduleHint,
    arcadeTodayHours,
    arcadeWeekHours,
    formatArcadeClose,
    formatArcadeTime,
} from "@/features/arcades/arcade-discovery";
import {
    arcadeCabinetSchema,
    arcadeDiscoverySchema,
    arcadeHoursSchema,
    publicArcadeSchema,
} from "@/features/arcades/schemas/public-arcade-schema";
import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";
import { legacyToPublicArcadeHours } from "@/features/arcades/arcade-details";

const now = new Date("2026-09-07T15:30:00Z"); // Tuesday 00:30 in Tokyo/Seoul.
const base: PublicArcade = {
    id: 1,
    slug: "1",
    name: "ラウンドワン 梅田店",
    nativeLanguage: "ja",
    region: "大阪府",
    locality: "大阪市",
    countryCode: "JP",
    timeZone: "Asia/Tokyo",
    currencyCode: "JPY",
    address: "大阪市北区",
    latitude: 34.7,
    longitude: 135.5,
    phone: null,
    website: null,
    playPrice: 100,
    coinCount: 1,
    creditLabel: null,
    facilities: [],
    facilitiesAbsent: [],
    facilityNotes: {},
    notes: null,
    preferredCount: null,
    cabinets: [],
    cabinetVerifiedAt: null,
    lastCheckedAt: null,
    checkCount: 0,
    hours: {
        weekly: {
            "0": { open: 600, close: 1560 },
            "1": { open: 600, close: 1440 },
        },
        exceptions: {},
    },
    hoursVerifiedAt: "2026-09-01T00:00:00.000Z",
    hoursValidUntil: "2026-10-01T00:00:00.000Z",
    legacyHours: null,
    photos: [],
};
const values = arcadeDiscoverySchema.parse({});

describe("public arcade truth and discovery", () => {
    it("shows today's verified venue-local schedule and preserves overnight notation", () => {
        expect(arcadeTodayHours(base, now)).toEqual({ open: 600, close: 1440 });
        expect(arcadeTodayHours({ ...base, hours: null }, now)).toBeUndefined();
        expect(
            arcadeTodayHours(
                {
                    ...base,
                    hours: {
                        ...base.hours!,
                        exceptions: { "2026-09-08": null },
                    },
                },
                now
            )
        ).toBeNull();
        expect(formatArcadeTime(1560)).toBe("26:00");
    });
    it("writes midnight as 24:00 and past-midnight closing as the next-day clock", () => {
        expect(formatArcadeClose(1440)).toBe("24:00");
        expect(formatArcadeClose(1560)).toBe("02:00");
        expect(formatArcadeClose(1320)).toBe("22:00");
        // Tuesday 12:00 in Tokyo: open until midnight
        expect(
            arcadeScheduleHint(base, new Date("2026-09-08T03:00:00Z"))
        ).toEqual({ kind: "closes", time: "24:00" });
    });
    it("lists seven venue-local days from today with exceptions first", () => {
        const days = arcadeWeekHours(
            {
                ...base,
                hours: { ...base.hours!, exceptions: { "2026-09-09": null } },
            },
            now
        );
        expect(days?.map((day) => day.date)).toEqual([
            "2026-09-08",
            "2026-09-09",
            "2026-09-10",
            "2026-09-11",
            "2026-09-12",
            "2026-09-13",
            "2026-09-14",
        ]);
        expect(days?.[0]).toMatchObject({
            weekday: 1,
            month: 9,
            day: 8,
            today: true,
            exception: false,
            hours: { open: 600, close: 1440 },
        });
        expect(days?.[1]).toMatchObject({ exception: true, hours: null });
        expect(days?.[2].hours).toBeUndefined();
        expect(days?.[6]).toMatchObject({
            weekday: 0,
            hours: { open: 600, close: 1560 },
        });
    });
    it("falls back to legacy weekday hours and is null without any hours", () => {
        const legacy = arcadeWeekHours(
            {
                ...base,
                hours: null,
                legacyHours: {
                    weekly: { tuesday: { open: "10:00", close: "00:00" } },
                },
            },
            now
        );
        expect(legacy?.[0].hours).toEqual({ open: 600, close: 1440 });
        expect(legacy?.[1].hours).toBeUndefined();
        expect(arcadeWeekHours({ ...base, hours: null }, now)).toBeNull();
    });
    it("evaluates overnight hours in the venue time zone", () => {
        expect(arcadeOpenState(base, now)).toBe("open");
        expect(arcadeOpenState(base, new Date("2026-09-07T17:00:00Z"))).toBe(
            "closed"
        );
    });
    it("exceptional closure cancels an overnight opening", () => {
        expect(
            arcadeOpenState(
                {
                    ...base,
                    hours: {
                        ...base.hours!,
                        exceptions: { "2026-09-08": null },
                    },
                },
                now
            )
        ).toBe("closed");
    });
    it("reads entered hours without a verification date or expiry", () => {
        for (const override of [
            { hoursVerifiedAt: null },
            { hoursValidUntil: null },
            { hoursValidUntil: now.toISOString() },
        ]) {
            expect(arcadeOpenState({ ...base, ...override }, now)).toBe("open");
        }
        for (const override of [
            { timeZone: "invalid-zone" },
            { hours: null },
        ]) {
            expect(arcadeOpenState({ ...base, ...override }, now)).toBe(
                "unknown"
            );
        }
    });
    it("carries legacy weekday hours into the public shape", () => {
        const hours = arcadeHoursSchema.parse(
            legacyToPublicArcadeHours({
                weekly: { tuesday: { open: "10:30", close: "05:00" } },
            })
        );
        expect(hours).toEqual({
            weekly: { "1": { open: 630, close: 1740 } },
            exceptions: {},
        });
        // Tuesday 12:00 and Wednesday 02:00 in Tokyo: both inside 10:30 부터 05:00
        expect(
            arcadeOpenState(
                { ...base, hours },
                new Date("2026-09-08T03:00:00Z")
            )
        ).toBe("open");
        expect(
            arcadeOpenState(
                { ...base, hours },
                new Date("2026-09-08T17:00:00Z")
            )
        ).toBe("open");
        expect(legacyToPublicArcadeHours(null)).toBeNull();
        expect(legacyToPublicArcadeHours({ weekly: {} })).toBeNull();
    });
    it("missing hours are unknown rather than a closed day", () => {
        expect(
            arcadeOpenState(
                { ...base, hours: { weekly: {}, exceptions: {} } },
                now
            )
        ).toBe("unknown");
    });
    it("validates overnight intervals and rejects negative or inverted times", () => {
        expect(
            arcadeHoursSchema.safeParse({
                weekly: { "0": { open: 600, close: 1560 } },
            }).success
        ).toBe(true);
        for (const interval of [
            { open: -1, close: 100 },
            { open: 600, close: 100 },
            { open: 0, close: 3000 },
        ]) {
            expect(
                arcadeHoursSchema.safeParse({ weekly: { "0": interval } })
                    .success
            ).toBe(false);
        }
    });
    it("requires a playable cabinet and explanation for condition grades", () => {
        const cabinet = {
            id: 1,
            label: null,
            position: 0,
            availability: "available",
            condition: "caution",
            note: null,
            conditionNote: "Key input misses",
            tags: [],
            features: { keyWeight: null, screenLag: null, soundVolume: null },
            featureNote: null,
            cameraNote: null,
            verifiedAt: now.toISOString(),
            stale: false,
            lastCheckedAt: null,
            checkCount: 0,
            openReports: 0,
            latestReportAt: null,
        };
        expect(arcadeCabinetSchema.safeParse(cabinet).success).toBe(true);
        expect(
            arcadeCabinetSchema.safeParse({
                ...cabinet,
                availability: "unavailable",
            }).success
        ).toBe(false);
        expect(
            arcadeCabinetSchema.safeParse({ ...cabinet, conditionNote: " " })
                .success
        ).toBe(false);
        // 메모를 나누기 전 기체: 이유가 위치 메모에만 있어도 공개 목록에서 빠지지 않는다
        expect(
            arcadeCabinetSchema.safeParse({
                ...cabinet,
                note: "Key input misses",
                conditionNote: null,
            }).success
        ).toBe(true);
    });
    it("forbids disclosure of one- and two-person preference counts", () => {
        expect(publicArcadeSchema.safeParse(base).success).toBe(true);
        for (const preferredCount of [0, 1, 2]) {
            expect(
                publicArcadeSchema.safeParse({ ...base, preferredCount })
                    .success
            ).toBe(false);
        }
        expect(
            publicArcadeSchema.safeParse({ ...base, preferredCount: 3 }).success
        ).toBe(true);
    });
    it("falls back to name sort for a removed or unknown sort without dropping other conditions", () => {
        expect(
            arcadeDiscoverySchema.parse({ q: "짱구", sort: "verified" })
        ).toMatchObject({ q: "짱구", sort: "name" });
        expect(arcadeDiscoverySchema.parse({ sort: "distance" }).sort).toBe(
            "distance"
        );
    });
    it("searches names with Unicode normalization", () => {
        expect(
            selectArcades(
                [base],
                { ...values, q: "ﾗｳﾝﾄﾞﾜﾝ" },
                "en",
                null,
                null,
                now
            )
        ).toEqual([base]);
        expect(
            selectArcades(
                [base],
                { ...values, q: "not found" },
                "en",
                null,
                null,
                now
            )
        ).toEqual([]);
    });
    it("applies open and cabinet filters to one result set", () => {
        expect(
            selectArcades(
                [base],
                { ...values, open: true },
                "ja",
                null,
                null,
                now
            )
        ).toEqual([base]);
        expect(
            selectArcades(
                [base],
                { ...values, available: true },
                "ja",
                null,
                null,
                now
            )
        ).toEqual([]);
        const available = {
            ...base,
            cabinets: [
                arcadeCabinetSchema.parse({
                    id: 1,
                    label: null,
                    position: 0,
                    availability: "available",
                    condition: "good",
                    note: null,
                    conditionNote: null,
                    tags: [],
                    features: {
                        keyWeight: null,
                        screenLag: null,
                        soundVolume: null,
                    },
                    featureNote: null,
                    cameraNote: null,
                    verifiedAt: now.toISOString(),
                    stale: false,
                    lastCheckedAt: null,
                    checkCount: 0,
                    openReports: 0,
                    latestReportAt: null,
                }),
            ],
        };
        expect(
            selectArcades(
                [available],
                { ...values, available: true, open: true },
                "ja",
                null,
                null,
                now
            )
        ).toEqual([available]);
        expect(
            selectArcades(
                [
                    {
                        ...available,
                        cabinets: [{ ...available.cabinets[0], stale: true }],
                    },
                ],
                { ...values, available: true },
                "ja",
                null,
                null,
                now
            )
        ).toEqual([]);
    });
    it("uses explicit geographic bounds and excludes unknown coordinates", () => {
        const bounds = { south: 34, north: 35, west: 135, east: 136 };
        expect(selectArcades([base], values, "ja", null, bounds, now)).toEqual([
            base,
        ]);
        expect(
            selectArcades(
                [base],
                values,
                "ja",
                null,
                { ...bounds, north: 34.1 },
                now
            )
        ).toEqual([]);
        expect(
            selectArcades(
                [{ ...base, latitude: null }],
                values,
                "ja",
                null,
                bounds,
                now
            )
        ).toEqual([]);
    });
    it("distance sorting puts missing coordinates last and never changes preference", () => {
        const origin = { latitude: 34.7, longitude: 135.5 };
        expect(arcadeDistance(base, origin)).toBe(0);
        const distant = { ...base, id: 2, latitude: 35.7 };
        const missing = { ...base, id: 3, latitude: null };
        expect(
            selectArcades(
                [missing, distant, base],
                { ...values, near: true },
                "ja",
                origin,
                null,
                now
            ).map((item) => item.id)
        ).toEqual([1, 2, 3]);
        expect(base.preferredCount).toBeNull();
    });
    it("directions follow venue country independently of UI locale", () => {
        expect(arcadeDirections(base)).toContain("google.com/maps/dir/");
        expect(arcadeDirections({ ...base, countryCode: "KR" })).toContain(
            "map.kakao.com/link/to/"
        );
        expect(
            arcadeDirections({ ...base, latitude: null, longitude: null })
        ).toContain(encodeURIComponent(base.address!));
        expect(
            arcadeDirections({
                ...base,
                latitude: null,
                longitude: null,
                address: null,
            })
        ).toBeNull();
    });
});
