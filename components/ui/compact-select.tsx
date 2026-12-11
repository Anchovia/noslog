"use client";

import "@/lib/input-modality";

import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { SelectFrame } from "@/components/ui/select-frame";
import { cn } from "@/lib/cn";

export default function CompactSelect<Value extends string>({
    value,
    onValueChange,
    label,
    options,
    disabled = false,
    outlined = false,
    pill = false,
    size,
    id,
    className,
    container,
    icon,
}: {
    value: Value;
    onValueChange: (value: Value) => void;
    label: string;
    options: {
        value: Value;
        label: string;
        shortLabel?: string;
        disabled?: boolean;
    }[];
    disabled?: boolean;
    outlined?: boolean;
    pill?: boolean;
    /** 결과 줄처럼 한 단계 작은 곳에 씁니다. 높이는 기본과 같은 32입니다. */
    size?: "sm";
    id?: string;
    className?: string;
    /** 목록을 띄울 곳입니다. 기본은 문서 끝이고 브라우저 전체화면 안에서는 그 요소를 넘깁니다(밖에 뜨면 안 보입니다). */
    container?: HTMLElement | null;
    icon?: ReactNode;
}) {
    const selected = options.find((option) => option.value === value);
    return (
        <SelectFrame
            value={value}
            onValueChange={(next) => onValueChange(next as Value)}
            disabled={disabled}
            menuClassName="nl-select-menu"
            container={container}
            trigger={
                <Select.Trigger
                    id={id}
                    className={cn(
                        "nl-compact-select nl-control",
                        outlined && "nl-compact-select--outlined",
                        pill && "nl-compact-select--pill",
                        size === "sm" && "nl-compact-select--compact",
                        className
                    )}
                    aria-label={label}
                >
                    {icon}
                    <Select.Value>
                        {selected?.shortLabel ?? selected?.label}
                    </Select.Value>
                    <Select.Icon>
                        <ChevronDown aria-hidden />
                    </Select.Icon>
                </Select.Trigger>
            }
        >
            {options.map((option) => (
                <Select.Item
                    key={option.value}
                    value={option.value}
                    disabled={option.disabled}
                    className="nl-select-option"
                >
                    <Select.ItemText>{option.label}</Select.ItemText>
                    <Select.ItemIndicator>
                        <Check className="nl-icon-small" aria-hidden />
                    </Select.ItemIndicator>
                </Select.Item>
            ))}
        </SelectFrame>
    );
}
