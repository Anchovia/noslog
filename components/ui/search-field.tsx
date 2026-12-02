"use client";

import { Search, X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/cn";

export default function SearchField({
    leading,
    floating = false,
    inline = false,
    submit = true,
    clearLabel,
    busyLabel,
    busy = false,
    onClear,
    value,
    className,
    ...props
}: Omit<ComponentProps<"input">, "value"> & {
    leading?: ReactNode;
    /** 지도 위에 떠 있는 검색 — 떠 있는 창 경계 · 그림자(2026-10-21 전면 대조 ③) */
    floating?: boolean;
    /** 같은 줄에 셀렉트와 놓일 때 — 혼자 놓일 때와 같은 40 */
    inline?: boolean;
    /** false 면 칸 안 돋보기 단추를 두지 않는다 */
    submit?: boolean;
    /** 제어된 문자열. 입력 onChange는 네이티브 input 이벤트다. */
    value: string;
    /** 지우기 버튼의 번역된 접근성 이름. */
    clearLabel: string;
    /** 값 지우기를 요청한다. 호출부가 value를 빈 문자열로 갱신한다. */
    onClear: () => void;
    /** false 기본. 지우기보다 우선하지만 입력은 자동 잠그지 않는다. */
    busy?: boolean;
    busyLabel?: string;
}) {
    return (
        <div
            className={cn(
                "nl-search",
                floating && "nl-search--floating",
                inline && "nl-search--inline",
                className
            )}
            aria-busy={busy || undefined}
        >
            {leading ? (
                <>
                    {leading}
                    <span className="nl-search__divider" aria-hidden />
                </>
            ) : null}
            <input
                {...props}
                type="search"
                value={value}
                className="nl-search__input"
            />
            {busy ? (
                <span
                    className="nl-search__busy nl-control nl-muted"
                    role="status"
                >
                    {busyLabel}
                </span>
            ) : value ? (
                <button
                    type="button"
                    className="nl-search__clear"
                    aria-label={clearLabel}
                    onClick={onClear}
                >
                    <X className="nl-icon" aria-hidden />
                </button>
            ) : null}
            {!submit ? null : inline ? (
                <Search className="nl-icon-small nl-search__mark" aria-hidden />
            ) : (
                <button
                    type="button"
                    className="nl-search__submit"
                    aria-label={props["aria-label"]}
                    onClick={(event) =>
                        event.currentTarget.parentElement
                            ?.querySelector("input")
                            ?.focus()
                    }
                >
                    <Search className="nl-icon" aria-hidden />
                </button>
            )}
        </div>
    );
}
