import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

import IntentLink from "@/components/ui/intent-link";

// 상위 페이지로 돌아가는 링크입니다(SET-42 규격). chevron-left 16과 라벨 `control`, 타겟 44, gap 8, muted를 씁니다.
// 라벨은 목적지 페이지의 제목을 그대로 씁니다. 히스토리 back이 아니라 계층 위로 가는 이동입니다.
export default function BackLink({
    href,
    children,
}: {
    href: string;
    children: ReactNode;
}) {
    return (
        <IntentLink href={href} className="nl-back-link nl-control nl-muted">
            <ChevronLeft aria-hidden />
            {children}
        </IntentLink>
    );
}
