"use client";

import * as Popover from "@radix-ui/react-popover";
import { type ReactNode, useId } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import FullScreenDialog from "@/components/ui/full-screen-dialog";
import { overlayPosition } from "@/components/ui/overlay-position";

/**
 * 필터 그릇은 Compact에서 전체 레이어(배치 적용, 하단 결과 N개 보기 버튼)이고,
 * 672 이상에서는 트리거 아래 팝오버(즉시 적용, footer가 없습니다)입니다. 빙고 BINGO-25 그릇을 공용으로 승격했습니다.
 * 초기화 자리는 그릇에 따릅니다. 전체 레이어는 발 왼쪽(결과 N개 보기와 한 줄이며 Airbnb, Nike, KREAM, 교보 등 9/22)이고,
 * 팝오버는 즉시 적용이라 적용 짝이 없어 머리 줄 제목 | 초기화 (M)입니다.
 */
export default function FilterSurface({
    popover,
    open,
    onOpenChange,
    title,
    trigger,
    onReset,
    footer,
    children,
    onCloseAutoFocus,
}: {
    popover: boolean;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    trigger: ReactNode;
    onReset?: () => void;
    footer: ReactNode;
    children: ReactNode;
    onCloseAutoFocus?: (event: Event) => void;
}) {
    const titleId = useId();
    const t = useTranslations();
    if (!popover) {
        return (
            <FullScreenDialog
                {...{
                    open,
                    onOpenChange,
                    title,
                    trigger,
                    onReset,
                    footer,
                    onCloseAutoFocus,
                }}
            >
                {children}
            </FullScreenDialog>
        );
    }
    return (
        <Popover.Root open={open} onOpenChange={onOpenChange}>
            <Popover.Trigger asChild>{trigger}</Popover.Trigger>
            <Popover.Portal>
                <div className="noslog-ui">
                    <Popover.Content
                        className="nl-filter-popover"
                        align="start"
                        sideOffset={overlayPosition.sideOffset}
                        collisionPadding={overlayPosition.collisionPadding}
                        aria-labelledby={titleId}
                    >
                        <div className="nl-filter-popover__head">
                            <h2 id={titleId} className="nl-component-title">
                                {title}
                            </h2>
                            {onReset ? (
                                <ActionButton
                                    variant="ghost"
                                    size="sm"
                                    onClick={onReset}
                                >
                                    {t("common.reset")}
                                </ActionButton>
                            ) : null}
                        </div>
                        {children}
                    </Popover.Content>
                </div>
            </Popover.Portal>
        </Popover.Root>
    );
}
