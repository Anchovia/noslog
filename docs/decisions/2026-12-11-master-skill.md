# master 세션은 /master 스킬로 시작

- 상태: 일부 대체됨(결정의 「훅은 master 를 구분하지 못하므로 새로 만들지 않는다」 · 고르지 않은 안의 「훅으로 강제」) → [master 세션은 허용 목록 밖 도구를 훅으로 막는다](./2026-12-15-master-tool-allowlist.md)
- 날짜: 2026-12-11
- 분야: 구조
- 고른 사람: 사용자(「계속 마스터 세션 처음 시작할때 계층구조 안만들고 그러는데」 「예, 만들어」)

## 맥락

「새 master 는 시작하자마자 자기를 최상위로 떼어 낸다」 와 하위 세션 계층은 `AGENTS.md` 의 긴 문장 한 줄에만 있었다. 어떤 세션이 master 인지 알려 주는 신호가 없고, 훅은 `start_session` 형식과 `SendMessage` 받는 곳만 본다. 그래서 일반 세션처럼 직접 일하는 일이 되풀이됐다. [매 메시지 규칙 훅을 뺀 결정](./2026-12-01-drop-turn-context-hook.md)의 대가(긴 세션에서 규칙이 밀림)도 겹쳤다.

## 결정

- master 세션은 사용자가 `/master` 로 시작한다. `.claude/skills/master/SKILL.md` 가 첫 호출로 자기를 최상위로 떼어 내고 조사 취합 → 조사 계층을 만드는 순서를 싣는다.
- 규칙 원본은 `AGENTS.md` 의 master 줄 하나로 두고 스킬은 시작 순서만 가진다.
- 훅은 master 를 구분하지 못하므로 새로 만들지 않는다.

## 고르지 않은 안

- 훅으로 강제 — 세션이 master 인지 알 방법이 없다.
- `AGENTS.md` 의 「시작할 때」 에 master 단계 추가 — 모든 세션이 읽어 일반 세션까지 master 가 된다.

## 바뀌는 곳

- 문서: `AGENTS.md` 「일하는 방식」 의 master 줄, 결정 색인
- 스킬: `.claude/skills/master/SKILL.md`
- 코드: 없음
