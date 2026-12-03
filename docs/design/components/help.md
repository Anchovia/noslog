# 도움말

`TermHelp` · 기준 설명 `nl-info-trigger`

두 모양 모두 마우스 올림 · 포커스 · 탭으로 연다.

## 용어 뜻

`TermHelp` = 점선 밑줄 글자 + ? 16(간격 4) → 위쪽 작은 창(면 `surface/elevated`(`--nl-floating-surface`) · 글자 `content/default` · `radius/small` · 그림자 `--nl-overlay-shadow` · 최대 280 · 안쪽 4 8 · 제목 `nl-component-title` + 설명 `nl-body-secondary`).

- 오락실 기체 상태 이유만 줄 끝을 맞추려고 ? 없이 점선.
- `plain` + `iconButton` 은 아이콘 하나를 원 면 32(`surface/control` · 올림 `surface/control-hover`) 가운데 16 으로 담은 단추다(이벤트 작성 위 막대 도움말). plain 규칙은 그대로.
- `plain` 변형은 창 안 내용을 자유롭게 둔다(기여 라벨 · 업적 배지 정보 카드). 업적 배지 정보 카드는 카드라 떠 있는 창 규격이다.

## 기준 설명

라벨 뒤 ⓘ 16(`nl-info-trigger` — 누르는 영역은 컨트롤 높이, 자리 차지 없음) → 같은 작은 창.

- 설명이 긴 곳(「패턴 경향 기준」)만 ⓘ 를 누르면 대화상자([정보 창](./dialog.md#창-안-내용--종류별)).
- ⓘ 는 올림 · 누름 · 키 포커스 때 아이콘 둘레에 원 24 면 `surface/control-hover` 가 깔리고 아이콘이 `content/strong` 이 된다. 면은 자리를 차지하지 않는다.
- 모두가 알아야 할 기준은 도움말로 숨기지 않고 늘 보이는 글로 둔다.
- 제목 옆 ⓘ 는 두지 않는다(서열표는 메타 줄 「안내」 링크).

## 동작

- 한 번에 하나만 열린다. 옆 배지 · 라벨로 옮기면 먼저 것이 바로 닫히고 그 자리에서 내용만 바뀐다.
- 열려 있을 때 같은 것을 누르면 닫힌다. 누름으로 닫은 직후 200ms 는 다시 열지 않는다. Escape 로 닫은 뒤에는 막지 않고 곧바로 다시 열린다.
- 용어 도움말은 툴팁 움직임(⑧), 업적 배지 정보 카드는 떠 있는 메뉴 움직임(③)이다([기초값 — 움직임](../foundations.md#움직임)).

## 바뀐 기록

- [2026-11-19 움직임 판 남은 칸과 반영](../../decisions/2026-11-19-motion-apply.md)
- [2026-10-29 ⓘ 의 올림](../../decisions/2026-10-29-info-trigger-hover.md)
- [2026-10-28 전수 검수 — 도움말 제목 글자 · Escape 뒤 다시 열기](../../decisions/2026-10-28-audit-fixes.md)
- [2026-10-27 툴팁 어두운 회색 면(Spotify)](../../decisions/2026-10-27-tooltip-dark-surface.md)
- [2026-10-26 Geist 색 · 모서리 · 포커스 — 툴팁 면 · 모서리](../../decisions/2026-10-26-geist-color-radius.md)
- [2026-10-25 체계 묶음 — 용어 도움말 창 색 · 모서리](../../decisions/2026-10-25-design-system-cluster.md)
- 2026-10-01 도움말 여는 개수 · 닫는 법
- 2026-09-22 제목 옆 ⓘ 없앰(서열표)
- 2026-09-15 도움말 모양
