# NosLog code style

This document defines the approved code-organization and authoring rules for
NosLog. The conventions were adapted from the shared strengths of the
Jeongbiseo and Fit-again frontends, while preserving Next.js App Router,
NosLog's existing runtime contracts, and the chart viewer/editor boundary.

## Principles

- Keep route entry files small and move reusable domain behavior behind a clear
  feature boundary.
- Prefer one runtime schema as the source for both validation and inferred
  TypeScript types.
- Normalize data at API and Server Action boundaries. Components consume domain
  data instead of repeatedly interpreting transport envelopes.
- Use native `fetch` for HTTP. Axios is not part of the NosLog stack.
- Make migrations feature by feature. Do not perform a repository-wide move
  without verifying every import, route, test, and external consumer.
- Keep the chart editor's canvas and editing controls; its admin, contributor and review modes differ only in the shell (see `AGENTS.md`).

## Directory responsibilities

```text
app/                      # routes, layouts, Route Handlers, Server Action entry points
features/<domain>/
  api/                    # browser request functions and TanStack Query options
  components/             # reusable domain UI
  hooks/                  # domain hooks
  schemas/                # Zod schemas and inferred input/output types
  server/                 # server-only domain orchestration
  types/                  # types not derived from a runtime schema
components/ui/            # shared Radix/shadcn-style UI primitives
components/layout/        # application-wide layout
lib/                      # cross-domain infrastructure
tests/                    # Vitest tests
```

`app/` remains the routing authority. A route-local helper may stay beside its
page when no other route imports it. Code moves to `features/<domain>/` when it
is reused, owns domain behavior, or needs an independently testable boundary.
Do not add a `src/` wrapper solely to resemble a Vite project.

Home-only UI belongs in `features/home/components`; `components/ui` remains
shared UI. Import utilities by purpose: `@/lib/cn`, `@/lib/format-number`,
`@/lib/format-date`, `@/lib/music/stored-grade`, and `@/lib/music/difficulty`. Jacket fallback URLs live in
`@/lib/music/jacket-fallback-urls` as `musicJacketFallbackUrls`. Do not collect unrelated
helpers in a generic `utils.ts` barrel.

## Naming and imports

- React components and component types use PascalCase.
- Functions, hooks, and values use camelCase. Hooks begin with `use`.
- Code and stylesheet filenames and internal directories use kebab-case
  (`app-shell.tsx`, `use-account-result-notice.ts`, `tailwind-theme.css`).
  React exports remain PascalCase. Dotted suffixes such as `.stories.tsx`,
  `.test.ts`, and `.config.ts` are retained.
- Keep Next.js reserved filenames, existing public URL segments and dynamic
  parameter names, and preserved chart viewer/editor filenames. Route groups
  describe their role: `(site)` contains the public site shell.
- Zod values end in `Schema`; form types use `<Feature>FormValues`.
- Use `@/` absolute imports across directories and relative imports only within
  a tightly coupled local folder.
- Use `import type` for symbols erased at runtime.
- Avoid barrel files unless they provide a deliberate public feature API.

Formatting is controlled by Prettier. Do not manually align code against its
output. ESLint owns code-quality rules; Prettier owns formatting rules.
The existing type-import rule is enforced by ESLint for `features/**/*.{ts,tsx}`.
Public route, layout, infrastructure, feature, shared UI, Storybook, and tooling
imports/exports are automatically sorted by `eslint-plugin-simple-import-sort`.
The expanded route/infrastructure scope excludes admin routes, pattern route entries,
and preserved chart-pattern, design, and generated infrastructure. Existing feature
and shared UI checks remain enabled. Parent-relative imports in `features/` and
`components/ui/` are rejected; imports within a local folder remain relative.
`noslog/filenames` rejects non-kebab code filenames and internal folder names;
App Router URL folders and the preserved chart viewer/editor are explicit exceptions.
Application code may use `console.warn` and `console.error` when appropriate;
prefer the structured observability helper for server failures. CLI imports,
maintenance scripts, and server synchronization progress jobs may use console
output because it is their operator-facing interface.

## Dependency boundaries

ESLint's `noslog/boundaries` rule checks imports, re-exports, and literal dynamic
imports, resolving both `@/` aliases and relative paths. It applies to `app`,
`features`, `components` (except the preserved chart viewer/editor folders) and `lib`.

- `app` composes features, UI, and infrastructure. Private route folders remain
  within their owning route. Features cannot import route pages or data helpers.
- Features may call other domains' explicit services or consume their stable
  schemas/types. NosLog domains are not FSD action slices; a blanket ban on
  cross-domain imports does not apply. Do not reach into another domain's local
  implementation just to avoid defining a clear reusable contract.
- Features may import real module-level `"use server"` Server Actions from `app`.
  This Next.js entry-point exception does not allow importing route UI or queries.
- `lib` must not import runtime behavior from `app`, `features`, or `components`.
- `components/ui` must not import `app` or feature behavior. The rule has no
  file-specific exceptions.
- `lib/music` owns the `Difficulty` and `StatTone` types (`lib/music/difficulty`,
  `lib/music/score-tone`); UI components import them from there.
- Client Components cannot directly import feature server services or modules
  marked `server-only`; type-only imports and Server Actions remain valid.
  Next.js build-time server/client checks also protect indirect imports.
- Keep deliberate public APIs small. Separate server entry points when needed;
  do not add a barrel solely to hide a dependency or collect every UI export.

The profile public cache is owned by `features/profile/server/public-profile-data`;
routes import it from there.

## Cache changes

Before changing a cache, identify its owner and verify these contracts:

- **Scope:** distinguish public data from account/session/permission-dependent data.
  Never place private responses in a cache shared across users. Include every input
  that changes a result (locale, filters, visibility, account where appropriate) in
  the owning cache/query key; authorization remains a server responsibility.
- **Freshness:** state when data may be stale, how it becomes fresh, and whether
  loading/error/optimistic states are intentional. Preserve existing freshness
  requirements rather than copying another project's timeout.
- **Invalidation:** list the existing server tags/paths and TanStack Query keys
  affected by a write. Use the owning service's current invalidation mechanism;
  refreshing the router does not by itself invalidate every server/client cache.
- **Derived views:** after create/update/delete, check the edited detail, lists,
  counts, home/profile summaries, and any other actual dependent views. Verify
  navigation away/back, active filters and relevant public/private visibility.
- **Failure and races:** failed writes must not publish successful cached values;
  optimistic changes must roll back or reconcile. Account changes and late
  responses must not display a previous user's private result.

Record the affected keys/tags/paths and the save-to-dependent-view scenario in
regression tests or the PR validation. Do not conceal a missing invalidation with
blanket `router.refresh()` calls or disabling all caching. This rule documents
verification and does not change existing cache values or product semantics.

## Shared UI and Storybook

Use the [shared UI guide](./ui/README.md) for component selection, Props examples,
token aliases, and story authoring. New or changed shared UI must include stories
for its supported states and meaningful interaction tests where applicable.
Existing untouched components may receive stories incrementally.
Use `ButtonLink` for navigation that already uses the foundation button appearance;
use `plain` for native anchors (OAuth, external URLs and bookmarklets).
Public screens link with `IntentLink` (or `ButtonLink`, which uses it), not a bare
`next/link` `Link`. Pages are dynamic, so every prefetch renders the page on the
server: a bare `Link` prefetches whatever scrolls into view (2026-10-17 measurement:
chart detail opened 307 times, invoked 30,695 times). `IntentLink` prefetches only
after the mouse rests on it for 100ms or on visible keyboard focus; touch never
prefetches and a scroll cancels a pending hover. Keep `prefetch={false}` where a
link must never prefetch.

`npm run test:storybook` runs Chromium component and accessibility tests separately
from the Node unit suite. `npm run build-storybook` verifies the standalone UI
documentation. Both run in CI, without DB-backed application flows.
Preserve approved typography classes and existing UI dimensions when using
`nl`-namespaced Tailwind aliases. `tests/design-tsx-tokens.test.ts` checks static token references, inline appearance
values (including local style objects/spreads), and arbitrary color/spacing/radius/
font utilities in public TSX. It validates dynamic token family prefixes, not runtime
suffixes. Geometry, calculated sizes and data colors remain runtime contracts;
unknown dynamic suffixes need domain validation. Preserved admin/editor/viewer,
story canvases and the fixed Satori profile-card export have separate contracts.
Metadata is not a JSX style and does not inherit browser CSS variables.

Commit and PR rules live in
[CONVENTION.md](./CONVENTION.md).

## API contracts

New internal Route Handlers use the discriminated `ApiResponse<T>` envelope:

```ts
type ApiResponse<T> =
    | {
          isSuccess: true;
          code: string;
          message: string;
          result: T;
      }
    | {
          isSuccess: false;
          code: string;
          message: string;
          result: null;
          fieldErrors?: Record<string, string[]>;
      };
```

- Create envelopes with `createApiSuccess` and `createApiFailure`. Route Handlers
  build the response with `apiSuccessResponse` / `apiFailureResponse` and wrap the
  handler in `withRouteErrorLog` (`lib/api/route-response`); cron routes use
  `runCronRoute` (`lib/api/cron-route`).
- Browser request functions call `readApiResponse`; components receive `T` or a
  typed `ApiError`.
- Server Components call server services directly instead of fetching their own
  Route Handlers.
- TanStack Query owns client request caching. Query keys and request functions
  live under `features/<domain>/api/`.
- HTTP status remains meaningful. The envelope does not replace status codes.
- Do not silently change an existing external contract. The bookmarklet sync,
  health checks, OAuth, webhooks, and other external consumers require a
  compatibility audit or a versioned endpoint before migration.

## Server Actions

Server Actions use `ActionResult` rather than the HTTP `ApiResponse` envelope.
They return a discriminated `success` result, a localized user-facing message,
and optional field errors. Actions that redirect may return only failure states
before `redirect()`.

Keep database access and authorization on the server. Never trust values merely
because React Hook Form already validated them in the browser.

Resolve the request locale with `resolveLocale` (`lib/i18n/routing`) and build the
translator with `translatorFor` (`lib/i18n/messages`). A client button that calls an
action and toasts its result uses `useActionToast` (`lib/hooks/use-action-toast`).

## Zod

- Put reusable schemas under `features/<domain>/schemas/`.
- Infer types from the schema instead of duplicating interfaces.
- Use `z.input<typeof schema>` for raw form values and
  `z.output<typeof schema>` for parsed values when transforms or coercion make
  them different.
- Use `superRefine` for rules involving more than one field.
- Keep request conversion in a named mapper when the form shape differs from the
  server input.
- Test required fields, boundaries, transforms, and cross-field rules.
- NosLog supports Korean, Japanese, and English. Do not add a Korean-only schema
  message to shared user UI. Use a schema factory receiving the current
  translator, or map stable validation codes to localized copy.
- Validate the same schema again at every server boundary.

## React Hook Form

- Always provide `defaultValues`.
- Use `register` for native uncontrolled inputs.
- Use `Controller` only for controlled components such as Radix Select or custom
  composite inputs.
- Use `useWatch` for reactive field subscriptions instead of broad `watch()`
  calls.
- Keep submission orchestration in a named handler and display server failures
  through root or field errors.
- Use `applyFormFieldErrors` for typed Server Action field errors.
- Set `noValidate` on forms when browser-native messages would conflict with the
  localized Zod/RHF error experience.

## State and data fetching

- Prefer Server Components for initial server data.
- Use TanStack Query for asynchronously changing server state in Client
  Components, including caching, retries, and request state.
- Use Zustand only for genuine cross-route or cross-component client state.
- Keep local presentation state in React state.
- Do not duplicate the same server response in Zustand and TanStack Query.

## Verification and migration

Every migrated feature must pass the relevant tests plus:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Before committing, Husky and lint-staged format staged files and apply safe
ESLint fixes. The pre-push hook runs tests, typechecking, and linting. A warning
must still be reviewed; it is not evidence that the code is acceptable.

During gradual migration, a legacy directory may coexist with a new feature
directory. Remove the legacy file only after all imports, tests, and runtime
consumers have moved. Do not use code-style cleanup as authorization to change
product behavior, visual design, external API contracts, or database data.

Passing static checks does not mean every feature has completed browser
verification. Report the actual checks and any unverified runtime conditions.

### Database changes

- CI checks the schema with `prisma validate`, `prisma format --check`, and
  `prisma migrate diff --exit-code` against a freshly migrated database. Prisma
  does not see hand-written CHECK constraints or partial indexes, so keep their
  names and meaning in a schema comment and cover them with a database test.
- `npm run lint:schema` (prisma-lint) requires an index on every foreign key;
  mark a model whose composite `@@id` already starts with that key with
  `/// prisma-lint-ignore-model require-field-index` and say why.
  `npm run lint:migrations` runs Squawk on migrations created from the
  baseline in `scripts/lint-migrations.mjs`. For an intended risk (rewriting a
  small table, dropping a column the previous deployment stopped using), put the
  reason on its own comment line and `-- squawk-ignore <rule>` right before the
  statement. A migration that creates tables ignores `prefer-bigint-over-int`,
  `prefer-identity`, and `prefer-timestamp-tz` for the whole file
  (`-- squawk-ignore-file …`) with the reason above it: new columns use the same
  Prisma types (`Int`, `autoincrement()`, `DateTime`) as every other table.
  CI runs both in the lint job, schema first, so fix a schema failure and run
  `npm run lint:migrations` again before pushing.
- Count queries per screen with `npm run measure:queries`. Start a dev server
  with `NOSLOG_QUERY_LOG=<file>` (ignored in production builds) and pass the same
  file with `--log`. Send logged-in cookies only through
  `NOSLOG_MEASURE_COOKIE`.
- Import scripts in `prisma/` and `scripts/backfill-pattern-metrics.ts` load their
  environment through `prisma/script-env.mjs`. A non-local `DATABASE_URL` runs only when
  `DATABASE_EXPECTED_HOST` names the same host.
- Database names are snake_case (2026-10-16 P7): tables are plural
  (`users`, `music_charts`; uncountable words stay: `play_data`,
  `player_stats`, `music`), columns and enum types singular (`user_id`,
  `chart_difficulty`). Prisma models stay PascalCase and fields camelCase, with
  `@@map` / `@map` to the database name. Raw SQL writes these names without
  quotes. Name a hand-written index or CHECK `<table>_<purpose>`.
- Prisma model fields are camelCase and keep the database column name with
  `@map` (2026-10-16 D1-B). API and page payloads keep their existing
  snake_case keys: map each key explicitly instead of spreading a database row
  into a response. Payloads from the official site (bookmarklet sync) stay
  snake_case as received.
- The type checker does not see objects built outside a Prisma call (a
  variable, a `.map()` callback, a spread) or the `.mjs` scripts in `prisma/`.
  After renaming a field, run those scripts with `checkJs` and cover such
  queries with a database test.
- Only `features/<domain>/server` modules and `lib/` infrastructure import
  `@/lib/db` (enforced by `noslog/boundaries`). Routes, pages, and components
  call those modules. Share a row read within one request with React `cache()`
  or by passing the record you already loaded, instead of querying it again.
- Clear marks use `lib/music/clear-mark.ts` (`isPianist`, `hasFullComboLamp`).
  SQL that counts them writes the same rule.
- A per-person daily limit locks and counts with `isWithinDailyLimit`
  (`lib/daily-limit.ts`) inside the same transaction as the write.
- Review writes (approve, reject, request changes) claim the row with
  `updateMany({ where: { id, status: pending } })` and stop when the count is
  0, inside the same transaction as their side effects.
- Before dropping a column, search raw SQL (`$queryRaw`, `$executeRaw`,
  `Prisma.sql`) for it: the type checker does not see raw SQL. Cover each raw
  query with a database test that runs it against the migrated schema.
- Write migrations so the previous deployment can run against the new schema
  (expand, switch, then contract). Prisma 7 runs each statement of a migration
  on its own (prisma/prisma#30640), so start every new migration with
  `BEGIN;` and end it with `COMMIT;`; a failure then leaves nothing applied.
  Set `SET LOCAL lock_timeout` and `SET LOCAL statement_timeout` right after
  `BEGIN;`.
  Put `CREATE INDEX CONCURRENTLY` alone in its own file without them
  (`npm run lint:migrations` checks both).
- The schema lives in `prisma/schema/*.prisma`, one file per area (users,
  records, music, contributions, tiers, community, content, feedback, arcades,
  bingos, exams, analytics). `prisma.config.ts` gives the CLI the schema folder,
  the migrations folder, and `DATABASE_MIGRATION_URL` (falling back to
  `DATABASE_URL`). In production the app uses the PgBouncer port and migrations
  use the direct port, because `migrate deploy` takes a session lock. The app
  connects through the `pg` driver adapter in `lib/db.ts`, and scripts use `createScriptPrismaClient()`.
  Every adapter passes `PRISMA_PG_SESSION_OPTIONS` (`lib/prisma-pg.ts`), which
  fixes the session time zone to UTC: adapter-pg 7.10 reads a `timestamptz`
  offset as `+00:00`, so a non-UTC session shifts times.
- Store closed value lists (status, mode, kind, role, locale) as Prisma enums,
  not strings with CHECK constraints. Keep each value identical to the string
  the code already uses, and list values alphabetically: Postgres sorts an enum
  by declaration order, so this keeps `orderBy` results the same as for text.
  Add a new value with `ALTER TYPE … ADD VALUE` in its own migration, and start
  writing it only in a later deployment. Raw SQL that compares an enum column
  with a bound parameter needs a cast (`${value}::enum_name`). Open values
  from the game (rank) and free text stay strings.

## Feature view and connection boundaries

Complex forms may keep rendering/local validation in a feature View and connect
Server Actions, uploads, queries and navigation in a small adapter. A View gets
typed callbacks/data; it does not replace server validation or authorization.
Use the real View in feature stories with local mocks. Keep existing public entry
points and product states; do not split every component preemptively.

Guard form submission before asynchronous validation, rather than relying only on
the submit button's busy state. Ignore obsolete asynchronous results using input
revision or view lifetime. An ignored response does not cancel a completed server
write. Preserve fields/files on failure and document callback/ref/state contracts
in the [UI contracts](./ui/contracts.md).

## 주석

코드 주석 · JSDoc · CSS 주석 · 설정 파일 주석(`.env.example` · YAML · Dockerfile · 셸 스크립트 · SQL)의 정본이다. 주석은 코드가 말해 주지 않는 「왜」 만 쓴다(브라우저 버그 우회 · 서버 제한 · 순서가 중요한 이유 · 일부러 안 하는 것). 근거는 [조사](./research/2026-12-12-ai-comment-slop.md), 이유는 [결정](./decisions/2026-12-12-comment-language-and-slop.md)에 있다.

### 쓰는 것

1. 「무엇」 은 쓰지 않는다. 이름 · 타입 · 코드가 이미 말하는 것을 되풀이하면 지운다. 코드가 불분명하면 주석을 달기 전에 이름과 구조를 고친다.
2. 코드를 바꾸면 위 주석이 아직 맞는지 같은 변경에서 확인한다. 틀리면 고치거나 지운다.
3. 길이는 한두 문장이 기본이다. 더 길어지면 코드를 나누거나 결정 기록으로 옮기는 쪽을 먼저 따져 본다.
4. `TODO` 는 `TODO:` 뒤에 무엇을 하는지와 어떤 일이 생기면 하는지를 함께 쓴다(`// TODO: 서버가 ids를 받으면 목록 호출을 하나로 합칩니다.`). 막연한 `TODO` 와 `FIXME` 는 지운다.
5. JSDoc(`/** */`)은 이름과 타입이 말해 주지 않는 것만 쓴다. 단위 · 허용 범위 · 던지는 오류 · 호출 순서 같은 계약이다. 첫 줄은 요약 한 문장이다. 모든 공개 함수에 쓰지 않으며, `@param x - x 값` 처럼 이름을 되풀이하는 줄은 쓰지 않는다.
6. CSS 주석도 같다. 섹션 배너 대신 파일 · 선택자 이름으로 나누고, 이 값이 왜 이 값인지(접근성 · 겹침 · 브라우저 차이)만 쓴다. 토큰 값의 뜻은 가이드가 말하므로 쓰지 않는다.
7. `eslint-disable` · `@ts-expect-error` · `@ts-ignore` 는 같은 줄이나 바로 윗줄에 이유 한 줄이 필수다. 이유 없는 억제는 지운다. 범위는 한 줄로 좁힌다.

### 쓰지 않는 것

8. 작업 이력을 쓰지 않는다. 날짜 · 결정 코드(`Y1` `D3` `S12` `N1 · L2` 같은 것) · 사용자 이름 · 「사용자 지시」 · 「사용자 결정」 · 「~단계」 · 시안 이름 · 이슈 번호 · 「추가함」 「수정함」 처럼 바꿨다는 표시는 결정 기록과 git 이 맡는다. 이유가 필요하면 이유를 문장으로 쓴다.
9. 구분선 · 섹션 배너 · 「Step 1:」 · 과장어, 「참고:」 「중요:」 「NOTE:」 머리말을 쓰지 않는다.
10. 주석 처리한 코드를 남기지 않는다.
11. 주석은 설명하는 대상 바로 위 줄에 쓴다. 코드 줄 끝 주석과 닫는 괄호 주석(`} // if`)을 쓰지 않는다. 억제 지시어(규칙 7)는 같은 줄에 둘 수 있다.

### 말

12. 주석은 한국어 문장으로 쓴다. 영어는 식별자 · 코드 조각 · 기술 용어 · 고유명사를 원어 그대로 쓸 때만 쓰고, 문장 전체가 영어인 주석은 쓰지 않는다. 설정 파일 주석도 같다.
13. 문장은 합니다체(「~합니다」 「~입니다」 「~됩니다」 「~있습니다」)로 쓰고 문장은 마침표로 끝낸다. 한다체(「~한다」 「~이다」)와 해요체도 쓰지 않는다. 주석 하나는 연속한 한 줄 주석 묶음, 또는 블록 주석 하나다. 여러 문장이면 문장마다 마침표로 끝낸다. 마침표를 요구하는 곳은 한 줄 주석 묶음의 마지막 줄과 블록 주석의 마지막 내용 줄이고, 묶음 가운데 줄은 문장이 이어지면 마침표가 없어도 된다. 설정 파일 묶음 머리 한 줄 같은 명사구 이름표는 문장이 아니므로 마침표를 붙이지 않는다. 말줄임(`...`)과 물음표 · 느낌표 · 쌍점으로 끝나는 주석과 도구 지시어 줄은 해당하지 않는다. 「~함 · ~음 · ~됨 · ~임」 으로도 끝내지 않고, 「및」 · 연결어미 뒤 쉼표 · 번역투를 쓰지 않는다([AI 티 확인](./ai-check.md) 15 · 16 · 17). 명사로 끝나는 짧은 라벨은 규칙 1이 판단한다.
14. 줄표(`—` `–`)와 화살표(`→` `⇒` `->`)를 쓰지 않는다. 마침표 · 쉼표 · 쌍점으로 끊거나 두 문장으로 나눈다. 값 범위는 「0–100」 대신 「0 부터 100」 으로 쓴다.
15. 가운뎃점 「·」 을 나열 구분자로 쓰지 않는다. 항목은 쉼표나 「와」 「과」 로 잇거나 문장 두 개로 나눈다. [AI 티 확인](./ai-check.md)의 가운뎃점 예외(메타 글줄 · 짝 어구)는 화면 문구에만 해당하고 주석에는 해당하지 않는다.
16. 곧은 큰따옴표 `"…"` 와 작은따옴표 `'…'` 로 말을 감싸지 않는다. 화면 문구를 인용할 때도 따옴표 없이 문장 속에 풀어 쓴다. 코드 조각은 백틱(`` ` ``)으로 감싼다.
17. 키보드로 바로 칠 수 없는 기호를 쓰지 않는다. 주석 글자는 한글 음절(가 부터 힣), 영문, 숫자, 공백, 키보드 ASCII 기호(U+0020 부터 U+007E)만 허용한다. 범위 밖은 `/[^\x20-\x7E가-힣]/u` 에 걸린다. 낫표 · 겹낫표 · 괄호 변형(`【】`) · 별과 표시 기호(`★` `※` `✓`) · 이모지 · 곧지 않은 따옴표 · 말줄임표(`…`) · 수학 기호(`≥` `×`) · 화폐 기호(`₩`) · 전각 문자 · 한글 자모만 쓴 약어 · 한자 · 가나가 모두 해당한다. 수학은 `>=` 처럼 ASCII 로, 화폐는 「원」 으로 쓴다. 범위 밖 글자를 설명해야 하면 이름이나 코드 포인트(`U+00B7`)로 쓴다. 외국어 곡명 원문은 면제한다(검사기는 `lib/chart-pattern` · `lib/music/unlock-condition.ts` · 테스트에서 일본어 가나와 한자가 든 줄만 본다).

18. 조사는 앞말에 붙인다. 한글 낱말 뒤도, 영어 낱말과 식별자 뒤도 같다(`DATABASE_URL을` · `fetch로`). 영어 뒤 조사는 읽는 소리의 받침으로 고른다(`DATABASE_URL을`은 「유알엘」 이라 「을」, `fetch로`는 「페치」 라 「로」, `value는`은 「밸류」 라 「는」). 백틱으로 감싼 코드 조각 뒤도 붙이고, 괄호는 닫는 쪽을 앞말에 붙인다.
19. 설명은 서술어로 끝낸다. 명사 조각으로 끝내지 않는다. 설정 파일에서 묶음 머리의 한 줄 이름표(`# 데이터베이스`)만 명사구를 허용하고 마침표는 쓰지 않는다. 변수 바로 위 설명은 서술어로 끝내며, 무엇인지, 비우면 어떻게 되는지, 기본값이나 우선순위 순서로 쓴다. 한 문장에는 서술어를 하나만 두고 서술어가 요구하는 목적어와 조사를 빼지 않는다. 결론을 먼저 쓰고 이유와 예외를 뒤에 둔다.
20. 합니다체 평서만 쓴다(「~을 넣습니다」 「~입니다」). 지시문(「넣으세요」 「하세요」 「하십시오」)은 쓰지 않는다. 설정 값 안내도 같다.
21. 쌍점으로 제목을 붙이는 「제목: 설명」 꼴을 쓰지 않는다. 문장으로 풀어 쓴다. 예외는 `TODO:` 표지 하나이고, 「선택:」 「예:」 「필수:」 도 문장 안에서 푼다. 뒤따르는 목록을 이끄는 줄 끝 쌍점은 해당하지 않는다.
22. 번역투를 쓰지 않는다. 「에 있어서」 「에 대하여」 「에 관하여」 「에 의해」 「를 통해」 「로 인해」 「를 필요로」 「되어진다」 「보여진다」 「하는 것이다」 「왜냐하면」 「만약」은 조사와 능동문으로 풀어 쓴다.
23. 사람이나 코드가 하는 일은 능동으로 쓴다. 사물이 주체라 능동이 어색할 때만 피동을 쓴다. 한 개념에는 한 낱말을 쓰고, 쉼표는 한 문장에 한 개 안쪽으로 찍으며 「는」 뒤와 문장 첫머리 접속어 뒤에는 찍지 않는다.

규칙 19와 23의 서술어 유무, 호응, 명사 나열, 번역투는 기계로 재지 못한다. 문장 검수는 [AI 티 확인](./ai-check.md) 24번의 항목으로 한다.

좋은 예

```ts
// 마운트 때의 값만 봅니다. 부모 값이 나중에 바뀌어도 이미 전체화면인 뷰어를 다시 토글하지 않습니다.
```

```ts
// 서버는 비밀번호를 UTF-8 72바이트 이하로 제한합니다. 한글은 글자당 3바이트입니다.
```

```ts
// 인증 쿠키는 서버 컴포넌트에서도 읽으므로 브라우저 확인(`typeof window`)을 먼저 합니다.
```

```ts
// sendBeacon이 막힌 브라우저는 아래 fetch로 보냅니다.
```

```sh
# 디스코드 공지 채널의 웹훅 주소입니다. 비우면 디스코드에는 올리지 않습니다.
```

나쁜 예와 고친 꼴

```ts
// 마운트 때의 값만 봅니다 — 뒤에 부모 값이 바뀌어도 다시 토글하지 않습니다.   (줄표)
// 마운트 때의 값만 봅니다. 부모 값이 나중에 바뀌어도 다시 토글하지 않습니다.

// 새 플레이는 한 문장으로 넣고 이미 있는 플레이는 값이 다를 때만 고칩니다(2026-10-15 S9).   (날짜 · 결정 코드)
// 새 플레이는 한 문장으로 넣고 이미 있는 플레이는 값이 다를 때만 고칩니다.

// 가입 때 처음 상태 — 여섯 항목을 모두 켠 채 시작합니다(사용자 결정).   (줄표 · 사용자 결정)
// 가입 때 여섯 항목을 모두 켠 채 시작합니다.

// Skip the cache when the viewer is an admin.   (문장 전체가 영어)
// 관리자는 캐시를 건너뜁니다.

# Database connection string for the dev project.   (설정 파일 주석도 한국어)
# 개발 프로젝트의 데이터베이스 연결 문자열입니다.

// 공개 화면과 같은 판정으로 "실제로 보이는가" 를 계산함.   (따옴표 · 끝맺음)
// 공개 화면과 같은 판정으로 실제로 보이는지 계산합니다.

// 화면에는 「저장됨」 · 「실패」 가 나옵니다 ✓   (낫표 · 가운뎃점 · 표시 기호)
// 화면에는 저장됨과 실패 문구가 나옵니다.

// 값이 없으면 기본값 3을 씁니다   (끝 마침표 없음)
// 값이 없으면 기본값 3을 씁니다.

// 값이 없으면 기본값 3을 쓴다.   (한다체)
// 값이 없으면 기본값 3을 씁니다.

// TODO: 나중에 고치기.   (막연한 TODO)
// TODO: 서버가 ids를 받으면 목록 호출을 하나로 합칩니다.

// sendBeacon 이 막힌 브라우저는 아래 fetch 로.   (영어 뒤 조사 띄어쓰기 · 서술어 없음)
// sendBeacon이 막힌 브라우저는 아래 fetch로 보냅니다.

// 사진이 없으면 같은 자리에 자리표시자: 모든 오락실이 같은 틀.   (쌍점 제목)
// 사진이 없으면 같은 자리에 자리표시자를 둡니다. 어느 오락실이든 틀은 같습니다.

// 값을 넣으세요.   (지시문)
// 값을 넣습니다.

// 이 값은 인증에 있어서 필요합니다.   (번역투)
// 이 값은 인증에 필요합니다.

const retryCount = 3; // 재시도 횟수   (줄 끝 주석, 이름이 말하는 것)
const retryCount = 3;
```

「무엇」 만 말하는 주석(`// 목록을 정렬합니다` 를 `sort` 호출 위에 쓰는 것)은 고칠 꼴이 없다. 지운다.
