"use client";

import { type KeyboardEvent, type ReactNode, useRef } from "react";

import { rovingIndex } from "@/components/ui/roving-index";
import { cn } from "@/lib/cn";
import useScrollFade from "@/lib/hooks/use-scroll-fade";
import useSegmentPill from "@/lib/hooks/use-segment-pill";

interface SegmentOption<Value extends string> {
    value: Value;
    label: ReactNode;
    /** 아이콘 전용일 때 보이는 내용. label 은 접근 이름, 툴팁으로 남는다 */
    icon?: ReactNode;
    disabled?: boolean;
}

interface SegmentedControlProps<Value extends string> {
    label: string;
    /** null = 고른 칸 없음: 첫 칸이 탭 순서에 든다 */
    value: Value | null;
    onValueChange: (value: Value) => void;
    options: readonly SegmentOption<Value>[];
    /** 세그먼트를 아이콘만으로 그린다. 라벨은 aria-label, title 로 유지 (Material 3, HIG: 한 컨트롤 안에서 아이콘, 텍스트 혼용 금지) */
    iconOnly?: boolean;
    /** 작은 단계(작은 컨트롤 높이): 결과 줄처럼 상자 없는 인라인 자리 */
    size?: "sm";
    className?: string;
}

export function SegmentedControl<Value extends string>({
    label,
    value,
    onValueChange,
    options,
    iconOnly = false,
    size,
    className,
}: SegmentedControlProps<Value>) {
    const list = useRef<HTMLDivElement>(null);
    useSegmentPill(list, value);
    useScrollFade(list);
    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const enabled = options.filter((option) => !option.disabled);
        const index = enabled.findIndex((option) => option.value === value);
        const direction =
            event.key === "ArrowRight" || event.key === "ArrowDown"
                ? 1
                : event.key === "ArrowLeft" || event.key === "ArrowUp"
                  ? -1
                  : 0;
        const next = rovingIndex(event.key, direction, index, enabled.length);
        if (!enabled.length || next === null) return;
        event.preventDefault();
        const nextOption = enabled[next];
        onValueChange(nextOption.value);
        const buttons = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
                "button:not(:disabled)"
            )
        );
        buttons[next]?.focus();
    }

    return (
        <div
            ref={list}
            role="radiogroup"
            aria-label={label}
            className={cn(
                "nl-segments",
                iconOnly && "nl-segments--icons",
                size === "sm" && "nl-segments--compact",
                className
            )}
            onKeyDown={handleKeyDown}
        >
            {options.map((option, position) => (
                <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={option.value === value}
                    disabled={option.disabled}
                    tabIndex={
                        (
                            value === null
                                ? position === 0
                                : option.value === value
                        )
                            ? 0
                            : -1
                    }
                    className="nl-segments__item"
                    aria-label={
                        iconOnly && typeof option.label === "string"
                            ? option.label
                            : undefined
                    }
                    title={
                        iconOnly && typeof option.label === "string"
                            ? option.label
                            : undefined
                    }
                    onClick={() => onValueChange(option.value)}
                >
                    {iconOnly && option.icon ? (
                        option.icon
                    ) : (
                        // 고른 칸이 굵어져도 칸 폭이 변하지 않게 굵은 글자 폭을 숨겨서 미리 잡는다
                        <span
                            className="nl-segments__stack"
                            data-label={
                                typeof option.label === "string"
                                    ? option.label
                                    : undefined
                            }
                        >
                            <span className="nl-segments__text">
                                {option.label}
                            </span>
                            {typeof option.label === "string" ? null : (
                                <span
                                    className="nl-segments__text nl-segments__reserve"
                                    aria-hidden
                                >
                                    {option.label}
                                </span>
                            )}
                        </span>
                    )}
                </button>
            ))}
        </div>
    );
}
