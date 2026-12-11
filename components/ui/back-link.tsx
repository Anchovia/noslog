import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

import IntentLink from "@/components/ui/intent-link";
import { cn } from "@/lib/cn";

// 상위 페이지로 돌아가는 링크입니다(SET-42 규격). chevron-left 16과 라벨 `control`, 타겟 44, gap 8, muted를 씁니다.
// 라벨은 목적지 페이지의 제목을 그대로 씁니다. 히스토리 back이 아니라 계층 위로 가는 이동입니다.
export default function BackLink({
    href,
    children,
    className,
    plain = false,
}: {
    href: string;
    children: ReactNode;
    className?: string;
    /** 클라이언트 라우팅 없이 전체 이동해야 할 때 씁니다(`<a>`). */
    plain?: boolean;
}) {
    const props = {
        href,
        className: cn("nl-back-link nl-control nl-muted", className),
    };
    const content = (
        <>
            <ChevronLeft aria-hidden />
            {children}
        </>
    );
    return plain ? (
        <a {...props}>{content}</a>
    ) : (
        <IntentLink {...props}>{content}</IntentLink>
    );
}
