"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import IconButton from "@/components/ui/icon-button";
import useOverlayHistory from "@/lib/hooks/use-overlay-history";

export default function FullScreenDialog({
    open,
    onOpenChange,
    title,
    children,
    footer,
    trigger,
    onReset,
    form = false,
    onCloseAutoFocus,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    children: ReactNode;
    footer: ReactNode;
    /** 바깥에서 open을 다룰 때(메뉴 항목에서 여는 창 등)는 비웁니다. */
    trigger?: ReactNode;
    /** 초기화는 발 왼쪽 고스트 L에 두고 오른쪽 주 액션과 한 줄에 놓습니다(폰 필터 22곳 중 발 왼쪽 9곳, 머리 오른쪽 1곳). */
    onReset?: () => void;
    /** 글 쓰는 입력 창에서는 발의 주 액션을 오른쪽 글자 폭으로 둡니다(Google 피드백 보내기). 기본은 필터처럼 남은 폭 가득입니다. */
    form?: boolean;
    onCloseAutoFocus?: (event: Event) => void;
}) {
    const t = useTranslations();
    useOverlayHistory(open, () => onOpenChange(false));
    return (
        <Dialog.Root open={open} onOpenChange={onOpenChange}>
            {trigger ? (
                <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
            ) : null}
            <Dialog.Portal>
                <div className="noslog-ui">
                    <Dialog.Overlay className="nl-dialog-overlay" />
                    <Dialog.Content
                        className={
                            form
                                ? "nl-full-dialog nl-full-dialog--form"
                                : "nl-full-dialog"
                        }
                        aria-describedby={undefined}
                        onCloseAutoFocus={onCloseAutoFocus}
                    >
                        <div className="nl-full-dialog__header">
                            <Dialog.Title className="nl-component-title">
                                {title}
                            </Dialog.Title>
                            {/* 가장자리 닫기는 아이콘 24, 머리 오른쪽 패딩 8입니다(레이어 머리 광학 여백). */}
                            <Dialog.Close asChild>
                                <IconButton label={t("common.close")}>
                                    <X
                                        className="nl-icon nl-icon--large"
                                        aria-hidden
                                    />
                                </IconButton>
                            </Dialog.Close>
                        </div>
                        <div className="nl-full-dialog__body">{children}</div>
                        <div className="nl-full-dialog__footer">
                            {onReset ? (
                                <ActionButton
                                    variant="ghost"
                                    className="nl-full-dialog__reset"
                                    onClick={onReset}
                                >
                                    {t("common.reset")}
                                </ActionButton>
                            ) : null}
                            {footer}
                        </div>
                    </Dialog.Content>
                </div>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
