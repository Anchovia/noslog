"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import type { BingoMission } from "@/features/bingos/schemas/public-bingo-schema";

/** 칸 위치 글은 보이는 좌표 없이 화면 읽기에만 5행 1열 꼴로 읽힙니다. */
export function useBingoPosition() {
    const t = useTranslations();
    return (position: number) =>
        t("bingo.position", {
            row: Math.floor((position - 1) / 5) + 1,
            column: ((position - 1) % 5) + 1,
        });
}

export default function BingoCoordinateBoard({
    cells,
    completed,
    chance,
    lines,
    selected,
    isAuthenticated,
    onSelect,
}: {
    cells: BingoMission[];
    completed: ReadonlySet<number>;
    chance: ReadonlySet<number>;
    /** 완성된 줄에 속한 칸입니다. */
    lines: ReadonlySet<number>;
    selected: number | null;
    isAuthenticated: boolean;
    onSelect: (cell: BingoMission) => void;
}) {
    const t = useTranslations();
    const positionText = useBingoPosition();
    // 기본 버튼이라 Tab 순서는 보통과 같고, 선택은 손으로 한 체크를 바꾸지 않습니다.
    return (
        <div
            className="nl-bingo-board"
            role="group"
            aria-label={t("bingo.board")}
        >
            {cells.map((cell) => {
                const checked = isAuthenticated && completed.has(cell.id);
                const rich = isAuthenticated && chance.has(cell.position);
                const inLine = isAuthenticated && lines.has(cell.position);
                return (
                    <button
                        key={cell.id}
                        type="button"
                        className="nl-bingo-board__cell"
                        aria-pressed={selected === cell.id}
                        data-completed={checked}
                        data-cell-id={cell.id}
                        data-chance={rich}
                        data-line={inLine}
                        onClick={() => onSelect(cell)}
                        aria-label={`${positionText(cell.position)} ${cell.challenge}${checked ? ` · ${t("bingo.checked")}` : rich ? ` · ${t("bingo.filter.chance")}` : ""}${inLine ? ` · ${t("bingo.lineComplete")}` : ""}`}
                    >
                        <span
                            className="nl-bingo-board__tag nl-caption"
                            aria-hidden
                        >
                            {checked ? (
                                <strong>{t("bingo.missionDone")}</strong>
                            ) : (
                                cell.position
                            )}
                        </span>
                        <span
                            className="nl-bingo-board__text nl-caption"
                            lang={cell.language}
                        >
                            {cell.challenge}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
