"use client";

import "@/lib/input-modality";

import * as Popover from "@radix-ui/react-popover";
import { ArrowUpDown, Check, ChevronDown } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";
import { Children, useState } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import { overlayPosition } from "@/components/ui/overlay-position";

export interface SortMenuOption<Value extends string> {
    value: Value;
    label: string;
    description?: string;
    disabled?: boolean;
    /** 고르면 종속 섹션이 붙는 항목입니다. 고른 뒤에도 메뉴를 닫지 않습니다. */
    hasDependent?: boolean;
}

/**
 * 정렬 메뉴는 배타 선택이라 팝업 버튼(HIG)이자 단일 선택 드롭다운(Carbon) 형태입니다.
 * 전 폭에서 같은 팝오버를 쓰고 즉시 적용합니다. 종속 옵션(정렬 난이도, 방향)은 children으로 아래에 붙입니다.
 */
export default function SortMenu<Value extends string>({
    label,
    value,
    options,
    onValueChange,
    onOpenChange,
    children,
    className,
    size,
}: {
    label: string;
    value: Value;
    options: readonly SortMenuOption<Value>[];
    onValueChange: (value: Value) => void;
    onOpenChange?: (open: boolean) => void;
    children?: ReactNode;
    className?: string;
    /** 정렬 트리거는 모든 폭에서 같은 면과 모서리 full을 쓰고 높이만 줄 단계를 따릅니다(폰 M, 1056 이상 L) */
    size?: "sm";
}) {
    const t = useTranslations();
    const [open, setOpen] = useState(false);
    const current = options.find((option) => option.value === value);
    // 종속 섹션이 실제로 있을 때만 구분선과 영역을 그리고, 없으면 고르는 즉시 닫습니다.
    const dependent = Children.toArray(children).filter(Boolean);
    function changeOpen(next: boolean) {
        setOpen(next);
        onOpenChange?.(next);
    }
    // 위와 아래 화살표로 항목 사이를 옮깁니다(라디오 그룹 관례입니다). 선택은 Enter와 Space로 합니다.
    function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
        const direction =
            event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
        if (!direction) return;
        const items = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
                "button:not(:disabled)"
            )
        );
        const index = items.indexOf(
            document.activeElement as HTMLButtonElement
        );
        if (index < 0) return;
        event.preventDefault();
        items[(index + direction + items.length) % items.length]?.focus();
    }
    return (
        <Popover.Root open={open} onOpenChange={changeOpen}>
            <Popover.Trigger asChild>
                <ActionButton
                    variant="ghost"
                    size={size}
                    className={["nl-filter-trigger", className]
                        .filter(Boolean)
                        .join(" ")}
                    aria-label={`${label}: ${current?.label ?? ""}`}
                >
                    <ArrowUpDown className="nl-icon-small" aria-hidden />
                    <span className="nl-truncate">{current?.label}</span>
                    <ChevronDown className="nl-icon-small" aria-hidden />
                </ActionButton>
            </Popover.Trigger>
            <Popover.Portal>
                <div className="noslog-ui">
                    <Popover.Content
                        className="nl-sort-menu"
                        align="start"
                        sideOffset={overlayPosition.sideOffset}
                        collisionPadding={overlayPosition.collisionPadding}
                        aria-label={label}
                    >
                        <div
                            role="group"
                            aria-label={label}
                            className="nl-sort-menu__group"
                            onKeyDown={moveFocus}
                        >
                            {/* 소제목은 종속 구역이 붙어 그룹이 둘 이상일 때만 둡니다. 하나면 트리거 라벨이 이미 이름입니다. */}
                            {dependent.length ? (
                                <p className="nl-sort-menu__heading nl-metadata">
                                    {label}
                                </p>
                            ) : null}
                            {options.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="menuitemradio"
                                    aria-checked={option.value === value}
                                    disabled={option.disabled}
                                    className="nl-sort-menu__item"
                                    onClick={() => {
                                        onValueChange(option.value);
                                        if (
                                            !dependent.length &&
                                            !option.hasDependent
                                        )
                                            changeOpen(false);
                                    }}
                                >
                                    <span>
                                        {option.label}
                                        {option.description ? (
                                            <span className="nl-sort-menu__description nl-metadata nl-muted">
                                                {option.description}
                                            </span>
                                        ) : null}
                                    </span>
                                    {option.value === value ? (
                                        <Check
                                            className="nl-icon-small"
                                            aria-hidden
                                        />
                                    ) : null}
                                </button>
                            ))}
                        </div>
                        {dependent.length ? (
                            <div className="nl-sort-menu__dependent">
                                {dependent}
                            </div>
                        ) : null}
                        <span className="sr-only">{t("common.close")}</span>
                    </Popover.Content>
                </div>
            </Popover.Portal>
        </Popover.Root>
    );
}

/** SortMenu 안의 종속 그룹 소제목과 내용입니다. */
export function SortMenuSection({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <div className="nl-sort-menu__section">
            <p className="nl-sort-menu__heading nl-metadata">{label}</p>
            {children}
        </div>
    );
}
