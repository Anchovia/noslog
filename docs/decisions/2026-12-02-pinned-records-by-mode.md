# 고정 기록을 Basic · Recital 따로 둠

- 상태: 일부 대체됨(4 고정이 없을 때 베스트 상위 3곡) → [고정 기록 자동 채움 제거](./2026-12-04-pinned-no-auto-fill.md)
- 날짜: 2026-12-02
- 분야: 기능
- 고른 사람: 사용자(「고정 basic 고정, recital 고정 따로 하자」, 스키마 변경 허락 포함)

## 맥락

고정 기록이 모드 구분 없이 하나라서 Recital 보기에서 `gradeRecital` 이 없는 곡 카드는 Grd 줄이 빠졌다.

## 결정

1. `UserPinnedRecord` 에 `mode`(`pinned_record_mode`: basic · recital, 기본 basic)를 더하고 유일 제약을 `(user, mode, position)` · `(user, mode, chart)` 로 바꿨다. 기존 행은 모두 basic 이다. 마이그레이션 `20261202120000_pinned_record_mode`.
2. 모드마다 3개까지 따로 고르고, 같은 곡을 두 모드에 각각 고정할 수 있다. 저장은 그 모드 행만 통째로 바꾼다.
3. 설정 프로필 탭은 「Basic 고정 기록」 · 「Recital 고정 기록」 칸 둘이고 칸 모양은 기존 부품 그대로다. 폼 값은 `pinnedRecordsBasic` · `pinnedRecordsRecital`.
4. 프로필 개요는 지금 보는 모드(`?mode`)의 고정만 보이고, 그 모드에 고른 것이 없으면 그 모드 베스트 상위 3곡(Recital 은 `gradeRecital` 기준)을 보인다.
