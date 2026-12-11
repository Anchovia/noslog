"use client";

import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";

import { useTranslations } from "@/components/i18n/locale-provider";
import { SelectFrame } from "@/components/ui/select-frame";
import type { TierBrowserQuery } from "@/features/tiers/schemas/tier-browser-schema";
import {
    normalizeTierModeGoal,
    TIER_MODE_GOALS,
    TIER_MODES,
    tierListLabel,
} from "@/lib/tiers/tier-scope";

type TierList = Pick<TierBrowserQuery, "mode" | "goal">;

const encode = ({ mode, goal }: TierList) => `${mode}:${goal}`;

/**
 * 서열표 제목 스위처는 페이지 제목 자체가 네 서열표를 고르는 셀렉트입니다.
 * 트리거는 제목 글자(page-title)와 꺾쇠 24이고 목록은 셀렉트 목록 규격에 Basic, Recital 두 묶음 소제목을 둡니다.
 * 모드와 목표를 따로 고르지 않아 조합이 많아 보이지 않고, Recital이어도 같은 자리에 같은 모양입니다.
 */
export default function TierListSwitcher({
    value,
    onValueChange,
}: {
    value: TierList;
    onValueChange: (value: TierList) => void;
}) {
    const t = useTranslations();
    const name = (list: TierList) =>
        t("tiers.goalOption", { goal: tierListLabel(list.mode, list.goal) });
    return (
        <SelectFrame
            value={encode(value)}
            onValueChange={(next) => {
                const [mode, goal] = next.split(":") as [
                    TierList["mode"],
                    TierList["goal"],
                ];
                onValueChange({
                    mode,
                    goal: normalizeTierModeGoal(mode, goal),
                });
            }}
            menuClassName="nl-select-menu"
            trigger={
                <Select.Trigger
                    className="nl-tier-switch nl-page-title nl-focus-inset"
                    aria-label={t("tiers.listLabel")}
                >
                    <Select.Value>{name(value)}</Select.Value>
                    <Select.Icon asChild>
                        <ChevronDown aria-hidden />
                    </Select.Icon>
                </Select.Trigger>
            }
        >
            {TIER_MODES.map((mode) => (
                <Select.Group key={mode} className="nl-tier-switch__group">
                    <Select.Label className="nl-tier-switch__heading nl-metadata">
                        {mode === "basic" ? "Basic" : "Recital"}
                    </Select.Label>
                    {TIER_MODE_GOALS[mode].map((goal) => (
                        <Select.Item
                            key={goal}
                            value={encode({ mode, goal })}
                            className="nl-select-option"
                        >
                            <Select.ItemText>
                                {name({ mode, goal })}
                            </Select.ItemText>
                            <Select.ItemIndicator>
                                <Check className="nl-icon-small" aria-hidden />
                            </Select.ItemIndicator>
                        </Select.Item>
                    ))}
                </Select.Group>
            ))}
        </SelectFrame>
    );
}
