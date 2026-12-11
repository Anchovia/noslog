"use client";

import * as Popover from "@radix-ui/react-popover";
import { CircleHelp } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { overlayPosition } from "@/components/ui/overlay-position";
import { cn } from "@/lib/cn";

/** 닫은 직후 같은 손짓이 다시 여는 것을 무시하는 시간입니다. 셀렉트(useSelectOpen)와 같은 규칙입니다. */
const REOPEN_GUARD_MS = 200;
/** 지금 열린 도움말의 닫기 함수입니다. 한 번에 하나만 엽니다. */
let closeOpenTerm: (() => void) | null = null;

/**
 * 용어 뜻 도움말 부품입니다. 점선 밑줄 글자와 ? 16 으로 이루어지고, 마우스 올림, 포커스, 탭으로 위쪽에 작은 창을 띄웁니다.
 * 빙고 용어(테누토 등)와 오락실 기체 상태 이유에 씁니다.
 * 행 끝에 붙어 줄끼리 끝이 맞아야 하는 자리(기체 상태)는 물음표 아이콘을 끕니다.
 * plain은 점선 밑줄만 두고 물음표 없이 내용(태그 등)을 그대로 누르는 자리에 씁니다(기여 라벨).
 * help는 용어와 상태 이유 도움말 표시입니다. 창 면은 help와 상관없이 떠 있는 창 면입니다.
 * content는 제목과 설명 두 줄 대신 창 안을 통째로 채웁니다(업적 배지 정보 카드). popoverClassName으로 창 폭과 안쪽 여백만 바꿉니다.
 */
export default function TermHelp({
    children,
    title,
    description,
    ariaLabel,
    icon = true,
    plain = false,
    iconButton = false,
    help = false,
    content,
    popoverClassName,
    onActivate,
}: {
    children: ReactNode;
    title?: ReactNode;
    description?: ReactNode;
    ariaLabel: string;
    icon?: boolean;
    plain?: boolean;
    iconButton?: boolean;
    help?: boolean;
    content?: ReactNode;
    popoverClassName?: string;
    /** 주면 누름이 창 고정 대신 이 동작을 합니다. 올림과 포커스로 창이 뜨는 것은 그대로입니다(프로필 개요 업적 배지, 업적 탭) */
    onActivate?: () => void;
}) {
    const [open, setOpen] = useState(false);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    /** 눌러서 연 창인지 나타냅니다. 올림으로 열린 창은 누름이 고정이고, 고정된 창을 다시 누르면 닫습니다. */
    const pinned = useRef(false);
    const closedAt = useRef(0);
    /** 이 도움말을 곧바로 닫습니다. 다른 도움말이 열릴 때도 이것을 부릅니다. */
    const closeNow = useRef(() => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        pinned.current = false;
        closedAt.current = Date.now();
        if (closeOpenTerm === closeNow.current) closeOpenTerm = null;
        setOpen(false);
    });
    useEffect(() => {
        const close = closeNow.current;
        return () => {
            if (closeTimer.current) clearTimeout(closeTimer.current);
            if (closeOpenTerm === close) closeOpenTerm = null;
        };
    }, []);

    function cancelClose() {
        if (closeTimer.current) clearTimeout(closeTimer.current);
    }

    /** 열 때 먼저 열린 다른 도움말은 바로 닫습니다(늦게 닫혀 겹치면 번쩍입니다). 누름으로 닫은 직후 200ms는 다시 열지 않습니다(Escape 닫힘은 closedAt을 0 으로 둡니다) */
    function openNow() {
        cancelClose();
        if (Date.now() - closedAt.current < REOPEN_GUARD_MS) return false;
        if (closeOpenTerm && closeOpenTerm !== closeNow.current)
            closeOpenTerm();
        closeOpenTerm = closeNow.current;
        setOpen(true);
        return true;
    }

    function scheduleClose() {
        closeTimer.current = setTimeout(closeNow.current, 120);
    }

    return (
        <Popover.Root
            open={open}
            onOpenChange={(next) => {
                if (next) openNow();
                else closeNow.current();
            }}
        >
            <span
                className={cn(
                    "nl-term",
                    plain && "nl-term--plain",
                    iconButton && "nl-term--icon-button"
                )}
                onMouseEnter={openNow}
                onMouseLeave={scheduleClose}
            >
                <Popover.Trigger asChild>
                    <button
                        ref={trigger}
                        type="button"
                        aria-label={ariaLabel}
                        className={
                            plain
                                ? cn(
                                      "nl-term__trigger nl-term__trigger--plain",
                                      iconButton &&
                                          "nl-term__trigger--icon-button"
                                  )
                                : "nl-term__trigger"
                        }
                        onFocus={openNow}
                        onClick={(event) => {
                            // 올림과 포커스로 이미 열려 있을 수 있습니다. 첫 누름은 그 자리에 고정하고, 고정된 창을 누르면 닫습니다.
                            event.preventDefault();
                            cancelClose();
                            if (onActivate) {
                                onActivate();
                                return;
                            }
                            if (open && pinned.current) {
                                closeNow.current();
                                return;
                            }
                            if (open || openNow()) pinned.current = true;
                        }}
                    >
                        <span>{children}</span>
                        {icon && !plain ? (
                            <CircleHelp className="nl-icon-small" aria-hidden />
                        ) : null}
                    </button>
                </Popover.Trigger>
            </span>
            <Popover.Portal>
                <Popover.Content
                    side="top"
                    sideOffset={overlayPosition.sideOffset}
                    collisionPadding={overlayPosition.collisionPadding}
                    onPointerDownOutside={(event) => {
                        // 제 트리거를 누른 것은 바깥 누름이 아닙니다. 여기서 닫으면 눌러 여는 것과 부딪혀 깜빡입니다.
                        if (trigger.current?.contains(event.target as Node))
                            event.preventDefault();
                    }}
                    onEscapeKeyDown={(event) => {
                        // Escape는 누름이 아니라서 같은 손짓으로 다시 열리는 깜빡임이 없습니다. 막음 없이 닫습니다.
                        event.preventDefault();
                        closeNow.current();
                        closedAt.current = 0;
                    }}
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    onCloseAutoFocus={(event) => event.preventDefault()}
                    onMouseEnter={cancelClose}
                    onMouseLeave={scheduleClose}
                    className={cn(
                        "noslog-ui nl-term__popover",
                        help && "nl-term__popover--help",
                        popoverClassName
                    )}
                >
                    {content ?? (
                        <>
                            <strong className="nl-component-title">
                                {title}
                            </strong>
                            <p className="nl-body-secondary">{description}</p>
                        </>
                    )}
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}
