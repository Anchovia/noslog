import { type ComponentPropsWithRef } from "react";

import { cn } from "@/lib/cn";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
// sm과 md는 32이고 lg는 혼자 놓인 주 버튼 48입니다. icon, icon-sm, icon-lg는 32 정사각입니다.
type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm" | "icon-lg";

interface ButtonProps extends ComponentPropsWithRef<"button"> {
    /** primary가 기본입니다. */
    variant?: ButtonVariant;
    /** lg는 혼자 놓인 주 버튼(48)이고 그 밖은 32입니다. 네이티브 type 기본은 button입니다. */
    size?: ButtonSize | null;
}

export default function Button({
    className,
    variant,
    size,
    type = "button",
    ...props
}: ButtonProps) {
    return (
        <button
            type={type}
            className={cn(foundationButtonClass({ variant, size }), className)}
            {...props}
        />
    );
}

export function foundationButtonClass({
    variant = "primary",
    size,
}: Pick<ButtonProps, "variant" | "size"> = {}) {
    return cn(
        "nl-button",
        `nl-button--${variant}`,
        (size === "icon" || size === "icon-sm" || size === "icon-lg") &&
            "nl-button--icon",
        (size === "sm" || size === "icon-sm") && "nl-button--xsmall",
        size === "lg" && "nl-button--large"
    );
}
