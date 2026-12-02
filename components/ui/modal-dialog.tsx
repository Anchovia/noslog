"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Children, useId } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import IconButton from "@/components/ui/icon-button";
import { cn } from "@/lib/cn";

/**
 * 대화상자(GitHub · Primer 3칸 창) — 머리(제목 + 닫기) · 본문(여기만 스크롤) · 발(버튼 오른쪽). 구분선은 두지 않는다.
 * 크기 = small 440 · medium 600(기본) · large 768. 확인 창(`variant="confirm"`)은 small · 큰 제목 · 구분선 없음 · 닫기 없음.
 * 672 미만에서 입력 칸이 있는 창은 공용 CSS 가 전체 화면으로 연다. 입력 칸이 없는 창 · 확인 창은 폰에서도 가운데 창이다.
 */
export default function ModalDialog({
    open,
    onOpenChange,
    title,
    description,
    children,
    footer,
    trigger,
    showClose,
    size,
    variant = "default",
    onCloseAutoFocus,
    onOpenAutoFocus,
    className,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    description?: ReactNode;
    children?: ReactNode;
    footer?: ReactNode;
    trigger?: ReactNode;
    /** 기본 = 확인 창이 아니면 보임 */
    showClose?: boolean;
    /** small 440 · medium 600 · large 768(읽기 폭). 기본 = 확인 창 small, 그 밖 medium */
    size?: "small" | "medium" | "large";
    /** confirm = 되돌릴 수 없는 결정 · 경고(큰 제목 · 구분선 없음 · 닫기 없음) */
    variant?: "default" | "confirm";
    onCloseAutoFocus?: (event: Event) => void;
    onOpenAutoFocus?: (event: Event) => void;
    className?: string;
}) {
    const t = useTranslations();
    const descriptionId = useId();
    const confirm = variant === "confirm";
    const closeVisible = showClose ?? !confirm;
    const dialogSize = size ?? (confirm ? "small" : "medium");
    return (
        <Dialog.Root open={open} onOpenChange={onOpenChange}>
            {trigger ? (
                <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
            ) : null}
            <Dialog.Portal>
                <div className="noslog-ui">
                    <Dialog.Overlay className="nl-dialog-overlay" />
                    <Dialog.Content
                        className={cn(
                            "nl-dialog",
                            `nl-dialog--${dialogSize}`,
                            confirm && "nl-dialog--confirm",
                            className
                        )}
                        onCloseAutoFocus={onCloseAutoFocus}
                        onOpenAutoFocus={onOpenAutoFocus}
                        aria-describedby={
                            description ? descriptionId : undefined
                        }
                    >
                        <div className="nl-dialog__header">
                            <Dialog.Title
                                className={
                                    confirm
                                        ? "nl-section-title"
                                        : "nl-component-title"
                                }
                            >
                                {title}
                            </Dialog.Title>
                            {closeVisible ? (
                                /* 머리 오른쪽 닫기 — 672 미만은 컴팩트 아이콘 버튼 · 아이콘 20, 672 이상은 공용 CSS 가 컨트롤 높이 정사각으로 키운다 */
                                <Dialog.Close asChild>
                                    <IconButton
                                        className="nl-dialog__close"
                                        size="compact"
                                        label={t("common.close")}
                                    >
                                        <X className="nl-icon" aria-hidden />
                                    </IconButton>
                                </Dialog.Close>
                            ) : null}
                        </div>
                        {description ||
                        Children.toArray(children).length > 0 ? (
                            <div className="nl-dialog__body">
                                {description ? (
                                    <Dialog.Description
                                        id={descriptionId}
                                        className="nl-control nl-muted"
                                    >
                                        {description}
                                    </Dialog.Description>
                                ) : null}
                                {children}
                            </div>
                        ) : null}
                        {footer ? (
                            <div className="nl-dialog__footer nl-dialog__actions">
                                {footer}
                            </div>
                        ) : null}
                    </Dialog.Content>
                </div>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
