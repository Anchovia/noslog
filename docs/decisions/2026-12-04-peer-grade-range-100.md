# 비슷한 Grd 비교 범위를 ±100 으로

- 상태: 유효
- 날짜: 2026-12-04
- 분야: 기능
- 고른 사람: 사용자 지시(「±200 Grd 평균 말고 ±100 Grd 평균으로 하자」, 판정 분석도 같게)

## 결정

- 프로필 패턴 분석의 비교 평균과 악곡 상세 판정 분석의 비슷한 Grd 평균 모두 내 Grd ±100 안의 다른 플레이어를 쓴다(예전 ±200).
- 범례 문구는 「±100 Grd 평균」(ko · en · ja).
- 최소 표본 수 · 본인 제외 · 평균이 없을 때 숨김 규칙은 그대로다.

## 바뀌는 곳

- 코드: `lib/music/peer-score-comparison.ts` · `features/profile/lib/pattern-skill.ts` · 문구 `profile.pattern.peers`(ko · en · ja)
- 문서: `docs/design/pages/profile.md` · `docs/design/product-rules.md`
- 테스트: `tests/peer-score-comparison.test.ts` · `tests/profile-pattern-skill.test.ts`
