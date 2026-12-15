import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/cn";

interface CheckboxProps extends Omit<ComponentProps<"input">, "type"> {
    /** 보이는 이름입니다. checked/onChange 또는 defaultChecked/register를 네이티브 input에 연결합니다. */
    label: ReactNode;
}

export function Checkbox({ label, className, ...props }: CheckboxProps) {
    return (
        <label className={cn("nl-check nl-control", className)}>
            <input type="checkbox" {...props} />
            <span className="nl-check__box" aria-hidden="true">
                <Check />
            </span>
            <span>{label}</span>
        </label>
    );
}
