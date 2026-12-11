import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/cn";

interface FormFieldProps {
    /** 자식 입력 id와 일치해야 합니다. 설명 id는 -help/-error/-success 접미사를 씁니다. */
    id: string;
    /** 보이는 라벨입니다. 실제 입력 값과 ref는 children의 입력이 소유합니다. */
    label: ReactNode;
    /** 오류/성공과 별도로 남는 설명입니다. 호출부가 aria-describedby에 연결합니다. */
    help?: ReactNode;
    /** success보다 우선하며 role=alert로 알립니다. 입력 aria-invalid는 호출부 책임입니다. */
    error?: ReactNode;
    /** 확인이 끝나 문제가 없다는 한 줄입니다(예를 들어 쓸 수 있는 닉네임). 오류와 같은 자리에 성공 표시색으로 보입니다. */
    success?: ReactNode;
    /** 라벨 바로 옆에 놓는 도움말 아이콘(TermHelp)입니다. 라벨 글자와 함께 한 줄에 둡니다. */
    labelHelp?: ReactNode;
    children: ReactNode;
    className?: string;
}

export function FormField({
    id,
    label,
    help,
    error,
    success,
    labelHelp,
    children,
    className,
}: FormFieldProps) {
    return (
        <div className={cn("nl-field", className)}>
            {labelHelp ? (
                <div className="nl-field__label-row">
                    <label htmlFor={id} className="nl-field__label">
                        {label}
                    </label>
                    {labelHelp}
                </div>
            ) : (
                <label htmlFor={id} className="nl-field__label">
                    {label}
                </label>
            )}
            {children}
            {help ? (
                <p id={`${id}-help`} className="nl-field__help">
                    {help}
                </p>
            ) : null}
            {error ? (
                <p
                    id={`${id}-error`}
                    className="nl-field__help nl-field__error"
                    role="alert"
                >
                    {error}
                </p>
            ) : success ? (
                <p
                    id={`${id}-success`}
                    className="nl-field__help nl-field__success"
                    role="status"
                >
                    {success}
                </p>
            ) : null}
        </div>
    );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
    return <input className={cn("nl-input", className)} {...props} />;
}

export function TextArea({ className, ...props }: ComponentProps<"textarea">) {
    return <textarea className={cn("nl-input", className)} {...props} />;
}

export function fieldDescription(
    id: string,
    options: { help?: boolean; error?: boolean }
) {
    return (
        [options.help && `${id}-help`, options.error && `${id}-error`]
            .filter(Boolean)
            .join(" ") || undefined
    );
}
