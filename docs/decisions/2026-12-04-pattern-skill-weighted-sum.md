# 패턴 실력은 전체 기록을 감쇠 합산으로

- 상태: 유효
- 날짜: 2026-12-04
- 분야: 기능
- 고른 사람: 사용자 지시(「전체 악곡 기준 · 곡별 가중치」 「추천대로 구현」)

## 맥락

패턴 실력은 베스트 50 채보(Grd 순)의 칸별 세기 평균이라 성과가 들어가지 않고, 패턴이 없는 채보가 평균을 깎아 최상위 플레이어도 낮게 나왔다. 상위 N곡을 고르는 방식은 낮은 곡이 뽑히면 값이 흔들려 거절됐다. osu! 성능 점수와 Etterna 의 합산 구현을 읽고 osu! 꼴을 골랐다.

## 결정

- 기록마다 칸별 기여 = 그 칸 세기(0–1, 변박은 단계 ÷ 3) × Grd 달성률(그 채보 최대 Grd 대비 낸 Grd, 0–1).
- 칸마다 기여를 큰 순으로 줄 세워 0.95 를 곡마다 한 번씩 더 곱해 합하고, 만점 기여가 끝없이 이어질 때의 합(20)으로 나눠 0–100 으로 바꾼다. 기록을 자르지 않고 전부 쓴다.
- 최대 Grd 는 전부 ◆JUST · 풀콤보 · P 일 때의 Basic Grd 이고 노트 수는 채보 노트 수, 없으면 그 기록의 판정 합이다. 최대를 알 수 없는 기록은 뺀다.
- 상위 % · 비교 평균 식은 그대로다. 비교 집단 값도 같은 식으로 모든 기록에서 계산한다.

## 결과

- 한 곡으로는 한 자리 수라 한두 곡으로 100 이 나오지 않고, 만점 곡 50개면 상한 대비 92 로 모든 곡을 칠 필요가 없다.
- 기록이 많은 사람이 유리한 누적형이다. 20 은 이 결정의 기준이라 바꾸면 모든 값이 비례해 바뀐다.
- 비교 집단 쿼리가 베스트 50 만이 아니라 점수 공개 사람의 모든 기록을 읽는다. 결과는 한 시간 캐시한다.

## 근거

- [osu! Performance points](https://osu.ppy.sh/wiki/en/Performance_points), [Etterna rating_calc.rs](https://docs.rs/etterna/0.1.0/src/etterna/rating_calc.rs.html)

## 바뀌는 곳

- 코드: `features/profile/lib/pattern-skill.ts` · `features/profile/server/profile-pattern-service.ts`
- 문서: `docs/design/pages/profile.md`
- 테스트: `tests/profile-pattern-skill.test.ts`
