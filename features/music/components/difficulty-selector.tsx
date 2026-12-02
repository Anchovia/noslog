"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { MusicInfo } from "@/features/music/types/music-detail";
import { type Difficulty, difficultyKey } from "@/lib/music/difficulty";

const short: Record<Difficulty, string> = {
    Normal: "N",
    Hard: "H",
    Expert: "EX",
    Real: "R",
};

export default function DifficultySelector({
    music,
    value,
    onValueChange,
}: {
    music: MusicInfo;
    value: Difficulty;
    onValueChange: (difficulty: Difficulty) => void;
}) {
    const t = useTranslations();
    const difficulties: Difficulty[] = [
        "Normal",
        "Hard",
        "Expert",
        ...(music.real ? ["Real" as const] : []),
    ];
    return (
        <SegmentedControl
            className="nl-difficulty-selector nl-segments--dense"
            label={t("music.difficulty")}
            value={value}
            onValueChange={onValueChange}
            options={difficulties.map((difficulty) => ({
                value: difficulty,
                label: (
                    <>
                        <span
                            lang="en"
                            className="nl-difficulty-selector__name"
                            data-short={short[difficulty]}
                        >
                            {difficulty}
                        </span>
                        <span
                            className={`nl-metric-value nl-level--${difficulty.toLowerCase()}`}
                        >
                            {music[difficultyKey(difficulty)]}
                        </span>
                    </>
                ),
            }))}
        />
    );
}
