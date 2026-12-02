"use client";

import { Check, ChevronLeft, ChevronRight, Undo2, X } from "lucide-react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import IconButton from "@/components/ui/icon-button";
import IntentLink from "@/components/ui/intent-link";
import type { BingoLineKind } from "@/features/bingos/bingo";
import { getBingoLinesCompletedBy } from "@/features/bingos/bingo";
import { getBingoMissionLink } from "@/features/bingos/bingo-plate-utils";
import { useBingoPosition } from "@/features/bingos/components/bingo-coordinate-board";
import BingoPosition from "@/features/bingos/components/bingo-position";
import BingoTermHelp from "@/features/bingos/components/bingo-term-help";
import type { BingoMission } from "@/features/bingos/schemas/public-bingo-schema";

/**
 * 칸 상세 — 누른 칸에 붙는 팝오버(DestinationPanel 계약) 안에 그린다.
 * 이전·다음으로 칸을 옮기면 앵커도 따라가고, 스크롤하지 않으므로 보드가 시야에 남는다.
 */
export default function BingoMissionDetail({
    cell,
    checked,
    busy,
    completedPositions,
    lineRewardNos,
    isAuthenticated,
    onToggle,
    onPrev,
    onNext,
    onClose,
}: {
    cell: BingoMission;
    checked: boolean;
    busy: boolean;
    completedPositions: ReadonlySet<number>;
    lineRewardNos: number;
    isAuthenticated: boolean;
    onToggle: () => void;
    onPrev: () => void;
    onNext: () => void;
    onClose: () => void;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const label = useBingoPosition()(cell.position);
    const missionLink = getBingoMissionLink(cell);
    const linesCompletedBy = isAuthenticated
        ? getBingoLinesCompletedBy(cell.position, completedPositions)
        : [];
    const chance = !checked && linesCompletedBy.length > 0;
    const typeKey =
        cell.missionType === "music"
            ? "bingo.mission.music"
            : cell.missionType === "category"
              ? "bingo.mission.category"
              : cell.missionType === "exam"
                ? "bingo.mission.exam"
                : null;
    const lineName = (line: BingoLineKind) =>
        line.kind === "row"
            ? t("bingo.rowLabel", { row: line.label })
            : line.kind === "column"
              ? t("bingo.columnLabel", { column: line.index })
              : t("bingo.diagonalLabel");
    return (
        <section
            className="nl-bingo-cell-detail"
            aria-label={t("bingo.selectedMission")}
            aria-busy={busy || undefined}
            data-pending={busy || undefined}
        >
            <div className="nl-bingo-cell-detail__head">
                {/* 위치 = 작은 판에서 그 칸만 켬(보이는 좌표 없이, 2026-09-22) — 글은 화면 읽기에만 */}
                <BingoPosition position={cell.position} label={label} />
                {/* 한 줄에 태그는 하나 — 미션 종류는 흐린 메타 글자, 태그는 상태(완료됨 · 찬스)만 */}
                {typeKey ? (
                    <span className="nl-metadata nl-muted">{t(typeKey)}</span>
                ) : null}
                {isAuthenticated && checked ? (
                    <span className="nl-tag nl-tag--strong nl-metadata">
                        {t("bingo.checked")}
                    </span>
                ) : chance ? (
                    <span className="nl-tag nl-tag--strong nl-metadata">
                        {t("bingo.filter.chance")}
                    </span>
                ) : null}
                <span className="nl-bingo-cell-detail__nav">
                    <IconButton label={t("bingo.prevCell")} onClick={onPrev}>
                        <ChevronLeft className="nl-icon" aria-hidden />
                    </IconButton>
                    <IconButton label={t("bingo.nextCell")} onClick={onNext}>
                        <ChevronRight className="nl-icon" aria-hidden />
                    </IconButton>
                    <IconButton label={t("common.close")} onClick={onClose}>
                        <X className="nl-icon" aria-hidden />
                    </IconButton>
                </span>
            </div>
            <p className="nl-body" lang={cell.language}>
                <BingoTermHelp text={cell.challenge} />
            </p>
            {chance ? (
                <p className="nl-body-secondary nl-muted">
                    {t("bingo.cellChanceLine", {
                        line: linesCompletedBy.map(lineName).join(" · "),
                        reward: lineRewardNos.toLocaleString(locale),
                    })}
                </p>
            ) : null}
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
        </section>
    );
}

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
