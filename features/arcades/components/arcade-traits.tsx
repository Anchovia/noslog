"use client";
import {
    Armchair,
    Camera,
    Cigarette,
    CreditCard,
    Ellipsis,
    Hand,
    Headphones,
    Lock,
    type LucideIcon,
    Monitor,
    Piano,
    Radio,
    ShoppingBasket,
    SquareParking,
    Volume2,
    Wifi,
} from "lucide-react";
import type { ComponentType } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import AirConditionerIcon from "@/components/ui/air-conditioner-icon";
import RestroomIcon from "@/components/ui/restroom-icon";
import {
    ARCADE_CABINET_FEATURES,
    ARCADE_CABINET_TAGS,
} from "@/features/arcades/arcade-details";
import type {
    ArcadeCabinet,
    PublicArcade,
} from "@/features/arcades/schemas/public-arcade-schema";
import type { MessageKey } from "@/lib/i18n/messages";

/**
 * 오락실 시설, 기체 태그, 기체 특징을 보여 줍니다.
 * 있다 / 없다는 아이콘 + 글자(시설, 태그)로, 정도는 정해진 보기 키-값(특징)으로 보여 줍니다. 입력한 것만 보여 주고, 없으면 자리도 없습니다.
 */
const FACILITY_ICONS: Record<
    PublicArcade["facilities"][number],
    ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
    parking: SquareParking,
    smoking: Cigarette,
    wifi: Wifi,
    restroom: RestroomIcon,
    card_sales: CreditCard,
    locker: Lock,
    basket: ShoppingBasket,
    air_conditioner: AirConditionerIcon,
    gloves: Hand,
};

const CABINET_TAG_ICONS: Record<ArcadeCabinet["tags"][number], LucideIcon> = {
    broadcast: Radio,
    headphone: Headphones,
    seat: Armchair,
    card_payment: CreditCard,
};

const FEATURE_ICONS = {
    keyWeight: Piano,
    screenLag: Monitor,
    soundVolume: Volume2,
} as const satisfies Record<keyof ArcadeCabinet["features"], LucideIcon>;

// 특징 보기의 번역 키는 항목마다 보기가 달라 조합 대신 표로 둡니다(없는 조합을 타입으로 막습니다).
export const FACILITY_ICON_MAP = FACILITY_ICONS;

export const FEATURE_VALUE_KEYS = {
    keyWeight: {
        light: "arcades.feature.keyWeight.light",
        normal: "arcades.feature.keyWeight.normal",
        heavy: "arcades.feature.keyWeight.heavy",
    },
    screenLag: {
        low: "arcades.feature.screenLag.low",
        normal: "arcades.feature.screenLag.normal",
        high: "arcades.feature.screenLag.high",
    },
    soundVolume: {
        low: "arcades.feature.soundVolume.low",
        normal: "arcades.feature.soundVolume.normal",
        high: "arcades.feature.soundVolume.high",
    },
} as const satisfies {
    [K in keyof ArcadeCabinet["features"]]: Record<
        NonNullable<ArcadeCabinet["features"][K]>,
        MessageKey
    >;
};

/** 기체 카드 안 태그이며 아이콘 16, 글자 metadata 흐림입니다(위치 메모, 확인 시각과 같은 급). */
export function CabinetTags({ tags }: { tags: ArcadeCabinet["tags"] }) {
    const t = useTranslations();
    if (!tags.length) return null;
    return (
        <ul
            className="nl-arcade-cabinet__tags nl-metadata nl-muted"
            aria-label={t("arcades.cabinetTags")}
        >
            {tags.map((tag) => {
                const Icon = CABINET_TAG_ICONS[tag];
                return (
                    <li key={tag}>
                        <Icon className="nl-icon-small" aria-hidden />
                        {t(`arcades.cabinetTag.${tag}`)}
                    </li>
                );
            })}
        </ul>
    );
}

export function CabinetFeatures({
    features,
    note,
    cameraNote = null,
    heading = false,
    tags,
}: {
    features: ArcadeCabinet["features"];
    note: string | null;
    cameraNote?: string | null;
    heading?: boolean;
    tags?: ArcadeCabinet["tags"];
}) {
    const t = useTranslations();
    const valueKey = {
        keyWeight: features.keyWeight
            ? FEATURE_VALUE_KEYS.keyWeight[features.keyWeight]
            : null,
        screenLag: features.screenLag
            ? FEATURE_VALUE_KEYS.screenLag[features.screenLag]
            : null,
        soundVolume: features.soundVolume
            ? FEATURE_VALUE_KEYS.soundVolume[features.soundVolume]
            : null,
    };
    const rows = ARCADE_CABINET_FEATURES.flatMap((feature) => {
        const message = valueKey[feature.key];
        return message ? [{ key: feature.key, message }] : [];
    });
    if (!rows.length && !note && !cameraNote && !tags) return null;
    return (
        <>
            {heading ? (
                <h2 className="nl-section-title">
                    {t("arcades.cabinetFeatures")}
                </h2>
            ) : null}
            <div
                className="nl-arcade-cabinet__features nl-control"
                role="group"
                aria-label={t("arcades.cabinetFeatures")}
            >
                {rows.map((row) => {
                    const Icon = FEATURE_ICONS[row.key];
                    return (
                        <div
                            key={row.key}
                            className="nl-arcade-cabinet__feature"
                        >
                            <span>
                                <Icon className="nl-icon-small" aria-hidden />
                                {t(`arcades.feature.${row.key}`)}
                            </span>
                            <span className="nl-caption nl-arcade-cabinet__feature-value">
                                {t(row.message)}
                            </span>
                        </div>
                    );
                })}
                {tags
                    ? ARCADE_CABINET_TAGS.map(({ value: tag }) => {
                          const Icon = CABINET_TAG_ICONS[tag];
                          return (
                              <div
                                  key={tag}
                                  className="nl-arcade-cabinet__feature"
                              >
                                  <span>
                                      <Icon
                                          className="nl-icon-small"
                                          aria-hidden
                                      />
                                      {t(`arcades.cabinetTag.${tag}`)}
                                  </span>
                                  <span className="nl-caption nl-arcade-cabinet__feature-value">
                                      {t(
                                          tags.includes(tag)
                                              ? "arcades.tagYes"
                                              : "arcades.tagNo"
                                      )}
                                  </span>
                              </div>
                          );
                      })
                    : null}
                {[
                    { key: "camera", Icon: Camera, text: cameraNote },
                    { key: "featureNote", Icon: Ellipsis, text: note },
                ].map(({ key, Icon, text }) =>
                    text ? (
                        <div key={key} className="nl-arcade-cabinet__feature">
                            <span>
                                <Icon className="nl-icon-small" aria-hidden />
                                {t(
                                    key === "camera"
                                        ? "arcades.feature.camera"
                                        : "arcades.featureNote"
                                )}
                            </span>
                            <span className="nl-caption nl-arcade-cabinet__feature-value">
                                {text}
                            </span>
                        </div>
                    ) : null
                )}
            </div>
        </>
    );
}
