"use client";

import { Ban, ChevronRight } from "lucide-react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";

import { FACILITY_ICON_MAP } from "./arcade-traits";

type Facility = PublicArcade["facilities"][number];

const INTERIOR: Facility[] = [
    "parking",
    "basket",
    "restroom",
    "air_conditioner",
    "wifi",
    "locker",
    "smoking",
];
const EQUIPMENT: Facility[] = ["card_sales", "gloves"];
const ABSENT_SECTIONS = ["parking", "smoking"] as const;

export type FacilityNotes = Partial<Record<string, string>>;

function FacilityGrid({ keys }: { keys: Facility[] }) {
    const t = useTranslations();
    return (
        <ul className="nl-arcade-facility-grid">
            {keys.map((key) => {
                const Icon = FACILITY_ICON_MAP[key];
                return (
                    <li key={key}>
                        <Icon className="nl-icon nl-icon--large" aria-hidden />
                        <span className="nl-caption">
                            {t(`arcades.facility.${key}`)}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

export function ArcadeFacilityOverview({
    facilities,
    onViewAll,
}: {
    facilities: Facility[];
    onViewAll: () => void;
}) {
    const t = useTranslations();
    if (!facilities.length) return null;
    return (
        <section className="nl-arcade-panel__section">
            <h2 className="nl-section-title">{t("arcades.facilities")}</h2>
            <FacilityGrid keys={facilities.slice(0, 4)} />
            {facilities.length > 4 ? (
                <div className="nl-arcade-facility-more">
                    <ActionButton variant="secondary" onClick={onViewAll}>
                        {t("arcades.facilityViewAll", {
                            count: facilities.length,
                        })}
                        <ChevronRight className="nl-icon-small" aria-hidden />
                    </ActionButton>
                </div>
            ) : null}
        </section>
    );
}

export function ArcadeFacilityTab({
    facilities,
    absent = [],
    notes = {},
}: {
    facilities: Facility[];
    absent?: string[];
    notes?: FacilityNotes;
}) {
    const t = useTranslations();
    const interior = INTERIOR.filter((key) => facilities.includes(key));
    const equipment = EQUIPMENT.filter((key) => facilities.includes(key));
    const absentKeys = ABSENT_SECTIONS.filter((key) => absent.includes(key));
    const sections: React.ReactNode[] = [];
    if (interior.length)
        sections.push(
            <section key="interior" className="nl-arcade-panel__section">
                <h2 className="nl-section-title">
                    {t("arcades.facilityGroup.interior")}
                </h2>
                <FacilityGrid keys={interior} />
            </section>
        );
    if (equipment.length)
        sections.push(
            <section key="equipment" className="nl-arcade-panel__section">
                <h2 className="nl-section-title">
                    {t("arcades.facilityGroup.equipment")}
                </h2>
                <FacilityGrid keys={equipment} />
            </section>
        );
    for (const key of absentKeys)
        sections.push(
            <section key={key} className="nl-arcade-panel__section">
                <h2 className="nl-section-title">
                    {t(`arcades.facilityGroup.${key}`)}
                </h2>
                <p className="nl-arcade-facility-absent nl-emphasis-label">
                    <Ban className="nl-icon" aria-hidden />
                    {t(`arcades.facilityAbsent.${key}`)}
                </p>
                {notes[key] ? <p className="nl-control">{notes[key]}</p> : null}
            </section>
        );
    return (
        <>
            {sections.map((section, index) => (
                <div key={index}>
                    {index > 0 ? (
                        <div className="nl-arcade-panel__band" aria-hidden />
                    ) : null}
                    {section}
                </div>
            ))}
        </>
    );
}
