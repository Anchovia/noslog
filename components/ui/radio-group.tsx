"use client";

import type { ReactNode } from "react";
import { useId } from "react";

export default function RadioGroup<Value extends string>({
    label,
    options,
    value,
    onValueChange,
    disabled = false,
    error,
    labelStyle = "section",
}: {
    label: string;
    options: readonly { value: Value; label: ReactNode }[];
    value: Value;
    onValueChange: (value: Value) => void;
    disabled?: boolean;
    /** 고르지 않고 보냈을 때 묶음 아래에 오류 한 줄을 보입니다(FormField와 같은 자리와 모양) */
    error?: ReactNode;
    /** 제목 모양입니다. section은 설정 구역 제목(component-title)이고 field는 창 안 폼의 칸 라벨입니다. */
    labelStyle?: "section" | "field";
}) {
    const id = useId();
    return (
        <fieldset
            className={
                labelStyle === "field"
                    ? "nl-radio-group nl-radio-group--field"
                    : "nl-radio-group"
            }
            disabled={disabled}
        >
            <legend
                className={
                    labelStyle === "field"
                        ? "nl-field__label"
                        : "nl-emphasis-label"
                }
            >
                {label}
            </legend>
            <div>
                {options.map((option) => (
                    <label
                        className="nl-radio-group__option nl-control"
                        key={option.value}
                    >
                        <input
                            type="radio"
                            name={id}
                            value={option.value}
                            checked={value === option.value}
                            aria-describedby={error ? `${id}-error` : undefined}
                            onChange={() => onValueChange(option.value)}
                        />
                        <span>{option.label}</span>
                    </label>
                ))}
            </div>
            {error ? (
                <p
                    id={`${id}-error`}
                    className="nl-field__help nl-field__error"
                    role="alert"
                >
                    {error}
                </p>
            ) : null}
        </fieldset>
    );
}
