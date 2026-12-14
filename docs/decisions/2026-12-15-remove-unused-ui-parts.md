# 앱이 쓰지 않는 공용 부품 셋을 가이드 목록에서 빼고 지운다

- 상태: 유효
- 날짜: 2026-12-15
- 분야: 디자인 · 부품
- 고른 사람: 사용자(추천대로)

## 맥락

`LoginPrompt` · `MetricSwitch` · `SurfaceCard` 는 앱 코드에서 부르는 곳이 없고 스토리와 가이드 문서에만 남아 있었다. 안 쓰는 코드 정리에서 부품 목록에 올라 있어 가이드를 먼저 고쳐야 했다.

## 결정

1. 세 부품을 공용 부품 목록에서 빼고 부품 · 스토리 · 전용 스타일 파일을 지운다.
2. `MetricSwitch` 전용 규칙(`tabs.css` 의 `.nl-metric-switch__item`)과 `SurfaceCard` 면 스타일(`.nl-surface-card`)도 지운다. `surface-card.css` 의 안쪽 조절 면 변수 공유 규칙과 `surface-card.md` 의 `IconRow` 설명은 그대로 둔다.
3. 부품 개수와 스토리 개수는 지운 뒤 실제 값으로 맞춘다.

## 고르지 않은 안

- 스토리와 문서만 남기고 부품은 둠 — 쓰는 곳이 없는 부품을 가이드가 계속 부품으로 소개하게 된다.

## 근거

- 측정: 세 이름과 전용 클래스 이름을 앱 · 기능 · 라이브러리 · 부품 · 테스트 · 스크립트에서 찾아 부르는 곳 0 을 확인했다.

## 바뀌는 곳

- 문서: `docs/ui/README.md` · `docs/ui/contracts.md` · `docs/design/components/dialog.md` · `docs/design/components/tabs.md` · `docs/design/components/surface-card.md` · `docs/design/foundations.md` · `docs/design/patterns.md`
- 코드: `components/ui/{login-prompt,metric-switch,surface-card}.tsx` 와 스토리 삭제, `app/styles/components/{login-prompt,metric-switch}.css` 삭제, `app/styles/components/{tabs,surface-card}.css` · `app/globals.css` 정리
