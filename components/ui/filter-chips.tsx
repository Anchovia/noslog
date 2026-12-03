"use client";

import { Check } from "lucide-react";
import { type ReactNode, useRef } from "react";

import { cn } from "@/lib/cn";
import useScrollFade from "@/lib/hooks/use-scroll-fade";
import useSegmentPill from "@/lib/hooks/use-segment-pill";

/** 항목 글자 색 — 난이도(DU-01 텍스트 램프) · 카테고리(자켓 레이블 색) · 성취(S·FC·Pianist) */
export type ChoiceTone =
    | "normal"
    | "hard"
    | "expert"
    | "real"
    | "pops"
    | "anime"
    | "bm"
    | "org"
    | "var"
    | "cljz"
    | "s"
    | "fc"
    | "pianist";

export interface FilterChipOption<Value extends string> {
    value: Value;
    label: ReactNode;
    /** 항목 옆 보조 수치(개수 등) — metadata 로 그린다 */
    count?: ReactNode;
    disabled?: boolean;
    /** 글자 색. 선택되면 중립으로 돌아간다 */
    tone?: ChoiceTone;
}

/**
 * 짧은 열거를 고르는 토글 칩 (Material 3 filter chip 형태).
 * 작은 컨트롤 높이 · 선택 = 고른 면(surface/control) · 선 없음 + 체크 16 · bold.
 * multiple=false 면 라디오처럼 하나만 유지하고, 선택된 것을 다시 눌러도 해제되지 않는다.
 * row 는 창 · 팝오버 밖에서 늘 보이는 한 줄(줄바꿈 없이 가로 스크롤).
 */
export default function FilterChips<Value extends string>({
    label,
    options,
    value,
    onValueChange,
    multiple = true,
    row = false,
    className,
}: {
    label: string;
    options: readonly FilterChipOption<Value>[];
    value: readonly Value[];
    onValueChange: (values: Value[]) => void;
    multiple?: boolean;
    /** 늘 보이는 한 줄(빙고 목록 상태 칩) — 줄바꿈 대신 넘치면 가로 스크롤 */
    row?: boolean;
    className?: string;
}) {
    const list = useRef<HTMLDivElement>(null);
    useScrollFade(list);
    useSegmentPill(list, value[0] ?? null, !multiple);
    return (
        <div
            ref={list}
            role="group"
            aria-label={label}
            className={cn("nl-chips", row && "nl-chips--row", className)}
        >
            {options.map((option) => {
                const selected = value.includes(option.value);
                return (
                    <button
                        key={option.value}
                        type="button"
                        className="nl-chip nl-control"
                        aria-pressed={selected}
                        disabled={option.disabled}
                        data-tone={option.tone}
                        onClick={() => {
                            if (multiple)
                                onValueChange(
                                    selected
                                        ? value.filter(
                                              (item) => item !== option.value
                                          )
                                        : [...value, option.value]
                                );
                            else if (!selected) onValueChange([option.value]);
                        }}
                    >
                        {selected ? (
                            <Check className="nl-icon-small" aria-hidden />
                        ) : null}
                        <span>{option.label}</span>
                        {option.count !== undefined ? (
                            <span className="nl-chip__count nl-metadata">
                                {option.count}
                            </span>
                        ) : null}
                    </button>
                );
            })}
        </div>
    );
}
