export const english =
    "Checks pass. Now I'll look at the screen with mocked responses in two states and update the guide.";
export const korean =
    "검사를 모두 통과했어요. 이제 두 상태의 화면을 확인하고 가이드를 고치겠습니다. 바꾼 파일은 세 개입니다.";

export function assistant(
    id: string,
    content: unknown[],
    extra: Record<string, unknown> = {}
) {
    return {
        type: "assistant",
        isSidechain: false,
        message: {
            id,
            model: "claude-opus-5-6",
            content,
            usage: {
                input_tokens: 2,
                cache_read_input_tokens: 800_000,
                cache_creation_input_tokens: 500,
            },
        },
        ...extra,
    };
}
