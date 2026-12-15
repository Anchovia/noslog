"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { useId } from "react";

import type { ChoiceTone } from "@/components/ui/filter-chips";

export default function SelectionList<Value extends string>({
    label,
    options,
    value,
    onValueChange,
    multiple = false,
    hideLabel = false,
}: {
    label: string;
    options: readonly {
        value: Value;
        label: ReactNode;
        disabled?: boolean;
        description?: string;
        /** 글자 색은 칩(FilterChips)과 같은 값입니다. 체크 상자가 선택을 말하므로 선택돼도 색을 유지합니다. */
        tone?: ChoiceTone;
    }[];
    value: readonly Value[];
    onValueChange: (values: Value[]) => void;
    multiple?: boolean;
    /** 바깥(FilterGroup)이 제목을 이미 그렸을 때 씁니다. legend는 접근성 트리에만 남깁니다. */
    hideLabel?: boolean;
}) {
    const id = useId();
    return (
        <fieldset className="nl-selection-list">
            <legend className={hideLabel ? "sr-only" : "nl-emphasis-label"}>
                {label}
            </legend>
            {options.map((option) => (
                <label
                    key={option.value}
                    className="nl-selection-list__option nl-control"
                    data-selected={value.includes(option.value)}
                    data-disabled={option.disabled || undefined}
                    data-tone={option.tone}
                >
                    <input
                        className="sr-only"
                        type={multiple ? "checkbox" : "radio"}
                        name={id}
                        value={option.value}
                        checked={value.includes(option.value)}
                        disabled={option.disabled}
                        aria-describedby={
                            option.description
                                ? `${id}-${option.value}`
                                : undefined
                        }
                        onChange={() =>
                            onValueChange(
                                multiple
                                    ? value.includes(option.value)
                                        ? value.filter(
                                              (item) => item !== option.value
                                          )
                                        : [...value, option.value]
                                    : [option.value]
                            )
                        }
                        onClick={() => {
                            if (!multiple && value.includes(option.value))
                                onValueChange([option.value]);
                        }}
                    />
                    {multiple ? (
                        <span className="nl-check__box" aria-hidden="true">
                            <Check />
                        </span>
                    ) : null}
                    <span className="nl-selection-list__label">
                        {option.label}
                        {option.description ? (
                            <span
                                className="nl-selection-list__description nl-metadata nl-muted"
                                id={`${id}-${option.value}`}
                            >
                                {option.description}
                            </span>
                        ) : null}
                    </span>
                    {!multiple && value.includes(option.value) ? (
                        <Check className="nl-icon-small" aria-hidden />
                    ) : null}
                </label>
            ))}
        </fieldset>
    );
}
