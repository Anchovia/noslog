// 크기 토큰을 JS에서 읽습니다. JS 계산에 토큰 값을 숫자로 다시 쓰지 않습니다(가이드 1절).
// 토큰은 `.noslog-ui`에 있으니 그 안의 요소에서 읽습니다. 읽지 못하면 0입니다.

/** 요소에서 길이 토큰(`16px`)을 px 숫자로 읽습니다. */
export function readTokenPixels(element: Element, token: string) {
    return (
        Number.parseFloat(getComputedStyle(element).getPropertyValue(token)) ||
        0
    );
}
