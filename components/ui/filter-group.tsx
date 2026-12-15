"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { cn } from "@/lib/cn";

/**
 * 필터 레이어와 레일의 그룹 하나는 제목(component-title), 오른쪽 슬롯(선택 수, 지우기, 로그인), 내용으로 이루어집니다.
 * 형제 그룹 사이에는 1px divider와 위아래 같은 간격(레일, 팝오버 16, 전체 화면 창 24)이 들어가 제목과 선택지가 한 덩어리로 읽히지 않게 합니다.
 * collapsible 이면 제목 줄이 접기 단추가 되고 오른쪽에 접기 아이콘이 붙습니다(처음엔 닫힘, 접지 않는 그룹은 늘 펼침, `defaultOpen`으로 바꿉니다)
 */
export default function FilterGroup({
    label,
    aside,
    children,
    className,
    collapsible,
    defaultOpen = !collapsible,
}: {
    label: string;
    aside?: ReactNode;
    children: ReactNode;
    className?: string;
    collapsible?: boolean;
    defaultOpen?: boolean;
}) {
    const id = useId();
    const bodyId = useId();
    const [open, setOpen] = useState(defaultOpen);
    return (
        <section
            className={cn("nl-filter-group", className)}
            aria-labelledby={id}
        >
            <div className="nl-filter-group__head">
                <h3 id={id} className="nl-component-title">
                    {collapsible ? (
                        <button
                            type="button"
                            className="nl-filter-group__toggle"
                            aria-expanded={open}
                            aria-controls={bodyId}
                            onClick={() => setOpen((value) => !value)}
                        >
                            {label}
                        </button>
                    ) : (
                        label
                    )}
                </h3>
                {aside ? (
                    <div className="nl-filter-group__aside">{aside}</div>
                ) : null}
                {collapsible ? (
                    <ChevronDown
                        aria-hidden
                        className="nl-filter-group__chevron"
                        data-open={open}
                    />
                ) : null}
            </div>
            {collapsible ? (
                <div
                    id={bodyId}
                    className="nl-filter-group__body nl-disclosure-panel"
                    hidden={!open}
                >
                    {children}
                </div>
            ) : (
                children
            )}
        </section>
    );
}
