# master 세션은 허용 목록 밖 도구를 훅으로 막는다

- 상태: 유효
- 날짜: 2026-12-15
- 분야: 구조
- 고른 사람: 사용자(시안 판에서 안 A 스킬 훅 허용 목록을 고르고, 처음부터 거부하는 방식으로 구현을 지시)

## 맥락

master 세션이 직접 일하지 못하게 하는 장치가 `AGENTS.md` 의 문서 규칙뿐이었다. 2026-12-15 하루 기록에서 도구 호출 124건 가운데 65건(52%)이 허용 목록 밖이었다. 다른 도구는 모드나 에이전트별 도구 허용 목록으로 강제한다(조사 출처 106곳). [master 스킬 결정](./2026-12-11-master-skill.md)은 훅이 master 를 구분하지 못한다고 보고 훅을 만들지 않았다. 스킬 frontmatter 의 훅은 `/master` 를 부른 세션에만 걸리므로 그 전제가 풀린다.

## 결정

- `/master` 스킬 frontmatter 의 `hooks.PreToolUse`(`matcher: "*"`, `timeout: 10`)가 `.claude/hooks/master-guard.mjs` 를 부른다. 판정은 `.claude/hooks/rules.mjs` 의 `judgeMasterTool` 이 한다.
- 허용 목록: `Skill` · `ToolSearch` · `SendMessage` · `mcp__ccd_session__*` · `mcp__ccd_session_mgmt__*` · `mcp__ccd_turn__*` · `mcp__claude-in-chrome__*` · 아티팩트 읽기 도구 넷(`get_artifact` · `read_artifact` · `list_files` · `read_file`) · 아래 조건의 `Read`.
- `Read` 는 다음만 허용한다. `..` 이탈과 심볼릭 링크는 실제 경로로 풀어 판정한다.
    - 폴더: 홈의 `noslog-research/` · `Library/Application Support/Claude/side-session-notes/` · `.claude/projects/`, 그리고 `/private/tmp/claude-501/`
    - 이미지 파일(png · jpg · jpeg · gif · webp). 심볼릭 링크는 가리키는 파일의 확장자로 본다.
    - 리포 안은 `.claude/templates/session-brief.md` 한 파일
- 그 밖은 전부 막는다. `Bash` · `Write` · `Edit` · `MultiEdit` · `NotebookEdit` · `Agent` · `Grep` · `Glob` · `WebFetch` · `WebSearch`, 허용 목록에 없는 MCP 도구, 모르는 도구가 해당한다(기본 거부).
- 막을 때는 exit 2 와 한국어 stderr 를 낸다. 안내문은 무엇이 막혔는지와 하위 세션에 맡기라는 말, `AGENTS.md` 「일하는 방식」 의 master 줄을 근거로 쓴다.
- 처음부터 거부로 둔다. 기록만 하는 모드로 먼저 넣지 않는다.
- 모든 판정(허용 · 거부 · off · 오류)을 로그에 한 줄 JSON(`time` · `session_id` · `tool_name` · `decision` · `reason`)으로 덧붙인다. 로그를 쓰지 못해도 판정에는 영향이 없다.
- 훅 스크립트가 죽거나 입력 JSON 이 깨지면 막지 않고(exit 1) 통과시키며 로그에 `error` 를 남긴다. `onFailure: "block"` 은 쓰지 않는다. 훅 오류가 master 의 모든 도구를 막으면 안 되기 때문이다. 시간 초과(10초)로 죽은 훅은 로그를 남기지 못한다.

## 로그 확인법

- 위치: `~/Library/Application Support/Claude/side-session-notes/master-guard.log`
- 새 `/master` 세션을 연 뒤 이 파일에 오늘 날짜 줄이 생기는지 본다. 줄이 없으면 이 앱에서 스킬 훅이 돌지 않는 것이다.
- 긴 세션이 컴팩션을 거친 뒤에도 줄이 이어지는지, `"decision":"deny"` 줄이 몇 개인지 본다.

## 끄는 법

- `~/.claude/noslog-master-guard-off` 파일을 만들면 모든 도구를 허용하고 로그에 `off` 로 남긴다. 파일을 지우면 다시 막는다.
- 훅을 아예 빼려면 `.claude/skills/master/SKILL.md` frontmatter 의 `hooks` 블록을 지운다.

## 한계

- 스킬 훅은 `/master` 를 부른 뒤에만 돌고, `/clear` · `/resume` 으로 세션을 떠나면 지워진다. 새 세션은 `/master` 를 다시 불러야 한다.
- 하위 세션은 별도 세션이라 걸리지 않는다. 하위 세션의 도구 제한은 이 결정 밖이다.
- 컴팩션 뒤에도 훅이 유지되는지는 문서에 없다. 로그로 확인한다.
- 관리 설정이 훅을 플러그인 전용으로 잠그면 돌지 않는다. 자동 모드에서는 스킬 훅의 allow 가 무시되고 deny 는 적용된다고 문서에 있다.
- 이미지 파일은 경로를 제한하지 않는다.

## 시험하지 못한 것

이 앱에서 스킬 훅이 실제로 도는지 확인하지 못했다. 세션 도중 만든 스킬과 바꾼 frontmatter 가 반영되지 않아 시험할 수 없었다. 판정 함수와 스크립트는 테스트로 확인했고, 훅이 도는지는 위 로그로 확인한다. 스킬 frontmatter 에 `timeout` 을 쓰는 예는 문서에 없고, 공통 필드 표에 훅 종류 전체의 필드로 있을 뿐이다.

## 고르지 않은 안

- 기록만 하는 모드로 먼저 넣고 나중에 거부로 바꾸기: 바꾸는 일을 잊을 수 있어서 처음부터 거부한다.
- 설정 파일 훅과 마커 파일로 master 를 구분하기: 시안 판에서 스킬 훅이 뽑혔다.
- `onFailure: "block"`: 훅이 죽으면 master 가 아무 일도 못 한다.

## 바뀌는 곳

- 코드: `.claude/hooks/master-guard.mjs`(신규), `.claude/hooks/rules.mjs`(`judgeMasterTool` 과 읽기 경로 함수), 테스트 `tests/rule-enforcement-hooks.test.ts`
- 스킬: `.claude/skills/master/SKILL.md` frontmatter(본문 그대로)
- 문서: `AGENTS.md` 「일하는 방식」 의 훅 줄, 결정 색인, [master 스킬 결정](./2026-12-11-master-skill.md)의 상태 줄(훅은 master 를 구분하지 못하므로 새로 만들지 않는다는 결정 줄과 「훅으로 강제」 를 고르지 않은 안으로 둔 줄이 이 결정으로 대체됨)
