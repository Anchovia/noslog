"use client";

import * as Tabs from "@radix-ui/react-tabs";
import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";

import useScrollFade from "@/lib/hooks/use-scroll-fade";
import useTabIndicator from "@/lib/hooks/use-tab-indicator";

/**
 * 페이지 안 큰 구역을 바꾸는 1단 밑줄 탭입니다(악곡 상세). 항목이 줄 폭을 나눠 채우고 모든 폭에서 탭이며 넘치면 가로로 스크롤합니다.
 * 높이는 48이고 콘텐츠 폭 전체에 구분선을 두며 글자와 밑줄은 2단 메트릭 탭과 같은 공용 `nl-tabs`를 씁니다.
 */
export default function AreaTabs<Value extends string>({
    value,
    options,
    onValueChange,
    label,
    children,
    busy = false,
}: {
    value: Value;
    options: readonly { value: Value; label: ReactNode }[];
    onValueChange: (value: Value) => void;
    label: string;
    children: ReactNode;
    busy?: boolean;
}) {
    const id = useId();
    const list = useRef<HTMLDivElement>(null);
    useTabIndicator(list, value);
    useScrollFade(list);
    // 선택된 탭이 가로 스크롤 밖에 있으면 보이는 곳으로 옮깁니다. 페이지는 세로로 움직이지 않습니다.
    useEffect(() => {
        const row = list.current;
        const active = row?.querySelector<HTMLElement>('[data-state="active"]');
        if (!row || !active) return;
        // 탭 폭이 글자 폭이라 소수점이 생깁니다. 반올림하는 offset 값 대신 실제 상자로 잽니다.
        const rowBox = row.getBoundingClientRect();
        const box = active.getBoundingClientRect();
        const left = box.left - rowBox.left + row.scrollLeft;
        const right = left + box.width;
        if (left < row.scrollLeft) row.scrollLeft = Math.floor(left);
        else if (right > row.scrollLeft + row.clientWidth)
            row.scrollLeft = Math.ceil(right - row.clientWidth);
    }, [value]);
    return (
        <Tabs.Root
            value={value}
            activationMode="manual"
            onValueChange={(next) => onValueChange(next as Value)}
            className="nl-area"
        >
            <Tabs.List
                ref={list}
                className="nl-tabs nl-tabs--primary"
                aria-label={label}
            >
                {options.map((option) => (
                    <Tabs.Trigger
                        key={option.value}
                        value={option.value}
                        id={`${id}-tab-${option.value}`}
                        aria-controls={id}
                        className="nl-tabs__item nl-control"
                    >
                        {option.label}
                    </Tabs.Trigger>
                ))}
            </Tabs.List>
            <Tabs.Content
                value={value}
                id={id}
                aria-labelledby={`${id}-tab-${value}`}
                className="nl-area__panel"
                aria-busy={busy || undefined}
            >
                {children}
            </Tabs.Content>
        </Tabs.Root>
    );
}
