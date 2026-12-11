import { cn } from "@/lib/cn";

export type StatusDotTone = "success" | "warning" | "danger" | "info" | "empty";

/**
 * 상태 색 점 8(공용화)은 늘 상태 글자와 함께 씁니다(색 단독으로 뜻을 전하지 않습니다, WCAG 1.4.1).
 * 색은 알림 표시색이고 `empty`는 빈 원(미확인)입니다. 크기와 선은 토큰입니다.
 */
export default function StatusDot({
    tone,
    className,
}: {
    tone: StatusDotTone;
    className?: string;
}) {
    return (
        <span
            className={cn("nl-status-dot", className)}
            data-tone={tone}
            aria-hidden
        />
    );
}
