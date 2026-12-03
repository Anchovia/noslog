# 폼 컨트롤

`Checkbox` · `RadioGroup` · `RangeSlider` · `Switch` · `Stepper`

## 체크박스

- 줄 높이 32 · 상자 20 · `radius/small` · 면 없음(바탕 그대로) · 테두리 `--nl-stroke-default`(1) `border/input` · 체크 표시는 SEED checkmark medium. 체크하면 `primary/default` 면 · 테두리 + `on-primary` 체크. 상자 ↔ 라벨 8. 라벨은 14/20 · 400 · `content/strong` 이고 체크해도 400 이다.
- 올림 · 누름에 몸통(경계 · 면)이 평소 그대로고, 키 포커스는 [공용 포커스](../foundations.md#포커스) 겉 링만 붙는다. 비활성은 경계 · 체크한 면 · 라벨 글자가 `content/disabled` 다.
- 저장 버튼이 있는 폼의 켜기 · 끄기에 쓴다. 보이는 라벨 필수.

## 라디오

- 줄 높이 32 · 원 20 · 면 없음 · 테두리 1 `border/input`(체크박스와 같음). 고르면 `primary/default` 테두리가 6 으로 굵어진다(Spectrum 2). 원 ↔ 라벨 10.
- 올림 · 누름에 몸통(경계 · 고른 6 링)이 평소 그대로고, 키 포커스는 [공용 포커스](../foundations.md#포커스) 겉 링만 붙는다. 비활성은 테두리 · 라벨 글자가 `content/disabled` 다. 규칙은 `app/styles/components/radio-group.css` 에 있다.
- 라디오 줄 = 높이 32 · 줄 사이 0.
- 선택지가 적고 늘지 않을 곳은 라디오(신고 사유 4개), 늘어날 곳은 셀렉트.
- 묶음 오류는 묶음 아래 한 줄(`FormField` 오류와 같은 모양).
- 창 · 온보딩 폼의 묶음 제목은 칸 라벨 모양(`labelStyle="field"`, 라벨 → 선택지 8). 설정 구역의 묶음 제목은 `nl-component-title`.

## 슬라이더

- 높이 32 · 트랙 4 `track`(양끝 12 안쪽) · 채운 점 16(누르는 자리 24).
- 고른 구간 색은 기본 `primary/default`. `RangeSlider accent` 로 바꿀 수 있다(악곡 레벨 범위의 난이도 색).
- 올림 · 끌기 변화는 없다. 포커스는 [공용 포커스](../foundations.md#포커스).

## 라디오

- 줄 높이 32 · 원 20 · 면 없음 · 테두리 1 `border/input`(체크박스와 같음). 고르면 `primary/default` 테두리가 6 으로 굵어진다(Spectrum 2). 원 ↔ 라벨 10.
- 올림 · 누름에 몸통(경계 · 고른 6 링)이 평소 그대로고, 키 포커스는 [공용 포커스](../foundations.md#포커스) 겉 링만 붙는다. 비활성은 테두리 · 라벨 글자가 `content/disabled` 다. 규칙은 `app/styles/components/radio-group.css` 에 있다.
- 라디오 줄 = 높이 32 · 줄 사이 0.
- 선택지가 적고 늘지 않을 곳은 라디오(신고 사유 4개), 늘어날 곳은 셀렉트.
- 묶음 오류는 묶음 아래 한 줄(`FormField` 오류와 같은 모양).
- 창 · 온보딩 폼의 묶음 제목은 칸 라벨 모양(`labelStyle="field"`, 라벨 → 선택지 8). 설정 구역의 묶음 제목은 `nl-component-title`.

## 슬라이더

- 높이 32 · 트랙 4 `track`(양끝 12 안쪽) · 채운 점 16(누르는 자리 24).
- 고른 구간 색은 기본 `primary/default`. `RangeSlider accent` 로 바꿀 수 있다(악곡 레벨 범위의 난이도 색).
- 올림 · 끌기 변화는 없다. 포커스는 [공용 포커스](../foundations.md#포커스).

## 스위치

- 누르는 즉시 적용되는 켜고 끄기에만. 저장 버튼이 있는 폼 안은 체크박스.
- 트랙 32 × 20 · 모서리 원. 11-26 트랙 24 를 따르지 않는 예외다(사용자 2026-12-02, 26×16 을 ×1.25 비례로 키움). 둘레 선은 없다.
- 꺼짐 = `switch-track-off` 채운 트랙 · 손잡이 10 `switch-thumb`(트랙 왼쪽 4). 켜짐 = `primary/default` 밝은 트랙 · 어두운 손잡이 12 `on-primary`(오른쪽 4). 손잡이는 트랙 세로 가운데다.
- 올림 · 누름에 몸통(트랙 · 손잡이)이 평소 그대로고, 키 포커스는 [공용 포커스](../foundations.md#포커스) 겉 링만 붙는다.
- 비활성은 몸통(트랙 · 손잡이)을 그대로 두고 불투명도 0.38 이다(스위치 부품 값).
- 손잡이 · 바탕색 움직임은 [기초값 — 움직임 ⑨](../foundations.md#움직임).
- 라벨은 `<label htmlFor>` 로 이어 줄 글자를 눌러도 켜고 끈다.

## 숫자 스테퍼

`Stepper` — 작은 정수(대수).

- − · 값(+ 단위) · + 한 줄. 높이 medium 40 · 입력칸과 같은 면 없음 · 1px 경계 `border/input` · `radius/control` · 값 칸 최소 64.
- 버튼은 선 안쪽 높이 정사각이고, 올림 · 누름 · 키 포커스에 면 `surface/control-hover` · 글자 `content/strong` 이다. 비활성 · 끝 값에 닿은 버튼은 글자 `content/disabled`.
- 값 글자는 `nl-control`(고정폭 숫자 아님).

## 바뀐 기록

- [2026-12-03 체크 상자와 글자 사이 간격 정리](../../decisions/2026-12-03-check-gap-8.md)
- [2026-11-27 체크박스 · 라디오 · 스위치 올림 · 누름](../../decisions/2026-11-27-check-radio-switch-states.md)
- [2026-11-26 부품 선을 당근 기준으로](../../decisions/2026-11-26-component-lines-daangn.md)
- [2026-11-26 컨트롤 크기를 다섯 단계로](../../decisions/2026-11-26-control-size-five-steps.md)
- [2026-11-26 공용 부품 4단계 — 크기 단계 · 역할 변수 · 모서리](../../decisions/2026-11-26-components-stage4.md)
- [2026-11-19 움직임 판 남은 칸과 반영](../../decisions/2026-11-19-motion-apply.md)
- [2026-10-28 전수 검수 — 스테퍼 값 글자](../../decisions/2026-10-28-audit-fixes.md)
- [2026-10-27 부품 · 자리마다 쓰는 토큰을 Adobe 것으로 바꿈](../../decisions/2026-10-27-spectrum-components.md)
- [2026-10-26 Geist 색 · 모서리 · 포커스 — 체크박스 · 라디오 경계 · 스위치 · 고른 숫자](../../decisions/2026-10-26-geist-color-radius.md)
- [2026-10-25 체계 묶음 — 체크박스 · 라디오 크기 · 경계 · 스위치 크기](../../decisions/2026-10-25-design-system-cluster.md)
- [2026-10-24 토큰 정리 — 무채색 · 포커스 · 덧붙인 접근성 정리](../../decisions/2026-10-24-token-cleanup.md)
- [2026-10-21 꺼진 스위치 · 스테퍼](../../decisions/archive/2026-09-10_2026-10-23.md#2026-10-21)
- [2026-10-01 스위치](../../decisions/archive/2026-09-10_2026-10-23.md#2026-10-01)
- [2026-09-17 숫자 척도 · 나머지 숫자 표시](../../decisions/archive/2026-09-10_2026-10-23.md#2026-09-17)
- [2026-09-12 슬라이더 · 라디오 · 체크박스 모양](../../decisions/archive/2026-09-10_2026-10-23.md#2026-09-12)
