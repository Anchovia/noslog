"use client";

import { useMemo, useRef, useState } from "react";

import {
    resetBingoProgress,
    setBingoCellCompletion,
} from "@/app/(site)/bingo/[id]/actions";
import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import { getBingoProgress } from "@/features/bingos/bingo";
import type {
    BingoDetail,
    BingoMission,
} from "@/features/bingos/schemas/public-bingo-schema";

export function useBingoProgress(bingo: BingoDetail) {
    const locale = useLocale();
    const t = useTranslations();
    const [completed, setCompleted] = useState(
        () => new Set(bingo.completedCellIds)
    );
    const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
    const pendingRef = useRef(new Set<number>());
    const resettingRef = useRef(false);
    const [resetting, setResetting] = useState(false);
    const [resetError, setResetError] = useState("");
    const [hasSavedProgress, setHasSavedProgress] = useState(
        Boolean(bingo.hasSavedProgress || bingo.completedCellIds.length)
    );
    const [failed, setFailed] = useState<{
        cellId: number;
        next: boolean;
        message: string;
    } | null>(null);
    const [message, setMessage] = useState("");
    const [selected, setSelected] = useState<number | null>(null);
    const progress = useMemo(
        () =>
            getBingoProgress(
                bingo.cells.map((cell) => ({
                    ...cell,
                    isCompleted: completed.has(cell.id),
                }))
            ),
        [bingo.cells, completed]
    );

    // 칸이나 행을 선택하면 제자리 상세 카드의 내용만 바꿉니다. 스크롤하지 않습니다.
    function select(cell: BingoMission) {
        setSelected(cell.id);
    }
    const linePositions = useMemo(
        () => new Set(progress.completedLinePositions.flat()),
        [progress.completedLinePositions]
    );

    async function save(cellId: number, next: boolean) {
        if (
            !bingo.isAuthenticated ||
            resettingRef.current ||
            pendingRef.current.has(cellId)
        )
            return;
        const before = completed.has(cellId);
        pendingRef.current.add(cellId);
        setPending(new Set(pendingRef.current));
        setFailed(null);
        setMessage("");
        setSelected(cellId);
        setCompleted((current) => {
            const updated = new Set(current);
            if (next) updated.add(cellId);
            else updated.delete(cellId);
            return updated;
        });
        const result = await setBingoCellCompletion(cellId, next, locale).catch(
            () => ({
                success: false as const,
                message: t("bingo.saveError"),
            })
        );
        pendingRef.current.delete(cellId);
        setPending(new Set(pendingRef.current));
        if (!result.success) {
            setCompleted((current) => {
                const updated = new Set(current);
                if (before) updated.add(cellId);
                else updated.delete(cellId);
                return updated;
            });
            setFailed({ cellId, next, message: result.message });
        } else {
            setMessage(t("bingo.saved"));
            setHasSavedProgress(true);
        }
    }
    async function reset() {
        if (
            !bingo.isAuthenticated ||
            resettingRef.current ||
            pendingRef.current.size
        )
            return false;
        resettingRef.current = true;
        setResetting(true);
        setResetError("");
        const response = await resetBingoProgress(bingo.id, locale).catch(
            () => ({
                success: false as const,
                message: t("bingo.resetError"),
            })
        );
        resettingRef.current = false;
        setResetting(false);
        if (!response.success) {
            setResetError(response.message);
            return false;
        }
        setCompleted(new Set());
        setHasSavedProgress(false);
        setFailed(null);
        setMessage(t("bingo.resetSuccess"));
        return true;
    }
    return {
        reset,
        resetting,
        resetError,
        hasSavedProgress,
        completed,
        pending,
        failed,
        message,
        selectedCell: bingo.cells.find((cell) => cell.id === selected) ?? null,
        progress,
        linePositions,
        select,
        save,
    };
}
