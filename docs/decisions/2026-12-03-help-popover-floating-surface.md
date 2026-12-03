# 도움말 말풍선은 떠 있는 면

- 상태: 유효
- 날짜: 2026-12-03
- 분야: 디자인 · 부품
- 고른 사람: 사용자(「도움말 말풍선 흰 바탕 세 곳을 제발 어두운 떠 있는 면으로 통일하자, 결정이 잘못돼 있으면 그것도 고쳐」)

## 맥락

[2026-10-27 툴팁은 어두운 회색 면](./2026-10-27-tooltip-dark-surface.md)은 도움말 면을 어두운 `#282828` 로 정했다. [2026-11-25 색 값 반영](./2026-11-25-color-apply.md)이 `surface/inverse` 를 `#f3f4f5` 로 되돌려(코드 반영은 커밋 73807268, 2026-11-26) 히트맵 · 빙고 용어 · 오락실 기체 상태 이유 세 곳만 흰 말풍선이 됐다. 같은 부품이 `help` 없이 쓰는 창은 떠 있는 면이다.

## 결정

1. 용어 도움말 창(`TermHelp`)의 면은 `surface/elevated`(`--nl-floating-surface`), 글자는 `content/default` 다. `help` 옵션은 면을 바꾸지 않는다.
2. `.nl-term__popover--help` 의 면 · 글자 규칙과 제목 색 되돌림 규칙을 지웠다. 제목은 부품 기본 `content/strong` 이다.
3. 크기 · 모서리 · 그림자 · 움직임은 그대로다. `surface/inverse` · `content/on-inverse` 토큰은 쓰는 곳이 없어져 `app/styles/tokens/colors.css` 와 토큰 표에서 지웠다(안 쓰는 토큰을 막는 `tests/design-foundation.test.ts` 때문).
