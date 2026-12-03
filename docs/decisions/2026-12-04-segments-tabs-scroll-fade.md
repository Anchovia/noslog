# 세그먼트 · 탭도 같은 끝 흐림

- 상태: 유효
- 날짜: 2026-12-04
- 분야: 디자인 · 부품(세그먼트 · 탭 · 칩 줄)
- 고른 사람: 사용자 지시(8단계, 판정 필터 세그먼트가 넘쳐도 끝이 흐려지지 않는다는 지적)

## 맥락

[그릇 칩 줄의 양 끝 흐림](./2026-12-02-chips-scroll-fade.md)은 `nl-chips--wrapped` 에만 걸려 있어, 같은 가로 전환 부품인 세그먼트와 1단 탭 줄, 늘 한 줄로 보이는 칩 줄(`nl-chips--row`)은 넘쳐도 끝이 그대로 잘렸다.

## 결정

- 칩 줄(`nl-chips--wrapped` · `nl-chips--row`), 세그먼트(`nl-segments`), 1단 탭(`nl-tabs--primary`)이 가로로 넘칠 때 같은 규칙을 쓴다. 더 넘길 내용이 있는 방향 끝만 `--nl-spacing-16` 폭으로 흐리게 한다.
- 같은 훅(`useScrollFade`)과 같은 마스크를 쓴다. 새 훅 · 새 값 · 색 · 그림자 · 움직임은 없다.
- 표 · 에디터 · 사진 보기 · 수치 띠처럼 종류가 다른 스크롤과 가이드가 흐림 없음으로 정한 곳은 바꾸지 않는다.

## 근거

사용자 지시(2026-12-04). 규칙은 [필터 — 칩](../design/components/filter.md#칩).

## 바뀌는 곳

- 코드: `app/styles/components/chip.css`(마스크 선택자), `components/ui/segmented-control.tsx` · `area-tabs.tsx` · `area-tab-links.tsx`(훅 연결)
- 문서: `docs/design/components/filter.md` · `segmented-control.md` · `tabs.md`
