"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";

import ActionButton from "@/components/ui/action-button";
import type { ChoiceTone } from "@/components/ui/filter-chips";

export interface AppliedToken {
    key: string;
    label: ReactNode;
    /** 글자 색은 필터 칩과 같은 색입니다(난이도, 분류, 기록). 삭제 표시는 기본 글자색 그대로입니다. */
    tone?: ChoiceTone;
    /** 접근 이름은 `{조건} 조건 해제`처럼 완결된 문장입니다. */
    removeLabel: string;
    onRemove: () => void;
}

/**
 * 적용 조건 개요 행입니다(Baymard applied filters overview). 토큰마다 삭제 표시로 개별 제거하고 끝에 전체 지우기를 둡니다.
 * 필터 그릇을 다시 열지 않고도 무엇이 걸려 있는지 보이고 풀 수 있게 합니다.
 */
export default function AppliedTokens({
    label,
    tokens,
    clearLabel,
    onClear,
}: {
    label: string;
    tokens: AppliedToken[];
    clearLabel: string;
    onClear: () => void;
}) {
    if (!tokens.length) return null;
    return (
        <div className="nl-applied" role="group" aria-label={label}>
            {tokens.map((token) => (
                <button
                    key={token.key}
                    type="button"
                    className="nl-applied__token nl-control"
                    aria-label={token.removeLabel}
                    data-tone={token.tone}
                    onClick={token.onRemove}
                >
                    <span className="nl-applied__label">{token.label}</span>
                    <X className="nl-icon-small" aria-hidden />
                </button>
            ))}
            <ActionButton variant="ghost" size="sm" onClick={onClear}>
                {clearLabel}
            </ActionButton>
        </div>
    );
}
