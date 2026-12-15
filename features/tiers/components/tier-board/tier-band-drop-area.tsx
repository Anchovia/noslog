import { useDndContext, useDroppable } from "@dnd-kit/core";
import { SortableContext, type SortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatTierValue } from "@/lib/tiers/tier-scope";

import SortableTierChart from "./sortable-tier-chart";
import type { TierBandData } from "./tier-board-types";
import { getBandDropId, getEntryDragId } from "./tier-board-utils";

interface TierBandDropAreaProps {
    band: TierBandData;
    selectedEntryId: number | null;
    searchOpen: boolean;
    onSelectEntry: (id: number) => void;
    onOpenSearch: () => void;
}

// 끄는 동안 다른 채보는 비켜나지 않습니다. 놓을 때 한 번에 바뀌고 놓일 구간만 강조합니다.
const stayInPlace: SortingStrategy = () => null;

// 상수 구간의 채보 배치와 추가 슬롯을 한곳에서 관리합니다.
export default function TierBandDropArea({
    band,
    selectedEntryId,
    searchOpen,
    onSelectEntry,
    onOpenSearch,
}: TierBandDropAreaProps) {
    const { setNodeRef, isOver } = useDroppable({
        id: getBandDropId(band.id),
        data: { type: "band", bandId: band.id },
    });
    // 구간 안 채보 위에 있어도 그 구간에 놓이므로 구간을 강조합니다.
    const { over } = useDndContext();
    const dropTarget = isOver || over?.data.current?.bandId === band.id;

    return (
        <div
            ref={setNodeRef}
            className={cn(
                "flex min-h-nl-64 flex-wrap items-center gap-nl-8 p-nl-12 transition-colors duration-nl-state",
                dropTarget && "bg-nl-surface"
            )}
        >
            <SortableContext
                items={band.entries.map((entry) => getEntryDragId(entry.id))}
                strategy={stayInPlace}
            >
                {band.entries.map((entry) => (
                    <SortableTierChart
                        key={entry.id}
                        entry={entry}
                        bandId={band.id}
                        selected={selectedEntryId === entry.id}
                        onSelect={() => onSelectEntry(entry.id)}
                    />
                ))}
            </SortableContext>
            <button
                type="button"
                onClick={onOpenSearch}
                aria-label={`${formatTierValue(band.value)} 구간에 채보 추가`}
                title="채보 추가"
                className={cn(
                    "nl-hover-layer flex size-nl-48 shrink-0 cursor-pointer items-center justify-center rounded-nl-control border-nl-stroke border-dashed border-nl-input text-nl-disabled",
                    searchOpen &&
                        "border-nl-difficulty-real text-nl-difficulty-real"
                )}
            >
                <Plus className="nl-icon-small" />
            </button>
        </div>
    );
}
