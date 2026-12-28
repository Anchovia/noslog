import {
    ARCADE_WEEKDAYS,
    normalizeArcadeBusinessHours,
} from "@/features/arcades/arcade-details";
import type {
    ArcadeDiscoveryValues,
    PublicArcade,
} from "@/features/arcades/schemas/public-arcade-schema";
import type {
    ArcadeBounds,
    ArcadeOrigin,
} from "@/features/arcades/types/arcade-geography";

// 날짜 형식기는 만드는 비용이 커서 시간대마다 하나만 만듭니다. 잘못된 시간대는 만들 때 예외가 나서 담기지 않습니다.
function zoneFormatter(options: Intl.DateTimeFormatOptions) {
    const formatters = new Map<string, Intl.DateTimeFormat>();
    return (timeZone: string) => {
        let formatter = formatters.get(timeZone);
        if (!formatter) {
            formatter = new Intl.DateTimeFormat("en-CA", {
                ...options,
                timeZone,
            });
            formatters.set(timeZone, formatter);
        }
        return formatter;
    };
}
const zoneDate = zoneFormatter({
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});
const zoneDateTime = zoneFormatter({
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
});

export function arcadeOpenState(
    arcade: PublicArcade,
    now: Date
): "open" | "closed" | "unknown" {
    // 입력된 영업시간을 그대로 믿습니다. 확인 날짜와 유효 기한은 보지 않습니다(틀리면 이용자 제보로 고칩니다)
    if (!arcade.hours) return "unknown";
    try {
        const parts = zoneDateTime(arcade.timeZone).formatToParts(now);
        const values = Object.fromEntries(
            parts.map(({ type, value }) => [type, value])
        );
        const date = `${values.year}-${values.month}-${values.day}`;
        const calendar = new Date(`${date}T12:00:00Z`);
        const day = (calendar.getUTCDay() + 6) % 7;
        const minutes = Number(values.hour) * 60 + Number(values.minute);
        const weekly = arcade.hours.weekly;
        const today = Object.hasOwn(arcade.hours.exceptions, date)
            ? arcade.hours.exceptions[date]
            : weekly[String(day) as keyof typeof weekly];
        // 예외 휴무는 어제부터 이어지는 자정 넘김 영업도 취소합니다.
        if (Object.hasOwn(arcade.hours.exceptions, date) && today === null)
            return "closed";
        if (today && minutes >= today.open && minutes < today.close)
            return "open";
        calendar.setUTCDate(calendar.getUTCDate() - 1);
        const previousDate = calendar.toISOString().slice(0, 10);
        const previous = Object.hasOwn(arcade.hours.exceptions, previousDate)
            ? arcade.hours.exceptions[previousDate]
            : weekly[String((day + 6) % 7) as keyof typeof weekly];
        if (
            previous &&
            previous.close > 1440 &&
            minutes < previous.close - 1440
        )
            return "open";
        return today === undefined ? "unknown" : "closed";
    } catch {
        return "unknown";
    }
}

export function arcadeDistance(
    arcade: Pick<PublicArcade, "latitude" | "longitude">,
    origin: ArcadeOrigin | null
) {
    if (!origin || arcade.latitude === null || arcade.longitude === null)
        return null;
    const radians = (value: number) => (value * Math.PI) / 180;
    const latitude = radians(arcade.latitude - origin.latitude);
    const longitude = radians(arcade.longitude - origin.longitude);
    const a =
        Math.sin(latitude / 2) ** 2 +
        Math.cos(radians(origin.latitude)) *
            Math.cos(radians(arcade.latitude)) *
            Math.sin(longitude / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

export function arcadeTodayHours(arcade: PublicArcade, now: Date) {
    if (!arcade.hours || arcadeOpenState(arcade, now) === "unknown")
        return undefined;
    const parts = zoneDate(arcade.timeZone).formatToParts(now);
    const values = Object.fromEntries(
        parts.map(({ type, value }) => [type, value])
    );
    const date = `${values.year}-${values.month}-${values.day}`;
    if (Object.hasOwn(arcade.hours.exceptions, date))
        return arcade.hours.exceptions[date];
    const day = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
    return arcade.hours.weekly[String(day) as keyof typeof arcade.hours.weekly];
}

/** 며칠 전인지 셉니다. 0 은 오늘이고 미래 시각은 0 으로 봅니다. */
export function daysAgo(iso: string | null, now: Date) {
    if (!iso) return null;
    const at = new Date(iso).getTime();
    if (!Number.isFinite(at)) return null;
    return Math.max(0, Math.floor((now.getTime() - at) / 86_400_000));
}

export function arcadeCabinetSummary(arcade: PublicArcade) {
    const known = arcade.cabinets.filter(
        (cabinet) => cabinet.availability !== "unknown" && !cabinet.stale
    );
    return {
        total: arcade.cabinets.length,
        known: known.length,
        available: known.filter(
            (cabinet) => cabinet.availability === "available"
        ).length,
        caution: known.filter((cabinet) => cabinet.condition === "caution")
            .length,
        reported: arcade.cabinets.filter((cabinet) => cabinet.openReports > 0)
            .length,
    };
}

/** 오늘 영업의 끝입니다(영업 중이면 마감, 아니면 다음 개점). 예를 들면 23:00까지, 10:00 개점입니다. */
export function arcadeScheduleHint(
    arcade: PublicArcade,
    now: Date
): { kind: "closes" | "opens"; time: string } | null {
    const today = arcadeTodayHours(arcade, now);
    const state = arcadeOpenState(arcade, now);
    if (state === "unknown" || !today) return null;
    if (state === "open")
        return { kind: "closes", time: formatArcadeClose(today.close) };
    return { kind: "opens", time: formatArcadeTime(today.open) };
}

/** 플레이 요금입니다. 예를 들면 500 / 1코인입니다. 요금 정보가 없으면 null 입니다. */
export function formatArcadePrice(
    arcade: Pick<
        PublicArcade,
        "playPrice" | "currencyCode" | "creditLabel" | "coinCount"
    >,
    locale: string,
    coins: (count: number) => string
) {
    if (arcade.playPrice === null) return null;
    const amount = new Intl.NumberFormat(locale, {
        style: "currency",
        currency: arcade.currencyCode,
    }).format(arcade.playPrice);
    const unit =
        arcade.creditLabel ||
        (arcade.coinCount ? coins(arcade.coinCount) : null);
    return unit ? `${amount} / ${unit}` : amount;
}

export function formatArcadeTime(minutes: number) {
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** 마감 시각입니다. 자정은 24:00 이고, 자정을 넘기면 다음 날 실제 시각(26:00, 02:00)입니다. */
export function formatArcadeClose(minutes: number) {
    return formatArcadeTime(minutes === 1440 ? 1440 : minutes % 1440);
}

type ArcadeDayHours = {
    /** 오락실 현지 날짜입니다(YYYY-MM-DD) */
    date: string;
    /** 월요일이 0 입니다. */
    weekday: number;
    month: number;
    day: number;
    today: boolean;
    exception: boolean;
    /** null은 휴무, undefined는 미확인입니다. */
    hours: { open: number; close: number } | null | undefined;
};

/**
 * 오늘부터 7일을 돌려줍니다. 날짜별 예외가 먼저이고, 없으면 요일 기본값, 그것도 없으면 옛 영업시간 형식입니다.
 * 영업시간 정보가 전혀 없으면 null 입니다.
 */
export function arcadeWeekHours(
    arcade: PublicArcade,
    now: Date
): ArcadeDayHours[] | null {
    const legacy = normalizeArcadeBusinessHours(arcade.legacyHours);
    if (!arcade.hours && !legacy) return null;
    let start: string;
    try {
        const parts = zoneDate(arcade.timeZone).formatToParts(now);
        const values = Object.fromEntries(
            parts.map(({ type, value }) => [type, value])
        );
        start = `${values.year}-${values.month}-${values.day}`;
    } catch {
        start = now.toISOString().slice(0, 10);
    }
    const minutes = (value: string) => {
        const [hour, minute] = value.split(":").map(Number);
        return hour * 60 + minute;
    };
    // 옛 형식은 HH:MM 이고 자정 넘김을 마감 < 개점으로 적습니다.
    const legacyHours = (weekday: number) => {
        const old = legacy?.weekly[ARCADE_WEEKDAYS[weekday].key];
        if (!old) return undefined;
        const open = minutes(old.open);
        const close = minutes(old.close);
        return { open, close: close <= open ? close + 1440 : close };
    };
    return Array.from({ length: 7 }, (_, offset) => {
        const calendar = new Date(`${start}T12:00:00Z`);
        calendar.setUTCDate(calendar.getUTCDate() + offset);
        const date = calendar.toISOString().slice(0, 10);
        const weekday = (calendar.getUTCDay() + 6) % 7;
        const exception = Boolean(
            arcade.hours && Object.hasOwn(arcade.hours.exceptions, date)
        );
        let hours: ArcadeDayHours["hours"] = exception
            ? arcade.hours!.exceptions[date]
            : arcade.hours?.weekly[
                  String(weekday) as keyof typeof arcade.hours.weekly
              ];
        if (hours === undefined && !exception) hours = legacyHours(weekday);
        return {
            date,
            weekday,
            month: calendar.getUTCMonth() + 1,
            day: calendar.getUTCDate(),
            today: offset === 0,
            exception,
            hours,
        };
    });
}

const normalized = (value: string) =>
    value.normalize("NFKC").trim().toLocaleLowerCase();

export function selectArcades(
    arcades: PublicArcade[],
    values: ArcadeDiscoveryValues,
    locale: string,
    origin: ArcadeOrigin | null,
    bounds: ArcadeBounds | null,
    now: Date
) {
    const query = normalized(values.q);
    const relevance = (arcade: PublicArcade) => {
        if (!query) return 0;
        const names = [normalized(arcade.name)];
        if (names.some((name) => name === query)) return 3;
        if (names.some((name) => name.startsWith(query))) return 2;
        return [...names, arcade.region, arcade.locality, arcade.address].some(
            (value) => value && normalized(value).includes(query)
        )
            ? 1
            : 0;
    };
    return arcades
        .filter((arcade) => {
            if (query && !relevance(arcade)) return false;
            if (values.region && arcade.region !== values.region) return false;
            if (values.open && arcadeOpenState(arcade, now) !== "open")
                return false;
            if (
                values.available &&
                !arcade.cabinets.some(
                    (cabinet) =>
                        cabinet.availability === "available" && !cabinet.stale
                )
            )
                return false;
            if (bounds) {
                if (arcade.latitude === null || arcade.longitude === null)
                    return false;
                if (
                    arcade.latitude < bounds.south ||
                    arcade.latitude > bounds.north
                )
                    return false;
                if (
                    bounds.west <= bounds.east
                        ? arcade.longitude < bounds.west ||
                          arcade.longitude > bounds.east
                        : arcade.longitude < bounds.west &&
                          arcade.longitude > bounds.east
                )
                    return false;
            }
            return true;
        })
        .sort((a, b) => {
            const byName = a.name.localeCompare(b.name, locale) || a.id - b.id;
            const byDistance = () => {
                const da = arcadeDistance(a, origin);
                const db = arcadeDistance(b, origin);
                if (da === null && db === null) return 0;
                if (da === null) return 1;
                if (db === null) return -1;
                return da - db;
            };
            const chosen =
                values.sort === "preferred"
                    ? (b.preferredCount ?? 0) - (a.preferredCount ?? 0) ||
                      byName
                    : values.sort === "distance"
                      ? byDistance() || byName
                      : byName;
            // 검색어가 있으면 일치도가 먼저입니다.
            const byRelevance = relevance(b) - relevance(a);
            if (byRelevance) return byRelevance;
            if (values.near && origin) {
                const distance =
                    (arcadeDistance(a, origin) ?? Infinity) -
                    (arcadeDistance(b, origin) ?? Infinity);
                if (Number.isFinite(distance) && distance !== 0)
                    return distance;
                if (
                    arcadeDistance(a, origin) === null &&
                    arcadeDistance(b, origin) !== null
                )
                    return 1;
                if (
                    arcadeDistance(b, origin) === null &&
                    arcadeDistance(a, origin) !== null
                )
                    return -1;
            }
            return chosen;
        });
}

export function arcadeDirections(arcade: PublicArcade) {
    const hasCoordinates =
        arcade.latitude !== null && arcade.longitude !== null;
    if (arcade.countryCode === "KR") {
        if (hasCoordinates)
            return `https://map.kakao.com/link/to/${encodeURIComponent(arcade.name)},${arcade.latitude},${arcade.longitude}`;
        return arcade.address
            ? `https://map.kakao.com/link/search/${encodeURIComponent(arcade.address)}`
            : null;
    }
    const destination = hasCoordinates
        ? `${arcade.latitude},${arcade.longitude}`
        : arcade.address;
    return destination
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
        : null;
}

/**
 * 길찾기 메뉴 항목입니다. 국내는 네이버 지도와 카카오맵, 해외는 Google 지도와 Apple 지도를 씁니다.
 * 좌표가 있으면 목적지로, 없으면 주소 검색으로 엽니다. 열 곳이 없으면 빈 목록입니다.
 */
export function arcadeDirectionLinks(arcade: PublicArcade) {
    const hasCoordinates =
        arcade.latitude !== null && arcade.longitude !== null;
    const query = arcade.address ?? arcade.name;
    if (!hasCoordinates && !arcade.address) return [];
    const destination = hasCoordinates
        ? `${arcade.latitude},${arcade.longitude}`
        : query;
    const global = [
        {
            key: "google" as const,
            href: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`,
        },
        {
            key: "apple" as const,
            href: `https://maps.apple.com/?daddr=${encodeURIComponent(destination)}`,
        },
    ];
    // 국내는 네이버와 카카오를 위에 두고 Google과 Apple도 함께 둡니다. 두 국내 앱은 국내 길찾기만 되어 해외에는 두지 않습니다.
    if (arcade.countryCode === "KR") {
        return [
            {
                key: "naver" as const,
                href: `https://map.naver.com/p/search/${encodeURIComponent(query)}`,
            },
            { key: "kakao" as const, href: arcadeDirections(arcade)! },
            ...global,
        ];
    }
    return global;
}
