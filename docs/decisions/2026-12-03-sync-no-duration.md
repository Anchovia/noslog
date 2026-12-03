# 동기화 화면에서 걸린 시간 표시를 없앰

- 상태: 유효
- 날짜: 2026-12-03
- 분야: 디자인 · 화면(데이터 동기화)
- 고른 사람: 사용자 결정(8단계)

## 결정

- 「최근 동기화 결과」 머리 줄 오른쪽의 초 단위 값과 「동기화 이력」 줄의 「걸린 시간: N초」 를 화면에서 뺀다. 필요 없는 기능이라는 사용자 판단이다.
- 이력 줄은 범위 · 숫자 셋만 남는다. 시작 · 완료 시각 값은 데이터 · API 에 그대로 있다.

## 바뀌는 곳

- 코드: `features/sync/components/sync-attempt-summary.tsx`. 문구 키 `sync.lessThanSecond` · `sync.seconds` · `sync.minutes` · `sync.minutesSeconds` · `sync.historyDuration` 을 세 언어에서 지운다.
- 가이드: [동기화](../design/pages/sync.md) 순서 표 3 · 5번 줄.
