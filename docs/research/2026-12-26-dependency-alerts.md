# 의존성 보안 경고와 Sourcery 검사 결과의 실제 위험

2026-12-26 조사. 대상은 `dev` 의 `4ea194c6`, Node 24.18.0, npm 11.16.0.

## 지금 열린 경고

`gh api repos/Anchovia/noslog/dependabot/alerts?state=open` 결과는 6건이다. 모두 `package-lock.json` 이다.

| 번호 | 패키지     | 표시     | GitHub 구분 | 권고                | 영향 범위       | 고친 판 | 설치된 판 |
| ---- | ---------- | -------- | ----------- | ------------------- | --------------- | ------- | --------- |
| 61   | es-toolkit | high     | 런타임      | GHSA-mc5p-3gj7-h877 | 1.26.0 – 1.53.0 | 1.53.1  | 1.39.10   |
| 60   | mysql2     | high     | 개발        | GHSA-f763-mv98-7rv9 | 3.24.6 이하     | 3.25.0  | 3.24.4    |
| 58   | vite       | critical | 개발        | GHSA-p4f5-76q4-ffq7 | 8.3.0 – 8.3.6   | 8.3.7   | 8.3.3     |
| 55   | minimatch  | medium   | 개발        | GHSA-c859-jr93-m5j4 | 7.4.0 – 11.0.7  | 11.0.8  | 10.2.6    |
| 53   | glob       | medium   | 개발        | GHSA-qxr8-q827-836c | 13.0.5 – 14.0.5 | 14.0.6  | 13.0.7    |
| 51   | minimatch  | medium   | 개발        | GHSA-g3hv-75wg-m249 | 7.0.0 – 11.0.0  | 11.0.1  | 10.2.6    |

GitHub 이 자동으로 닫은 개발 의존성 경고 세 건(#59 semver 6.3.1, #54 glob 11.1.0, #39 zod 3.25.76)은 `npm audit` 에는 남아 있다.

## NosLog 에서 조건이 성립하는가

### vite

- [권고](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7)는 개발 서버를 네트워크에 연 경우에 해당한다.
- vite 는 Storybook 과 Vitest 만 쓴다. `next dev` · `next build` 는 쓰지 않는다.
- Storybook 10.6.5 는 `--host` 가 없으면 `127.0.0.1` 에서만 듣는다(`node_modules/storybook/dist/core-server/index.js` 의 `getListenHost`). Vitest 브라우저 서버도 host 를 주지 않으면 localhost 다. 리포의 스크립트와 설정에 `--host` 는 없다.
- [CISA 실제 악용 목록](https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json)에 2026-12-11 올랐다(2026.12.23 판). EPSS 0.59(2026-12-25). 다른 다섯 건의 CVE 는 그 목록에 없다.

### es-toolkit

- [권고](https://github.com/toss/es-toolkit/security/advisories/GHSA-mc5p-3gj7-h877)는 `es-toolkit/compat` 의 `template` 에 해당한다.
- recharts 3.9.2 를 통해 관리자 대시보드 그래프의 브라우저 묶음에 들어간다. recharts 가 부르는 것은 `get` · `sortBy` · `omit` · `range` · `maxBy` · `minBy` · `sumBy` · `last` · `throttle` · `uniqBy` 이고 `template` 은 없다. NosLog 코드는 es-toolkit 을 직접 부르지 않는다.

### mysql2

- [권고](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-f763-mv98-7rv9)는 MySQL 서버에 질의를 보내는 경우에 해당한다.
- `prisma@7.10.1` 이 판을 못박아 설치한다. `prisma` CLI 안에서 Studio 가 MySQL 주소를 받을 때만 불러온다. NosLog 는 Postgres 다.
- Prisma 는 [이슈 31534](https://github.com/prisma/orm/issues/31534) 를 받아 2026-12-26 에 [PR 31708](https://github.com/prisma/orm/pull/31708)(v7 브랜치, 3.25.0 고정)을 열었다. 조사 시점에 합치기 전이다.
- 3.26.0 부터는 TLS 없는 MySQL 8 로그인에 `allowPublicKeyRetrieval` 이 필요해 Studio 가 깨질 수 있다고 그 PR 이 적었다. 그래서 3.25.0 이다.

### glob · minimatch

- 세 권고(표의 번호)는 바깥에서 받은 무늬를 다루는 코드에 해당한다.
- 설치 경로는 둘이다. `prisma-lint@0.13.1` 의 glob 11.1.0 은 `prisma-lint prisma/schema` 만 돈다. `@joshwooding/vite-plugin-react-docgen-typescript@0.7.0` 의 glob 13.0.7 은 `reactDocgen` 이 `react-docgen-typescript` 일 때만 불리는데 NosLog 는 기본값 `react-docgen` 이다.
- glob 13 과 minimatch 10 에는 고친 판이 없다.

## 올리는 길

| 바꾸는 것                        | 방법                              | 닫히는 경고  |
| -------------------------------- | --------------------------------- | ------------ |
| vite 8.3.3 에서 8.3.7            | `package.json` 고정 판            | #58          |
| es-toolkit 1.39.10 에서 1.54.0   | `npm update es-toolkit` (lock 만) | #61          |
| mysql2 3.24.4 에서 3.25.0        | `overrides.prisma.mysql2`         | #60          |
| prisma-lint 0.13.1 에서 0.14.1   | `package.json` 범위               | #51 #55 일부 |
| docgen 플러그인 0.7.0 에서 0.9.1 | `overrides`                       | #53 #51 #55  |

- [vite 8.3.7](https://github.com/vitejs/vite/releases/tag/v8.3.7) 은 8.3.6 대비 실행 코드 변화가 Rolldown 올림뿐이다. 8.3.4 – 8.3.6 은 버그 수정 위주다. 8.4.6 은 고치는 데 필요 없다.
- [prisma-lint 0.14.0](https://github.com/loop-payments/prisma-lint/releases) 은 Node 22.17 이상을 요구하고 glob 을 Node 내장으로 바꿨다. 2026-12-23 에 나왔다.
- [docgen 0.9.1](https://github.com/joshwooding/vite-plugin-react-docgen-typescript/releases) 은 glob 을 tinyglobby 로 바꿨다. `@storybook/react-vite` 10.6.11 까지 `^0.7.0` 을 요구해 overrides 가 필요하다.
- glob 만 14.0.9 로 강제하는 길은 조사 당일 나온 minimatch 11.0.27 을 끌고 와서 고르지 않았다.
- es-toolkit 1.54.0 은 `throttle` 시점을 바꿨다. recharts 는 `ResponsiveContainer` 에 `debounce` 를 줄 때만 쓰고 NosLog 는 주지 않는다.

## 시험 결과

리포 밖에 `dev` 를 두 벌 복제해 `.env` 없이 CI 의 가짜 값으로 돌렸다. 올린 쪽은 위 표의 다섯 가지를 모두 적용하고 `npm ci` 를 새로 했다. macOS 에서만 돌렸고 e2e 는 돌리지 않았다.

| 명령                                 | 올리기 전                       | 올린 뒤               |
| ------------------------------------ | ------------------------------- | --------------------- |
| `npm run typecheck` · `lint`         | 성공                            | 성공                  |
| `npm test`                           | 2283 통과 · 47 건너뜀           | 2283 통과 · 47 건너뜀 |
| `npm run build`                      | 성공                            | 성공                  |
| `npm run test:storybook`             | 174 통과                        | 174 통과              |
| `build-storybook` · `lint:schema` 등 | 성공                            | 성공                  |
| `npm audit` 전체                     | 9(critical 1 · high 5 · 중간 3) | 1(중간, semver)       |
| `npm audit --omit=dev`               | high 3                          | 0                     |

- `test` 의 건너뜀 47개는 `TEST_DATABASE_URL` 이 필요한 db 테스트다. 빌드 중 sitemap 의 DB 조회는 두 쪽 모두 접근 거부였고 빌드는 끝났다.
- lock 에서 바뀐 것은 52개다(버전 변경 35 · 추가 5 · 삭제 12). 운영 구분은 es-toolkit 1.39.10 → 1.54.0, nanoid 3.3.18 → 3.3.20, source-map-js 1.2.2 → 1.3.0 셋이다.
- 버전이 바뀌거나 추가된 것은 es-toolkit, mysql2, sql-escaper, vite 와 그 안의 postcss, rolldown 과 플랫폼 바인딩, `@rolldown/pluginutils`, `@oxc-project/types`, `@napi-rs/wasm-runtime`, `@emnapi/*`, prisma-lint, `@mrleebo/prisma-ast`, chevrotain 묶음, `@kejistan/enum`, docgen 플러그인, nanoid, source-map-js 다.
- 빠진 것은 glob 둘, minimatch, path-scurry 와 그 lru-cache, minipass, jackspeak, `@isaacs/cliui`, package-json-from-dist, named-placeholders, prisma-lint 의 zod, regexp-to-ast 다.
- 서버 추적 파일(`.next/**/*.nft.json` 120개)에는 두 쪽 모두 vite · mysql2 · es-toolkit · glob · minimatch 가 없다.
- 관리자 그래프 부품을 따로 묶어 Chromium 에서 그렸다. 선 경로 · 눈금 17개 · 툴팁 · 폭을 800 에서 500 으로 줄인 결과가 전후 같고 오류는 0이다.
- Storybook 을 옵션 없이 띄우면 전후 모두 `127.0.0.1` 에서만 듣고 랜 주소 요청은 거부됐다. 8.3.7 에 수정이 들어간 것도 확인했다.
- `npm audit` 에 남는 semver 6.3.1 은 `npm update semver` 로 네 곳이 6.3.2 가 되어 0건이 된다(lock 만, 시험은 하지 않았다).

## 적용 결과

2026-12-26 에 「올리는 길」 의 다섯 가지를 리포에 적용했다.

- lock 에서 바뀐 52개는 복사본 시험과 패키지 · 판이 같다. Linux 용 선택 패키지는 빠진 것이 없고 rolldown 바인딩 판만 올랐다.
- `npm test` 2283 통과 · 47 건너뜀, `test:storybook` 174 통과다. typecheck, lint, `lint:schema`, `lint:migrations`, `format:check`, `prisma validate` 도 성공했다.
- `build` 와 `build-storybook` 은 env 파일이 없는 복사본에서 성공했다. 리포에서 돌리면 `next build` 가 운영용 env 파일을 읽는다.
- `npm audit` 는 semver 1건(moderate), `--omit=dev` 는 0건이다.
- GitHub 경고는 `main` 에 들어가야 닫힌다.

## Sourcery 보안 검사 4건

2026-12-26 첫 검사 화면에 High 4건이 나왔다(critical · medium · low 0). 화면은 사용자가 옮겨 준 글로만 봤다.

| Sourcery 항목                                      | 판정             | 이유                                       |
| -------------------------------------------------- | ---------------- | ------------------------------------------ |
| es-toolkit 81                                      | 올리는 김에 같이 | GitHub #61 과 같다                         |
| `announcements/[slug]/page.tsx` XSS 80             | 고칠 필요 없음   | 잘못 짚음                                  |
| mysql2 74                                          | 올리는 김에 같이 | GitHub #60 과 같다                         |
| `@img/sharp-libvips-darwin-arm64` LGPL 라이선스 70 | 고칠 필요 없음   | 취약점이 아니고 지금 배포 방식과 맞지 않다 |

### 공지 화면의 `dangerouslySetInnerHTML`

- 넣는 것은 본문이 아니라 JSON-LD(`application/ld+json`) 데이터다. `JSON.stringify` 뒤에 모든 `<` 를 `\u003c` 로 바꿔 `script` 태그를 빠져나올 수 없다. 저장할 때가 아니라 출력할 때 바꾸므로 옛 글도 같은 처리를 거친다.
- 자유롭게 쓰는 값은 제목 하나이고 관리자만 쓴다(`requireAdmin`, 80자). 주소는 `^[a-z0-9]+(?:-[a-z0-9]+)*$` 만 받고 언어 · 날짜 · 사이트 주소는 서버가 정한다. 공지를 쓰는 코드는 관리자 서비스 한 곳이고 자동 번역 경로는 없다.
- 본문은 `react-markdown` 이 `skipHtml` · 허용 요소 목록 · 주소 검사를 거쳐 그린다. `tests/public-announcements.test.ts` 가 본문을 검사한다. JSON-LD 이스케이프를 보는 테스트는 찾지 못했다.
- 리포 밖 복사본에서 제목 7개와 본문 25개의 우회 입력을 실제 부품으로 그려 Chromium 에서 열었다. 스크립트 실행 · 이벤트 속성 · `javascript:` 주소는 0건이고 JSON-LD 의 제목은 입력과 같았다. 일부러 이스케이프를 뺀 대조 페이지는 잡혔다. DB 는 쓰지 않았다.
- 그 대조 페이지도 `proxy.ts` 와 같은 `script-src` nonce 정책을 걸면 스크립트가 실행되지 않았다. 둘째 방어선이다.
- HTML 을 직접 넣는 다른 자리는 `app/layout.tsx`, `features/home/components/home-page.tsx`(같은 이스케이프), `lib/bookmarklet.ts` 다. 2026-12-15 보안 점검 보고서(비공개)도 `dangerouslySetInnerHTML` 자리를 고정 글이거나 이스케이프한다고 적었다.

### sharp 가 쓰는 libvips 의 LGPL

법률 자문이 아니다.

- `sharp`(Apache-2.0)가 `@img/sharp-libvips-*`(LGPL-3.0-or-later)를 [미리 빌드된 공유 라이브러리](https://github.com/lovell/sharp-libvips)로 받아 실행 때 불러 쓴다. lock 에는 플랫폼별 판이 여러 개이고 설치되는 것은 그 기계의 것뿐이다.
- 쓰는 곳은 서버 코드 두 곳(`lib/uploads/strip-image-metadata.ts`, `features/profile/server/profile-card-avatar.ts`)과 로컬 스크립트 하나다. 빌드 결과의 브라우저 파일에는 없다.
- macOS 판은 `os: darwin` 이라 Linux 인 Vercel 에는 설치되지 않는다. 같은 라이선스의 Linux x64 판이 들어갈 것이다(Vercel 함수 안은 확인하지 않았다).
- 저장소는 public 이지만 바이너리를 담지 않고 릴리스에 첨부한 파일도 없다.
- [GPL 3.0](https://www.gnu.org/licenses/gpl-3.0.txt) 0조는 네트워크로 쓰기만 하고 사본을 넘기지 않으면 전달(convey)이 아니라고 적는다. [LGPL 3.0](https://www.gnu.org/licenses/lgpl-3.0.txt) 4조는 결합물을 넘길 때도 고지를 달고 라이브러리를 바꿔 끼울 수 있게 하면 원하는 조건으로 배포하게 한다. 전체 앱 소스를 공개하라고 무조건 요구하지 않는다.
- 앱을 바이너리째(예: Docker 이미지) 남에게 배포하게 되면 고지 의무를 다시 봐야 한다. Vercel 에 올리는 것이 GPL 2조의 대신 실행해 주는 업체 조건에 맞는지는 약관 해석이라 미확인이다.

### Sourcery 에 vite · glob · minimatch 가 없는 까닭

- Sourcery 는 의존성 검사에 Trivy 를 쓴다. [공식 문서](https://docs.sourcery.ai/security/scanners/)는 개발 의존성을 포함한다고 적는다.
- [Trivy 문서](https://trivy.dev/docs/latest/coverage/language/nodejs/)는 npm 에서 개발 의존성을 기본으로 뺀다고 적는다. lock 에서 `"dev": true` 인 vite · glob · minimatch 는 화면에 없고, 런타임인 es-toolkit · `devOptional` 인 mysql2 · `optional` 인 libvips 만 있어 이 기본 동작과 맞는다. 문서끼리 어긋나므로 까닭은 추정이다.
- 그래서 Sourcery 목록만으로는 모자라다. vite(critical)는 GitHub 경고에만 있다.

## 확인하지 못한 것

- Linux CI 와 Vercel 에서의 설치 · 빌드, e2e.
- Prisma 7.x 다음 판이 나오는 날.
- Sourcery 화면의 묶음 보기(Group issues)에 홈 화면 같은 다른 위치가 함께 묶였는지, 무료 요금제에서 올린 뒤 화면이 다시 갱신되는지.
