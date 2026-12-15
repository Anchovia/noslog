"use client";

import Image from "next/image";
import { useState } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import IntentLink from "@/components/ui/intent-link";
import {
    arcadeOpenState,
    arcadeScheduleHint,
} from "@/features/arcades/arcade-discovery";
import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";

/** 썸네일 그림의 원본 크기 힌트입니다(next/image). 그리는 크기는 CSS(64 + 24)가 정합니다. */
const THUMB_HINT = 88;

/**
 * 뮤즈캣 오락실 목록 줄입니다. 글은 왼쪽(이름 + 거리 / 태그, 대수 / 주소 / 영업 상태)에, 사진은 오른쪽 88(없으면 면 칸)에 둡니다.
 * 상태 태그(폐업, 고장)는 하나만 보이고 영업 상태는 `영업 중`은 초록, `영업 종료`는 빨강과 시각으로 보입니다.
 */
export default function MusecatListRow({
    arcade,
    href,
    distance,
    nostalgiaCount,
    openFlags,
    closed,
    selected,
    now,
}: {
    arcade: PublicArcade;
    href: string;
    distance: string | null;
    nostalgiaCount: number;
    openFlags: number;
    closed: boolean;
    selected: boolean;
    now: Date;
}) {
    const t = useTranslations();
    const photo = arcade.photos[0];
    const [failed, setFailed] = useState(false);
    const state = closed ? "unknown" : arcadeOpenState(arcade, now);
    const hint = state === "unknown" ? null : arcadeScheduleHint(arcade, now);
    return (
        <IntentLink
            className="nl-musecat-result nl-focus-inset nl-forced-press"
            data-arcade-id={arcade.id}
            data-selected={selected || undefined}
            href={href}
        >
            <span className="nl-stack nl-stack--4">
                <span className="nl-musecat-result__name">
                    <span className="nl-entity-title">{arcade.name}</span>
                    {distance ? (
                        <span className="nl-control nl-muted">{distance}</span>
                    ) : null}
                </span>
                {/* 한 줄에 태그를 하나만 둡니다. 상태 태그(폐업이 고장보다 먼저) 하나와 메타 글자인 대수를 둡니다. */}
                <span className="nl-musecat-result__source">
                    {closed || openFlags ? (
                        <span
                            className="nl-tag nl-tag--status"
                            data-tone="danger"
                        >
                            {closed
                                ? t("musecat.closedTag")
                                : t("musecat.fault.count", {
                                      count: openFlags,
                                  })}
                        </span>
                    ) : null}
                    <span className="nl-control nl-muted">
                        {t("musecat.list.nostalgiaCount", {
                            count: nostalgiaCount,
                        })}
                    </span>
                </span>
                <span className="nl-control nl-muted nl-musecat-result__address">
                    {arcade.address ?? arcade.region}
                </span>
                {state !== "unknown" ? (
                    <span className="nl-control nl-muted">
                        <span
                            className="nl-musecat-result__state"
                            data-open={state}
                        >
                            {t(
                                state === "open"
                                    ? "arcades.open"
                                    : "arcades.closed"
                            )}
                        </span>
                        {hint
                            ? ` · ${t(
                                  hint.kind === "closes"
                                      ? "musecat.list.closesAt"
                                      : "musecat.list.opensAt",
                                  { time: hint.time }
                              )}`
                            : null}
                    </span>
                ) : closed ? null : (
                    // 영업시간이 없으면 같은 자리에 흐린 글자 한 줄을 둡니다(영업 종료 줄처럼)
                    <span className="nl-control nl-muted">
                        {t("musecat.list.hoursUnknown")}
                    </span>
                )}
            </span>
            <span className="nl-musecat-result__thumb" aria-hidden>
                {photo && !failed ? (
                    <Image
                        src={photo.url}
                        width={THUMB_HINT}
                        height={THUMB_HINT}
                        alt=""
                        loading="lazy"
                        onError={() => setFailed(true)}
                    />
                ) : null}
            </span>
        </IntentLink>
    );
}
