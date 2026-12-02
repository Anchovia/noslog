"use client";

import { Info } from "lucide-react";
import { useState } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ModalDialog from "@/components/ui/modal-dialog";
import { PATTERN_AXES } from "@/features/music/schemas/community-schema";

export default function PatternCriteriaDialog() {
    const t = useTranslations();
    const [open, setOpen] = useState(false);
    return (
        <ModalDialog
            open={open}
            onOpenChange={setOpen}
            title={t("pattern.criteria")}
            trigger={
                <button
                    type="button"
                    className="nl-info-trigger"
                    aria-label={t("pattern.criteria")}
                >
                    <Info className="nl-icon-small" aria-hidden />
                </button>
            }
        >
            <p className="nl-control">{t("pattern.computed")}</p>
            <section className="nl-info-section">
                <h3 className="nl-metadata nl-muted">{t("pattern.axes")}</h3>
                <dl className="nl-info-rows">
                    {PATTERN_AXES.map((axis) => (
                        <div key={axis}>
                            <dt className="nl-emphasis-label">
                                {t(`pattern.axis.${axis}`)}
                            </dt>
                            <dd className="nl-control nl-muted">
                                {t(`pattern.computedDefinition.${axis}`)}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>
        </ModalDialog>
    );
}
