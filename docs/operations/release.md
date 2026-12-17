# 릴리스

버전을 올리거나 릴리스 명령을 주기 전에 읽는다.

- 순서: 버전 올리기(`package.json` · `package-lock.json` · README) → `dev` 에서 `main` 으로 PR → PR 이 합쳐진 뒤에 그 커밋에 GitHub 릴리스 `vX.Y.Z`(target `main`).
- 이 저장소는 변경 불가 릴리스(immutable)라 한 번 게시한 태그 이름은 지워도 다시 못 쓴다(합치기 전에 만들어 v2.11.0 을 잃은 적이 있다).
  릴리스 명령을 주기 전에 PR 이 `main` 에 합쳐졌는지, `main` 의 `package.json` 버전이 태그와 같은지 먼저 확인한다. `v*` 태그는 규칙으로 삭제 · 변경도 막혀 있다.
- 버전을 올렸으면 한 번에 다 준다. 커밋 제목(`release: NosLog vX.Y.Z`) · PR 제목 · 본문 · 공지(한국어 · 일본어 · 영어) · GitHub 릴리스 제목 · 본문.
  양식은 매번 직전 것을 읽어 그대로 맞춘다. PR = 직전 릴리스 PR(`gh pr view`), 릴리스 = 직전 릴리스(`gh release view`). 공지는 [업데이트 공지 양식](./release-announcement-template.md). 공지를 쓰기 전에 그 문서의 규칙을 끝까지 읽는다(커밋 목록에서 항목을 뽑지 않고, 사용자가 알아챌 변화만 남긴다).
  외부 기여자가 있는 릴리스는 본문에 작성자를 멘션한다.
- PR · 공지 · 릴리스 본문은 복사할 수 있게 채팅에 코드 블록으로 준다. 제목은 본문과 다른 코드 블록에 따로 준다.
- 업데이트 공지 제목은 `NosLog vX.Y.Z 업데이트` · `NosLog vX.Y.Z アップデート` · `NosLog vX.Y.Z Update` 만 쓴다. 내용 요약을 붙이지 않는다.
