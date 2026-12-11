import { ChevronDown, Play } from "lucide-react";
import type { ComponentProps, ReactNode, Ref } from "react";

import { cn } from "@/lib/cn";

/** 펼침은 구역(요약 줄 40)과 보조(`compact`, 컨트롤 높이) 두 단계입니다. 갈래는 구역 제목(화살표 줄 끝)과 `row`(왼쪽 삼각형, 1px 테두리 상자)입니다. 규칙은 app/styles/components/disclosure.css에 있습니다. */
export default function Disclosure({
    title,
    children,
    className,
    heading = "component",
    compact = false,
    card = false,
    row = false,
    meta,
    action,
    titleId,
    titleRef,
    ...props
}: Omit<ComponentProps<"details">, "title"> & {
    title: ReactNode;
    heading?: "component" | "section";
    compact?: boolean;
    /** 혼자 떠 있는 상자는 카드 면 위에 둡니다. */
    card?: boolean;
    /** 줄 갈래입니다. 왼쪽 삼각형과 1px 테두리 상자를 씁니다. 기본은 구역 제목(화살표 줄 끝)입니다. */
    row?: boolean;
    meta?: ReactNode;
    /** 제목 줄 안 화살표 왼쪽에 놓는 상태 글자나 버튼입니다. 요약 밖 형제라서 눌러도 접히지 않고 펼친 때만 보입니다. */
    action?: ReactNode;
    /** 구역 이름표(aria-labelledby)와 저장 뒤 포커스를 돌려줄 제목입니다. */
    titleId?: string;
    titleRef?: Ref<HTMLSpanElement>;
}) {
    return (
        <details
            className={cn(
                "nl-disclosure",
                compact && "nl-disclosure--compact",
                card && "nl-disclosure--card",
                row && "nl-disclosure--row",
                className
            )}
            {...props}
        >
            <summary
                className={
                    compact
                        ? "nl-control"
                        : heading === "section"
                          ? "nl-section-title"
                          : "nl-component-title"
                }
            >
                <span
                    id={titleId}
                    ref={titleRef}
                    tabIndex={titleRef ? -1 : undefined}
                >
                    {title}
                </span>
                {meta ? (
                    <span className="nl-metadata nl-muted">{meta}</span>
                ) : null}
                {row ? (
                    <Play
                        className="nl-icon-small nl-disclosure__chevron"
                        aria-hidden
                    />
                ) : (
                    <ChevronDown
                        className="nl-icon nl-disclosure__chevron"
                        aria-hidden
                    />
                )}
            </summary>
            {action ? (
                <div className="nl-disclosure__action">{action}</div>
            ) : null}
            <div className="nl-disclosure__body">{children}</div>
        </details>
    );
}
