import type { ComponentPropsWithRef, ReactNode } from "react";

import Button from "@/components/ui/button";

type IconButtonProps = Omit<
    ComponentPropsWithRef<"button">,
    "aria-label" | "children"
> & {
    /** 접근 이름입니다. 아이콘만 있으므로 반드시 받습니다. */
    label: string;
    /** 아이콘 하나입니다. 기본은 20(`nl-icon`)이고 가장자리 닫기처럼 정해 둔 곳만 24입니다. */
    children: ReactNode;
    variant?: "ghost" | "secondary" | "primary";
    /** 줄의 단계입니다. 기본과 compact 모두 32입니다. */
    size?: "default" | "compact";
};

/**
 * 아이콘만 있는 버튼입니다. 공용 버튼 규격을 그대로 받습니다(컨트롤 높이 정사각, 모서리 control, 올림, 포커스).
 * 기본은 면 없는 고스트이고 Radix `asChild` 트리거 안에 그대로 넣을 수 있습니다.
 */
export default function IconButton({
    label,
    children,
    variant = "ghost",
    size = "default",
    ...props
}: IconButtonProps) {
    return (
        <Button
            {...props}
            variant={variant}
            size={size === "compact" ? "icon-sm" : "icon"}
            aria-label={label}
        >
            {children}
        </Button>
    );
}
