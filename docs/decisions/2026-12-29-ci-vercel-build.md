# CI e2e 잡은 배포 명령 `vercel-build` 로 빌드한다

- 상태: 유효
- 날짜: 2026-12-29
- 분야: 구조
- 고른 사람: 사용자(검사 추가 승인)

## 맥락

3.0.4 배포가 `vercel-build` 안의 패턴 경향 채우기(`jiti scripts/backfill-pattern-metrics.ts`)에서 `@/` 경로를 풀지 못해 실패했다. CI 는 `npm run build` 만 돌려 병합 전에 이 실패를 알지 못했다.

## 결정

CI e2e 잡의 빌드 단계는 Vercel 과 같은 `npm run vercel-build` 로 돈다. 마이그레이션, 패턴 경향 채우기, `next build` 를 차례로 실행하며 대상은 그 잡의 시험 DB 다. 잡과 단계는 늘리지 않는다.

## 고르지 않은 안

- `npm run build` 그대로 두기 — 배포 때만 도는 스크립트의 실패가 `main` 병합 뒤에 드러난다

## 근거

- 측정: 리포 밖 복사본과 로컬 시험 DB 에서 e2e 잡과 같은 순서로 돌려 `vercel-build` 가 종료 코드 0 이었다. 두 번째 `migrate deploy` 는 올릴 것이 없다고 끝난다.
- 측정: e2e 시드와 카탈로그를 넣은 DB 에는 공개 채보가 0개라 `chart_pattern_metrics` 에 늘어나는 줄이 없다.
- 측정: 경로를 고치기 전의 `lib/chart-pattern/schema.ts` 로는 같은 DB 에서 채우기가 `Cannot find module '@/lib/chart-pattern/constants'` 로 종료 코드 1 이었다.

## 바뀌는 곳

- 문서: `README.md` 「테스트와 CI」 잡 표
- 코드: `.github/workflows/ci.yml` 의 e2e 잡
