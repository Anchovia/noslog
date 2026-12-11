"use client";

import type { ReactNode } from "react";

import FullScreenDialog from "@/components/ui/full-screen-dialog";
import ModalDialog from "@/components/ui/modal-dialog";
import useMediaQuery from "@/lib/hooks/use-media-query";

interface ResponsiveDialogProps {
    /** 외부에서 제어하는 열림 상태입니다. 672 미만은 전체 화면이고 그 이상은 모달입니다. */
    open: boolean;
    /** 열림 변경 요청이며 외부 상태를 호출부에서 갱신합니다. */
    onOpenChange: (open: boolean) => void;
    title: string;
    children?: ReactNode;
    modalChildren?: ReactNode;
    fullScreenChildren?: ReactNode;
    footer?: ReactNode;
    /** 모달에서 공통 footer보다 우선합니다. */
    modalFooter?: ReactNode;
    /** 전체 화면에서 공통 footer보다 우선합니다. */
    fullScreenFooter?: ReactNode;
    trigger?: ReactNode;
    size?: "small" | "medium" | "large";
    className?: string;
    onCloseAutoFocus?: (event: Event) => void;
    onOpenAutoFocus?: (event: Event) => void;
}

/** 긴 창의 공용 그릇이며 672 미만은 전체 화면, 그 이상은 가운데 모달입니다. */
export default function ResponsiveDialog({
    open,
    onOpenChange,
    title,
    children,
    modalChildren,
    fullScreenChildren,
    footer,
    modalFooter,
    fullScreenFooter,
    trigger,
    size,
    className,
    onCloseAutoFocus,
    onOpenAutoFocus,
}: ResponsiveDialogProps) {
    const wide = useMediaQuery("(min-width: 672px)");

    if (wide) {
        return (
            <ModalDialog
                open={open}
                onOpenChange={onOpenChange}
                title={title}
                footer={modalFooter ?? footer}
                trigger={trigger}
                size={size}
                className={className}
                onCloseAutoFocus={onCloseAutoFocus}
                onOpenAutoFocus={onOpenAutoFocus}
            >
                {modalChildren ?? children}
            </ModalDialog>
        );
    }

    return (
        <FullScreenDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            footer={fullScreenFooter ?? footer ?? null}
            trigger={trigger}
            form
            onCloseAutoFocus={onCloseAutoFocus}
        >
            {fullScreenChildren ?? children ?? null}
        </FullScreenDialog>
    );
}
