"use client";

import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

/**
 * 숫자 스테퍼입니다(Apple 스테퍼이며 대수처럼 작은 정수를 다룹니다). 빼기, 값(단위 포함), 더하기를 한 줄에 놓습니다.
 * 높이는 컨트롤 높이이고 버튼은 정사각이며 경계는 입력칸 선이고 모서리는 control입니다. 값이 바뀌면 화면 읽기에 알립니다.
 */
export default function Stepper({
    value,
    onValueChange,
    min = 0,
    max = Number.POSITIVE_INFINITY,
    unit,
    decrementLabel,
    incrementLabel,
    disabled = false,
    className,
    "aria-labelledby": labelledBy,
}: {
    value: number;
    onValueChange: (value: number) => void;
    min?: number;
    max?: number;
    /** 값 뒤에 붙는 단위입니다(대, 개) */
    unit?: string;
    decrementLabel: string;
    incrementLabel: string;
    disabled?: boolean;
    className?: string;
    "aria-labelledby"?: string;
}) {
    return (
        <div
            className={cn("nl-stepper", className)}
            role="group"
            aria-labelledby={labelledBy}
            aria-disabled={disabled || undefined}
            data-disabled={disabled || undefined}
        >
            <button
                type="button"
                className="nl-stepper__button"
                aria-label={decrementLabel}
                disabled={disabled || value <= min}
                onClick={() => onValueChange(Math.max(min, value - 1))}
            >
                <Minus className="nl-icon" aria-hidden />
            </button>
            <output className="nl-stepper__value nl-control" aria-live="polite">
                {value}
                {unit}
            </output>
            <button
                type="button"
                className="nl-stepper__button"
                aria-label={incrementLabel}
                disabled={disabled || value >= max}
                onClick={() => onValueChange(Math.min(max, value + 1))}
            >
                <Plus className="nl-icon" aria-hidden />
            </button>
        </div>
    );
}
