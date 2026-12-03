# 부품 선을 당근 기준으로 — 검색칸 · 파일 줄은 선 없음, 입력 계열 · 체크 · 라디오는 1px

- 상태: 일부 대체됨(쓰지 않게 된 부품 scale-picker 를 지움) → [2026-12-01 공통 층 6단계](./2026-12-01-common-layer-stage6.md), (2026-11-27 후속: 그림 없는 자켓의 서열 틀 선 끔) → [2026-12-03 서열표 자켓 없는 칸 선](./2026-12-03-tier-empty-jacket-line.md)
- 날짜: 2026-11-26
- 분야: 디자인 · 부품
- 고른 사람: 사용자(부품 선 판 여섯 칸을 「추천대로 모두」 로 고름, 판 version 1795686483-525f)

## 맥락

부품 선은 Spectrum 2 시절 값(입력 계열 2px 경계, 검색칸 경계, 체크박스 · 라디오 2px 링)이 그대로 남아, 같은 입력 계열이 당근 기준선(1px · 면으로 구분)과 달랐다. 3단계 색 결정은 선을 「선이 곧 모양인 부품」 에만 쓰기로 했지만 굵기와 대상은 정하지 않았다.

## 결정

1. 검색칸(평소 · 포커스 · 지도 위 검색칸)은 선이 없다. 면 `surface/search` 와 놓인 것 그림자 `--nl-card-shadow` 하나로 보이고, 포커스는 포커스 링으로만 보인다.
2. 입력칸 · 여러 줄 입력 · 단위 입력은 선 굵기를 2px 에서 1px 로 줄인다. 색 `border/input` 은 그대로이고 오류 경계도 1px 이다. 포커스는 테두리 색을 바꾸지 않고 [포커스](../design/foundations.md#포커스)의 둘레 링(2px `focus/ring`)이며 1px 선은 그대로 둔다.
3. 스테퍼 둘레 선도 1px 이다.
4. 파일 줄은 선이 없다.
5. 체크박스 · 체크 목록 상자 · 라디오 고리 선은 1px 이다. 고른 모양(체크 면 · 라디오 굵은 고리)은 결정된 모양 그대로다.
6. 적용 조건 알약 · 숫자 척도 칸 · 업적 고르기 칸의 선 색은 `border/input` 이 아니라 `border/default` 다. 굵기는 1px 그대로다.
7. 공지 편집기 · 채보 에디터 입력칸도 공용 부품 새 모양을 따른다(사용자 2026-11-26). AGENTS.md · 관리자 화면 가이드도 같은 뜻으로 고침.

## 고르지 않은 안

- 지금 꼴(면 + 2px 선) 유지 — 당근 기준선과 달라 부품마다 선 굵기가 갈린다
- 당근 입력칸 꼴(1px 선 · 면 없음)을 검색칸에도 쓰기 — 검색칸은 면 `surface/search` 와 그림자로 구분한다
- 다른 칸(스테퍼 · 파일 줄 · 체크 · 라디오 · 선 색)은 판에 적힌 「지금」 꼴을 고르지 않았다

## 근거

- 판(비공개)의 칸마다 「정본 영향」 줄에 값을 적었고 이 파일이 그 값을 옮긴다.
- 포커스 링 · 셀렉트 · 버튼 · 칩 · 카드 · 메뉴는 이미 당근과 같아 건드리지 않는다.

## 바뀌는 곳

- 문서: `docs/design/foundations.md`(색 표 `border/default` · `border/input` · 선 표 · 선 규칙 · 지도 위 검색칸), `components/field.md` · `form-controls.md` · `filter.md`, `pages/achievements.md`
- 코드: `app/styles/components/{search,input,stepper,file-row,check,radio-group,applied,scale-picker}.css` · `app/styles/community.css`(의견 입력칸 안쪽 보정) · `app/styles/achievements.css` · `app/styles/components/markdown-editor.css`(포커스 링 통일)
- 후속(2026-11-27): 그림 없는 자켓의 서열 틀 선을 꺼 어디서나 한 겹(`app/styles/tiers.css`), 선 부품 목록에 그림 틀 추가([기초값 — 선](../design/foundations.md#선)), 함께 바뀐 문서 `pages/tiers.md`(자켓 윤곽을 「그림 틀」 로 맞추고 선 절 링크) · `components/markdown-editor.md`(상자 2px 는 이 부품만의 규칙), 라디오 고른 경계 코드를 가이드 6 에 맞춤(`app/styles/components/radio-group.css`, 가이드 [form-controls](../design/components/form-controls.md) 원 20 · 고리 6)
- 손대지 않음: 관리자 화면, 공지 편집기 · 채보 에디터 화면 파일(공용 부품을 따라 바뀜)
