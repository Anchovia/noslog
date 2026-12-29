# 점수 비공개 전환과 탈퇴는 패턴 비교 집단 캐시를 바로 비운다

- 상태: 유효
- 날짜: 2026-12-22
- 분야: 기능
- 고른 사람: 사용자(추천대로)

## 맥락

패턴 실력의 비교 집단 캐시는 `patternMetrics` 태그만 달아, 점수를 비공개로 바꾸거나 탈퇴해도 한 시간이 지날 때까지 비교 값에 남았다.

## 결정

점수 비공개를 바꾸거나 계정을 지우면 비교 집단 캐시를 바로 비운다. 비교 집단 캐시에만 `patternPopulation` 태그를 더하고 `patternMetrics` 태그는 그대로 둔다.

## 고르지 않은 안

- 지금 그대로(시간당 한 번만 갱신): 비공개로 바꾼 사람의 값이 비교에 남는다.
- `patternMetrics` 태그를 비우기: 채보 패턴 지표 캐시까지 비운다.

## 근거

- 코드: 비교 집단은 `unstable_cache` 한 곳이고 `patternMetrics` 를 비우는 곳은 채보 공개뿐이었다.

## 바뀌는 곳

- 문서: `docs/design/pages/profile.md` 의 패턴 실력
- 코드: `lib/cache-tags.ts` · `features/profile/server/profile-pattern-service.ts` · `features/settings/server/settings-save-service.ts` · `features/settings/server/account-deletion-service.ts`
