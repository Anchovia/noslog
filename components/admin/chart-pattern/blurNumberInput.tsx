import type { ComponentProps } from "react";

/** 벗어날 때 값을 숫자로 읽어 넘기는 입력칸입니다. 값의 범위는 부르는 쪽이 확인합니다. */
export default function BlurNumberInput({
    onCommit,
    restoreBlank = false,
    className = "nl-input",
    ...props
}: Omit<ComponentProps<"input">, "type" | "onBlur"> & {
    onCommit: (value: number) => void;
    /** 비운 칸은 0으로 읽지 않고 저장된 값을 다시 보입니다. */
    restoreBlank?: boolean;
}) {
    return (
        <input
            {...props}
            type="number"
            className={className}
            onBlur={(event) => {
                if (restoreBlank && !event.target.value) {
                    event.target.value = event.target.defaultValue;
                    return;
                }
                onCommit(Number(event.target.value));
            }}
        />
    );
}
