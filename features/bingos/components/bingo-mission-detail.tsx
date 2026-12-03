"use client";

import { Check, Undo2 } from "lucide-react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import IntentLink from "@/components/ui/intent-link";
import { getBingoMissionLink } from "@/features/bingos/bingo-plate-utils";
import { useBingoPosition } from "@/features/bingos/components/bingo-coordinate-board";
import BingoTermHelp from "@/features/bingos/components/bingo-term-help";
import type { BingoMission } from "@/features/bingos/schemas/public-bingo-schema";

export function BingoSelectedBox({
    cell,
    checked,
    busy,
    isAuthenticated,
    onToggle,
}: {
    cell: BingoMission;
    checked: boolean;
    busy: boolean;
    isAuthenticated: boolean;
    onToggle: () => void;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const label = useBingoPosition()(cell.position);
    const missionLink = getBingoMissionLink(cell);
    return (
        <section
            className="nl-bingo-selected"
            aria-label={t("bingo.selectedMission")}
            aria-busy={busy || undefined}
        >
            <p className="nl-bingo-selected__head nl-control">
                <span>{t("bingo.missionNo", { number: cell.position })}</span>
                {isAuthenticated ? <span>{checked ? 1 : 0}/1</span> : null}
            </p>
            <p className="nl-body" lang={cell.language}>
                <span className="sr-only">{label} </span>
                <BingoTermHelp text={cell.challenge} />
            </p>
            {isAuthenticated || missionLink ? (
                <div className="nl-bingo-cell-detail__actions">
                    {isAuthenticated ? (
                        <ActionButton
                            variant={checked ? "secondary" : "primary"}
                            busy={busy}
                            busyLabel={t("bingo.saving")}
                            aria-label={t(
                                checked
                                    ? "bingo.uncompleteAria"
                                    : "bingo.completeAria",
                                { challenge: `${label} ${cell.challenge}` }
                            )}
                            onClick={onToggle}
                        >
                            {checked ? (
                                <Undo2 className="nl-icon-small" aria-hidden />
                            ) : (
                                <Check className="nl-icon-small" aria-hidden />
                            )}
                            {t(
                                checked
                                    ? "bingo.markIncomplete"
                                    : "bingo.markComplete"
                            )}
                        </ActionButton>
                    ) : null}
                    {missionLink ? (
                        <IntentLink
                            className="nl-button nl-button--secondary"
                            href={href(missionLink)}
                        >
                            {t(
                                cell.missionType === "music"
                                    ? "bingo.viewMusic"
                                    : "bingo.move"
                            )}
                        </IntentLink>
                    ) : null}
                </div>
            ) : null}
        </section>
    );
}
