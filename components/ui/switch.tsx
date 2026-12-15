import type { ComponentProps } from "react";

import { cn } from "@/lib/cn";

interface SwitchProps extends Omit<
    ComponentProps<"button">,
    "role" | "type" | "onChange"
> {
    /** 현재 제어 값입니다. defaultChecked를 대신 사용하지 않습니다. */
    checked: boolean;
    /** 누를 때 다음 boolean 값을 요청합니다. 실제 저장과 실패 복구는 호출부 책임입니다. */
    onCheckedChange: (checked: boolean) => void;
}

/**
 * 스위치는 누르는 즉시 적용되는 켜고 끄기에만 씁니다. 저장 버튼이 있는 폼 안에서는 체크박스를 씁니다(가이드의 부품 문서).
 * 보이는 라벨은 `<label htmlFor>`로 이어 붙여 줄 글자를 눌러도 켜고 끕니다.
 */
export function Switch({
    checked,
    onCheckedChange,
    className,
    ...props
}: SwitchProps) {
    return (
        <button
            {...props}
            type="button"
            role="switch"
            aria-checked={checked}
            className={cn("nl-switch", className)}
            onClick={() => onCheckedChange(!checked)}
        />
    );
}
