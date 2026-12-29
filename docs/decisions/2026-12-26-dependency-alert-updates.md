# 의존성 보안 경고를 판 올림과 overrides 로 닫는다

- 상태: 유효
- 날짜: 2026-12-26
- 분야: 구조
- 고른 사람: 사용자(추천대로)

## 맥락

GitHub 의존성 경고 6건(critical 1 · high 2 · medium 3)이 열려 있었다. 지금 뚫리는 경로는 찾지 못했지만 vite 경고는 CISA 실제 악용 목록에 있고 저장소는 공개다.

## 결정

- `vite` 는 8.3.7, `prisma-lint` 는 ^0.14.1, lock 의 es-toolkit 은 1.54.0 으로 올린다.
- package.json overrides 의 `"prisma": { "mysql2": "3.25.0" }` 은 임시 값이다. mysql2 3.25.0 이상을 담은 Prisma 7.x 판으로 올릴 때 뺀다. 확인할 곳은 [prisma/orm PR 31708](https://github.com/prisma/orm/pull/31708) 과 `npm view prisma@<새 판> dependencies.mysql2` 다.
- overrides 의 `"@joshwooding/vite-plugin-react-docgen-typescript": "0.9.1"` 도 임시 값이다. `@storybook/react-vite` 가 이 판을 허용하는 판으로 올라가면 뺀다.

## 고르지 않은 안

- 그대로 두기 — 경고 6건이 계속 열려 있고, Storybook 을 네트워크에 열면 vite 의 critical 결함에 노출된다
- glob 만 overrides 로 14.0.9 를 강제 — 조사 당일 나온 minimatch 11.0.27 이 따라온다
- mysql2 를 최신 판으로 — 3.26.0 부터 TLS 없는 MySQL 8 로그인이 깨질 수 있다
- semver 6.3.1 까지 올리기 — 이번에 고른 범위 밖이다

## 근거

- 조사 기록: [의존성 보안 경고와 Sourcery 검사 결과](../research/2026-12-26-dependency-alerts.md)
- 권고: GHSA-p4f5-76q4-ffq7(vite) · GHSA-mc5p-3gj7-h877(es-toolkit) · GHSA-f763-mv98-7rv9(mysql2) · GHSA-qxr8-q827-836c(glob) · GHSA-c859-jr93-m5j4 · GHSA-g3hv-75wg-m249(minimatch)
- 설치 결과: `npm audit` 는 9건에서 semver 1건(moderate)으로, `npm audit --omit=dev` 는 high 3건에서 0건으로 줄었다

## 바뀌는 곳

- 문서: `README.md` 의 의존성 권고 문단
- 코드: `package.json` · `package-lock.json`
