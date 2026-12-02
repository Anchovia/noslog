"use client";

import { Check } from "lucide-react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import IntentLink from "@/components/ui/intent-link";
import { daysAgo } from "@/features/arcades/arcade-discovery";
import type {
    ArcadeCabinet,
    PublicArcade,
} from "@/features/arcades/schemas/public-arcade-schema";

import {
    cabinetLabel,
    cabinetState,
    CabinetStateText,
} from "./arcade-cabinet-row";

export default function ArcadeCabinetTile({
    arcade,
    cabinet,
    now,
}: {
    arcade: PublicArcade;
    cabinet: ArcadeCabinet;
    now: Date;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const state = cabinetState(cabinet);
    const running =
        state === "available" || state === "normal" || state === "caution";
    const days = daysAgo(cabinet.lastCheckedAt, now);
    const checked =
        days === null
            ? t("arcades.neverChecked")
            : days === 0
              ? t("arcades.checkedToday")
              : t("arcades.checkedAgo", { count: days });
    return (
        <li>
            <IntentLink
                className="nl-arcade-tile"
                data-state={state}
                href={href(`/gamecenter/${arcade.slug}/cabinets/${cabinet.id}`)}
            >
                <span className="nl-arcade-tile__text">
                    <span className="nl-metadata">
                        {cabinetLabel(cabinet, t)}
                    </span>
                    <span className="nl-control nl-arcade-tile__state">
                        <CabinetStateText cabinet={cabinet} />
                    </span>
                    <span className="nl-metadata">
                        {checked}
                        {cabinet.checkCount
                            ? ` · ${t("arcades.checkedPeople", { count: cabinet.checkCount })}`
                            : ""}
                    </span>
                </span>
                <span
                    className="nl-arcade-tile__mark"
                    data-running={running ? "" : undefined}
                    aria-hidden
                >
                    {running ? <Check className="nl-icon" /> : null}
                </span>
            </IntentLink>
        </li>
    );
}
