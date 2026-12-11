"use client";

import "@/lib/input-modality";

import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import type { Ref } from "react";

import { SelectFrame } from "@/components/ui/select-frame";
import { cn } from "@/lib/cn";

// Radix 항목은 빈 문자열 값을 쓸 수 없어서 "" 선택지(전국 등)는 안에서만 이 값으로 바꿔 씁니다.
const EMPTY = "__nl-select-empty__";
const toItem = (value: string) => (value === "" ? EMPTY : value);
const fromItem = (value: string) => (value === EMPTY ? "" : value);

export interface SelectOption {
    value: string;
    label: string;
    disabled?: boolean;
}

/**
 * 폼 셀렉트입니다. 트리거는 입력칸과 같은 모양이고, 목록은 정렬 메뉴와 같은 한 모양입니다
 * (선택한 항목은 면, 굵기, 오른쪽 체크로 나타냅니다)
 */
export function Select({
    value,
    onValueChange,
    options,
    placeholder,
    disabled,
    invalid,
    onBlur,
    triggerRef,
    id,
    className,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
}: {
    /** option value와 같은 제어 값입니다. 빈 문자열 옵션도 지원합니다. */
    value: string;
    /** 선택한 외부 string 값을 전달합니다. 내부 sentinel은 노출하지 않습니다. */
    onValueChange: (value: string) => void;
    options: readonly SelectOption[];
    placeholder?: string;
    disabled?: boolean;
    invalid?: boolean;
    onBlur?: () => void;
    /** RHF field.ref와 오류 포커스를 연결할 실제 트리거 button ref 입니다. */
    triggerRef?: Ref<HTMLButtonElement>;
    id?: string;
    className?: string;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    "aria-describedby"?: string;
}) {
    const hasEmpty = options.some((option) => option.value === "");
    return (
        <SelectFrame
            value={value === "" && !hasEmpty ? "" : toItem(value)}
            onValueChange={(next) => onValueChange(fromItem(next))}
            disabled={disabled}
            menuClassName="nl-select-menu nl-select-menu--field"
            trigger={
                <SelectPrimitive.Trigger
                    ref={triggerRef}
                    id={id}
                    className={cn("nl-input nl-select", className)}
                    aria-label={ariaLabel}
                    aria-labelledby={ariaLabelledBy}
                    aria-describedby={ariaDescribedBy}
                    aria-invalid={invalid || undefined}
                    onBlur={onBlur}
                >
                    <SelectPrimitive.Value placeholder={placeholder} />
                    <SelectPrimitive.Icon asChild>
                        <ChevronDown className="nl-icon-small" aria-hidden />
                    </SelectPrimitive.Icon>
                </SelectPrimitive.Trigger>
            }
        >
            {options.map((option) => (
                <SelectPrimitive.Item
                    key={toItem(option.value)}
                    value={toItem(option.value)}
                    disabled={option.disabled}
                    className="nl-select-option"
                >
                    <SelectPrimitive.ItemText>
                        {option.label}
                    </SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator>
                        <Check className="nl-icon-small" aria-hidden />
                    </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
            ))}
        </SelectFrame>
    );
}
