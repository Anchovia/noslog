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
    /** 지도 위에 떠 있는 검색입니다. 떠 있는 창 경계와 그림자를 씁니다. */
    floating?: boolean;
    /** 같은 줄에 셀렉트와 놓일 때의 높이이며 혼자 놓일 때와 같은 40입니다. */
    inline?: boolean;
    /** false면 칸 안 돋보기 단추를 두지 않습니다. */
    submit?: boolean;
    /** 제어된 문자열입니다. 입력 onChange는 네이티브 input 이벤트입니다. */
    value: string;
    /** 지우기 버튼의 번역된 접근성 이름입니다. */
    clearLabel: string;
    /** 값 지우기를 요청합니다. 호출부가 value를 빈 문자열로 갱신합니다. */
    onClear: () => void;
    /** 기본값은 false입니다. 지우기보다 우선하지만 입력은 자동으로 잠그지 않습니다. */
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
