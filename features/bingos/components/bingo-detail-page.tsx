"use client";

import * as Popover from "@radix-ui/react-popover";
import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type {
    resetBingoProgress,
    setBingoCellCompletion,
} from "@/app/(site)/bingo/[id]/actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import MusicJacket from "@/components/music/music-jacket";
import ActionButton from "@/components/ui/action-button";
import Button from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import IntentLink from "@/components/ui/intent-link";
import ModalDialog from "@/components/ui/modal-dialog";
import { overlayPosition } from "@/components/ui/overlay-position";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import { StatusMessage } from "@/components/ui/status-message";
import { getBingoMissionLink } from "@/features/bingos/bingo-plate-utils";
import BingoCoordinateBoard, {
    useBingoPosition,
} from "@/features/bingos/components/bingo-coordinate-board";
import BingoMissionDetail, {
    BingoSelectedBox,
} from "@/features/bingos/components/bingo-mission-detail";
import BingoTermHelp from "@/features/bingos/components/bingo-term-help";
import { useBingoProgress } from "@/features/bingos/hooks/use-bingo-progress";
import type { BingoDetail } from "@/features/bingos/schemas/public-bingo-schema";
import useMediaQuery from "@/lib/hooks/use-media-query";

export default function BingoDetailPage({
    bingo,
    saveAction,
    resetAction,
}: {
    bingo: BingoDetail;
    saveAction?: typeof setBingoCellCompletion;
    resetAction?: typeof resetBingoProgress;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const state = useBingoProgress(bingo, saveAction, resetAction);
    const [resetOpen, setResetOpen] = useState(false);
    const cancelReset = useRef<HTMLButtonElement>(null);
    const completedPositions = new Set(
        bingo.cells
            .filter((cell) => state.completed.has(cell.id))
            .map((cell) => cell.position)
    );
    const receivedNos =
        state.progress.completedLines * bingo.lineRewardNos +
        (state.progress.completedLines === 12 ? bingo.completionRewardNos : 0);
    const positionText = useBingoPosition();
    // 넓은 화면(1056+, 2026-09-22 E · W1) = 판 | 오른쪽(머리 · 선택 칸 상세 · 미션) 1:1, 칸 상세는 팝오버 대신 오른쪽에 그대로
    const wide = useMediaQuery("(min-width: 1056px)");
    // 넓은 화면은 선택 칸 상자가 비지 않게 첫 칸을 미리 고른다
    const selectedCell =
        state.selectedCell ?? (wide ? (bingo.cells[0] ?? null) : null);
    const selectedId = selectedCell?.id ?? null;
    // 팝오버 앵커 = 선택된 칸 버튼. 이전·다음으로 선택이 바뀌면 앵커도 따라간다
    const [detailOpen, setDetailOpen] = useState(false);
    // Radix Measurable 타입은 null 을 허용하지 않는다 — 선택이 없으면 팝오버가 닫혀 있어 앵커를 읽지 않는다
    const anchor = useRef<HTMLElement>(null!);
    useEffect(() => {
        const cell = state.selected
            ? document.querySelector<HTMLElement>(
                  `.nl-bingo-board [data-cell-id="${state.selected}"]`
              )
            : null;
        if (cell) anchor.current = cell;
    }, [state.selected]);
    return (
        <div className="nl-bingo-detail">
            <div className="nl-bingo-detail__layout">
                {bingo.isAuthenticated ? (
                    <p className="nl-bingo-received nl-control">
                        {t("bingo.received")}{" "}
                        <strong>{receivedNos.toLocaleString(locale)}</strong>
                        {` / ${bingo.rewardNos.toLocaleString(locale)}`}
                    </p>
                ) : null}
                <section
                    className="nl-bingo-sheetcard"
                    aria-labelledby="bingo-title"
                >
                    <div className="nl-bingo-sheetcard__unlock">
                        <div className="nl-bingo-unlock">
                            <span className="nl-body">
                                {t("bingo.unlockCondition")}
                            </span>
                            <span className="nl-bingo-unlock__lines">
                                <strong className="nl-page-title">
                                    {bingo.isAuthenticated
                                        ? `${state.progress.completedLines}/${bingo.requiredLines}`
                                        : bingo.requiredLines}
                                </strong>
                                <span className="nl-body">
                                    {t("bingo.linesUnit")}
                                </span>
                            </span>
                        </div>
                        <div className="nl-bingo-song">
                            <h1
                                className="nl-metric-display"
                                id="bingo-title"
                                tabIndex={-1}
                            >
                                {bingo.title}
                            </h1>
                            {bingo.artist ? (
                                <p className="nl-control nl-bingo-song__artist">
                                    {bingo.artist}
                                </p>
                            ) : null}
                            <MusicJacket
                                appearance="foundation"
                                index={bingo.musicIndex}
                                background={bingo.background}
                                title={bingo.title}
                                className="nl-bingo-song__jacket"
                                fallback={<span />}
                            />
                        </div>
                        <p className="nl-bingo-rewards nl-control">
                            <span>
                                {t("bingo.perLineReward", {
                                    value: bingo.lineRewardNos.toLocaleString(
                                        locale
                                    ),
                                })}
                            </span>
                            <span>
                                {t("bingo.fullReward", {
                                    value: bingo.completionRewardNos.toLocaleString(
                                        locale
                                    ),
                                })}
                            </span>
                        </p>
                    </div>
                    <div className="nl-bingo-sheetcard__sheet">
                        {wide && selectedCell ? (
                            <BingoSelectedBox
                                cell={selectedCell}
                                checked={state.completed.has(selectedCell.id)}
                                busy={state.pending.has(selectedCell.id)}
                                isAuthenticated={bingo.isAuthenticated}
                                onToggle={() =>
                                    void state.save(
                                        selectedCell.id,
                                        !state.completed.has(selectedCell.id)
                                    )
                                }
                            />
                        ) : null}
                        <div className="nl-bingo-board-area">
                            <BingoCoordinateBoard
                                cells={bingo.cells}
                                completed={state.completed}
                                chance={state.progress.richPositions}
                                lines={state.linePositions}
                                selected={selectedId}
                                isAuthenticated={bingo.isAuthenticated}
                                onSelect={(cell) => {
                                    // 열려 있는 칸을 다시 누르면 닫는다 (셀렉트 토글 관례)
                                    if (
                                        detailOpen &&
                                        state.selected === cell.id
                                    ) {
                                        setDetailOpen(false);
                                        return;
                                    }
                                    state.select(cell);
                                    if (wide) return;
                                    const el =
                                        document.querySelector<HTMLElement>(
                                            `.nl-bingo-board [data-cell-id="${cell.id}"]`
                                        );
                                    if (el) anchor.current = el;
                                    setDetailOpen(true);
                                }}
                            />
                            <Popover.Root
                                open={
                                    !wide && detailOpen && Boolean(selectedCell)
                                }
                                onOpenChange={setDetailOpen}
                            >
                                <Popover.Anchor virtualRef={anchor} />
                                {selectedCell ? (
                                    <Popover.Portal>
                                        <div className="noslog-ui">
                                            <Popover.Content
                                                className="nl-floating-panel nl-bingo-cell-popover"
                                                side="bottom"
                                                align="center"
                                                sideOffset={
                                                    overlayPosition.sideOffset
                                                }
                                                collisionPadding={
                                                    overlayPosition.collisionPadding
                                                }
                                                aria-label={t(
                                                    "bingo.selectedMission"
                                                )}
                                                onInteractOutside={(event) => {
                                                    // 다른 칸을 누르는 건 닫기가 아니라 앵커 이동 — 팝오버를 유지하고 선택만 바뀐다
                                                    const target =
                                                        event.target as Element | null;
                                                    if (
                                                        target?.closest(
                                                            ".nl-bingo-board__cell"
                                                        )
                                                    )
                                                        event.preventDefault();
                                                }}
                                                onCloseAutoFocus={(event) => {
                                                    // 앵커가 가상이라 Radix 가 포커스를 되돌릴 곳을 모른다 — 선택한 칸으로
                                                    event.preventDefault();
                                                    anchor.current?.focus();
                                                }}
                                            >
                                                <BingoMissionDetail
                                                    cell={selectedCell}
                                                    checked={state.completed.has(
                                                        selectedCell.id
                                                    )}
                                                    busy={state.pending.has(
                                                        selectedCell.id
                                                    )}
                                                    completedPositions={
                                                        completedPositions
                                                    }
                                                    lineRewardNos={
                                                        bingo.lineRewardNos
                                                    }
                                                    isAuthenticated={
                                                        bingo.isAuthenticated
                                                    }
                                                    onToggle={() =>
                                                        void state.save(
                                                            selectedCell.id,
                                                            !state.completed.has(
                                                                selectedCell.id
                                                            )
                                                        )
                                                    }
                                                    onPrev={() =>
                                                        state.selectRelative(-1)
                                                    }
                                                    onNext={() =>
                                                        state.selectRelative(1)
                                                    }
                                                    onClose={() =>
                                                        setDetailOpen(false)
                                                    }
                                                />
                                            </Popover.Content>
                                        </div>
                                    </Popover.Portal>
                                ) : null}
                            </Popover.Root>
                        </div>
                    </div>
                </section>

                <section
                    className="nl-bingo-missions"
                    aria-labelledby="bingo-missions-title"
                >
                    <div className="nl-heading-row">
                        <h2
                            className="nl-entity-title"
                            id="bingo-missions-title"
                        >
                            {t("bingo.missions")}
                        </h2>
                        {!bingo.isAuthenticated ? (
                            <IntentLink
                                className="nl-heading-link nl-control"
                                href={href(
                                    `/login?returnTo=${encodeURIComponent(href(`/bingo/${bingo.id}`))}`
                                )}
                            >
                                {t("bingo.loginLink")}
                                <ChevronRight aria-hidden />
                            </IntentLink>
                        ) : null}
                    </div>
                    <p className="sr-only" role="status">
                        {state.message}
                    </p>
                    {state.failed ? (
                        // 저장 실패 = 동작 결과 오류 inline + 고스트 M 「다시 시도」(2026-10-01 — 가이드 「상태 메시지」)
                        <StatusMessage
                            severity="danger"
                            role="alert"
                            title={state.failed.message}
                            action={
                                <div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() =>
                                            state.failed &&
                                            void state.save(
                                                state.failed.cellId,
                                                state.failed.next
                                            )
                                        }
                                    >
                                        {t("common.retry")}
                                    </Button>
                                </div>
                            }
                        />
                    ) : null}
                    <ul className="nl-bingo-missions__list">
                        {bingo.cells.map((cell) => {
                            const checked = state.completed.has(cell.id);
                            const busy = state.pending.has(cell.id);
                            const missionLink = getBingoMissionLink(cell);
                            const label = positionText(cell.position);
                            return (
                                <li
                                    key={cell.id}
                                    id={`bingo-mission-${cell.id}`}
                                    className="nl-bingo-mission nl-bleed-row"
                                    tabIndex={-1}
                                    data-selected={selectedId === cell.id}
                                    data-done={bingo.isAuthenticated && checked}
                                    aria-busy={busy}
                                    onFocus={() => state.select(cell)}
                                    onClick={() => state.select(cell)}
                                >
                                    <span
                                        className="nl-bingo-mission__number nl-metric-display"
                                        aria-hidden
                                    >
                                        {cell.position}
                                    </span>
                                    <div className="nl-bingo-mission__text">
                                        <p
                                            className="nl-body"
                                            lang={cell.language}
                                        >
                                            <span className="sr-only">
                                                {label}{" "}
                                            </span>
                                            <BingoTermHelp
                                                text={cell.challenge}
                                            />
                                        </p>
                                        {bingo.isAuthenticated ||
                                        missionLink ? (
                                            <p className="nl-control nl-bingo-mission__state">
                                                {bingo.isAuthenticated ? (
                                                    <span data-state="status">
                                                        {busy
                                                            ? t("bingo.saving")
                                                            : t(
                                                                  checked
                                                                      ? "bingo.missionDone"
                                                                      : "bingo.missionUndone"
                                                              )}
                                                    </span>
                                                ) : null}
                                                {!busy && missionLink ? (
                                                    <>
                                                        {bingo.isAuthenticated
                                                            ? " · "
                                                            : null}
                                                        <IntentLink
                                                            className="nl-bingo-mission__link"
                                                            href={href(
                                                                missionLink
                                                            )}
                                                        >
                                                            {t(
                                                                cell.missionType ===
                                                                    "music"
                                                                    ? "bingo.viewMusic"
                                                                    : "bingo.move"
                                                            )}
                                                        </IntentLink>
                                                    </>
                                                ) : null}
                                            </p>
                                        ) : null}
                                    </div>
                                    {bingo.isAuthenticated ? (
                                        <Checkbox
                                            className="nl-bingo-mission__checkbox"
                                            checked={checked}
                                            disabled={busy || state.resetting}
                                            onChange={() =>
                                                void state.save(
                                                    cell.id,
                                                    !checked
                                                )
                                            }
                                            label={
                                                <span className="sr-only">
                                                    {t(
                                                        checked
                                                            ? "bingo.uncompleteAria"
                                                            : "bingo.completeAria",
                                                        {
                                                            challenge: `${label} ${cell.challenge}`,
                                                        }
                                                    )}
                                                </span>
                                            }
                                        />
                                    ) : null}
                                </li>
                            );
                        })}
                    </ul>
                    {bingo.isAuthenticated ? (
                        <ModalDialog
                            open={resetOpen}
                            onOpenChange={(next) => {
                                if (!state.resetting) setResetOpen(next);
                            }}
                            title={t("bingo.resetTitle")}
                            variant="confirm"
                            className="nl-bingo-reset-dialog"
                            onOpenAutoFocus={(event) => {
                                event.preventDefault();
                                cancelReset.current?.focus();
                            }}
                            trigger={
                                state.hasSavedProgress ? (
                                    <Button
                                        variant="danger"
                                        disabled={
                                            state.pending.size > 0 ||
                                            state.resetting
                                        }
                                    >
                                        {t("bingo.resetTitle")}
                                    </Button>
                                ) : undefined
                            }
                            onCloseAutoFocus={(event) => {
                                if (!state.hasSavedProgress) {
                                    event.preventDefault();
                                    document
                                        .getElementById("bingo-title")
                                        ?.focus();
                                }
                            }}
                            footer={
                                <>
                                    <Button
                                        ref={cancelReset}
                                        variant="secondary"
                                        disabled={state.resetting}
                                        onClick={() => setResetOpen(false)}
                                    >
                                        {t("settings.cancel")}
                                    </Button>
                                    <ActionButton
                                        variant="danger"
                                        busy={state.resetting}
                                        onClick={async () => {
                                            if (await state.reset())
                                                setResetOpen(false);
                                        }}
                                    >
                                        {t("bingo.resetAction")}
                                    </ActionButton>
                                </>
                            }
                        >
                            <p className="nl-control nl-muted">
                                {t("bingo.resetDescription", {
                                    title: bingo.title,
                                    count: state.completed.size,
                                })}
                            </p>
                            {state.resetError ? (
                                <StatusMessage
                                    severity="danger"
                                    role="alert"
                                    title={state.resetError}
                                />
                            ) : null}
                        </ModalDialog>
                    ) : null}
                </section>
            </div>
        </div>
    );
}

export function BingoDetailSkeleton() {
    const t = useTranslations();
    return (
        <div className="nl-bingo-detail" aria-busy="true">
            <LoadingStatus label={t("bingo.loading")} />
            <div className="nl-bingo-detail__layout">
                <section className="nl-bingo-sheetcard">
                    <div className="nl-bingo-sheetcard__unlock">
                        <div className="nl-bingo-unlock">
                            <span className="nl-body">
                                {t("bingo.unlockCondition")}
                            </span>
                            <span className="nl-bingo-unlock__lines">
                                <strong className="nl-page-title">
                                    <SkeletonText
                                        className="nl-page-title"
                                        sample="0"
                                    />
                                </strong>
                                <span className="nl-body">
                                    {t("bingo.linesUnit")}
                                </span>
                            </span>
                        </div>
                        <div className="nl-bingo-song" aria-hidden="true">
                            <div className="nl-metric-display">
                                <SkeletonText
                                    className="nl-metric-display"
                                    width="l"
                                />
                            </div>
                            <div className="nl-control nl-bingo-song__artist">
                                <SkeletonText
                                    className="nl-control"
                                    width="m"
                                />
                            </div>
                            <span className="nl-jacket nl-bingo-song__jacket nl-skeleton" />
                        </div>
                        <p
                            className="nl-bingo-rewards nl-control"
                            aria-hidden="true"
                        >
                            <span>
                                <SkeletonText
                                    className="nl-control"
                                    sample="0000000000"
                                />
                            </span>
                            <span>
                                <SkeletonText
                                    className="nl-control"
                                    sample="0000000000"
                                />
                            </span>
                        </p>
                    </div>
                    <div
                        className="nl-bingo-sheetcard__sheet"
                        aria-hidden="true"
                    >
                        <div className="nl-bingo-board-area">
                            <div className="nl-bingo-board">
                                {Array.from({ length: 25 }, (_, index) => (
                                    <span
                                        key={index}
                                        className="nl-bingo-board__cell"
                                    >
                                        <SkeletonText
                                            className="nl-caption"
                                            width="l"
                                        />
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                <section className="nl-bingo-missions" aria-hidden="true">
                    <div className="nl-heading-row">
                        <h2 className="nl-entity-title">
                            {t("bingo.missions")}
                        </h2>
                    </div>
                    <ul className="nl-bingo-missions__list">
                        {Array.from({ length: 25 }, (_, index) => (
                            <li
                                key={index}
                                className="nl-bingo-mission nl-bleed-row"
                            >
                                <span className="nl-bingo-mission__number nl-metric-display">
                                    {index + 1}
                                </span>
                                <div className="nl-bingo-mission__text">
                                    <SkeletonText className="nl-body" />
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </div>
    );
}
