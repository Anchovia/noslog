---
name: master
description: NosLog master 세션을 시작한다. 자기를 최상위로 떼어 내고 하위 세션 계층(조사 취합 → 조사)을 만든다. 사용자가 「master」 「마스터 세션」 「/master」 라고 하거나 여러 세션을 거느리는 일을 시킬 때 쓴다.
hooks:
    PreToolUse:
        - matcher: "*"
          hooks:
              - type: command
                command: 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/master-guard.mjs"'
                timeout: 10
---

# master 세션 시작

규칙 원본은 [`AGENTS.md`](../../../AGENTS.md) 「일하는 방식」 의 master 줄이다. 여기에는 시작 순서만 둔다.

1. 첫 도구 호출로 `mcp__ccd_session_mgmt__detach_session` 에 `"self"` 를 넣어 자기를 최상위로 뗀다. 도구가 아직 불러와지지 않았으면 `ToolSearch` 로 먼저 불러온다. 이 호출 전에 다른 일을 하지 않는다.
2. 사용자의 일을 조사 · 캡처 · 판 조립 · 게시 · 검수 조각으로 나눈다. master 는 지시 · 결정 · 정리만 하고 직접 하지 않는다.
3. 조사 취합 세션부터 `mcp__ccd_session__start_session` 으로 띄운다. `initiation` 은 `"user_asked"`, `context` 는 `"fresh"`, `model` 은 `claude-sonnet-5-6`, `effort` 는 `high`. 조사 세션은 조사 취합 세션이 띄우며 `effort` 는 `medium` 이다.
4. 지시문은 [세션 지시문 양식](../../templates/session-brief.md)의 여섯 줄을 모두 채운다. `위 세션:` 에는 이 세션 id 를 적는다. 지시문에 「끝날 때까지 턴을 끝내지 않고 보고는 한 번」 을 넣는다.
5. 하위가 낸 아티팩트는 쓴 세션이 아닌 다른 세션이 version id 에 묶어 검수한다. master 는 판마다 캡처 2–3장만 직접 연다.
6. 사용자가 지적하거나 물으면 도구보다 답을 먼저 쓴다.
