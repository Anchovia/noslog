// 떠 있는 창(Radix 팝오버, 셀렉트, 메뉴, 도움말)의 자리는 트리거와 사이 8, 화면 끝과 16 입니다(--nl-spacing-8, -16).
// Radix는 숫자 prop만 받아서 부품마다 숫자를 다시 쓰지 않게 이 한 곳에 둡니다.
export const overlayPosition = {
    sideOffset: 8,
    collisionPadding: 16,
} as const;
