import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

interface StatusMessageProps extends Omit<
    HTMLAttributes<HTMLDivElement>,
    "title"
> {
    severity?: "info" | "success" | "warning" | "danger";
    title: ReactNode;
    children?: ReactNode;
    description?: ReactNode;
    action?: ReactNode;
    /**
     * 모양입니다(디자인 시스템 7곳이 드물게, 가까이, 약하게 씁니다). 아이콘과 색 면 없이 글자만 씁니다.
     * inline(기본)은 본문 보조 글자이고(오류는 오류 글자색) 창, 폼, 동작 결과, 빈 상태 안내에 씁니다.
     * quiet은 흐린 한 줄에 오른쪽 동작을 붙이며 구역 불러오기 실패에 씁니다.
     * boxed는 제목(부품 제목)과 설명으로 이루어지며 되돌릴 수 없는 결과를 알리는 경고(개인정보)와 관리자 화면에 씁니다.
     */
    tone?: "inline" | "quiet" | "boxed";
}

export function StatusMessage({
    severity = "info",
    title,
    children,
    description,
    action,
    tone = "inline",
    className,
    ...props
}: StatusMessageProps) {
    return (
        <div
            className={cn(
                "nl-status",
                `nl-status--${severity}`,
                `nl-status--${tone}`,
                className
            )}
            {...props}
        >
            <div className="nl-status__copy">
                <p
                    className={
                        tone === "boxed"
                            ? "nl-component-title"
                            : "nl-body-secondary"
                    }
                >
                    {title}
                </p>
                {description ? (
                    <p className="nl-body-secondary">{description}</p>
                ) : null}
                {children ? (
                    <div className="nl-body-secondary">{children}</div>
                ) : null}
                {action}
            </div>
        </div>
    );
}
