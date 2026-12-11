# 주석 규칙을 리포 전체 테스트로 켠다

- 상태: 유효
- 날짜: 2026-12-12
- 분야: 구조
- 고른 사람: 사용자(사용자 지시)

## 맥락

[주석 규칙 강제](./2026-12-12-comment-enforcement.md)는 검사기와 편집 직후 훅만 만들고, 기존 위반 때문에 리포 전체를 훑는 테스트를 미뤘다. 사용자가 남은 정리를 끝내고 전체 검사를 켜라고 정했다.

## 이전 상태

리포 전체를 검사하는 테스트가 없었다. 검사기는 편집한 파일의 더해진 줄만 봤고, 마이그레이션 SQL과 곡 제목 라벨 파일은 사용자가 확정하기 전의 잠정 예외였다.

## 새 규칙

`tests/comment-repo.test.ts` 가 git이 아는 리포 파일 전체에 검사기를 돌려 위반 0을 확인한다. 실패 메시지에 파일:줄, 규칙 번호, 고친 꼴이 나온다. 위반은 규칙대로 고치고, 테스트를 통과시키려고 예외를 더하지 않는다. 예외는 `tooling/comments/check-comments.mjs` 에서 이유와 함께 정한다.

## 예외

1. `prisma/migrations` 아래 적용된 SQL 전체. 바꾸면 체크섬이 어긋난다.
2. `features/achievements/achievement-song-sets.ts` 전체. 곡 제목 원문이 라벨 주석으로 붙은 데이터다.
3. 외국어 곡명 원문이 든 줄의 규칙 17. `lib/chart-pattern` · `lib/music/unlock-condition.ts` · `tests/` 에서 일본어 가나나 한자가 든 줄만 그 글자를 면제하고, 같은 줄의 다른 키보드 밖 문자와 다른 규칙은 그대로 잡는다. 곡명을 번역하면 다른 곡이 되기 때문이다. 이 줄에는 곡명뿐 아니라 출처 문서 이름(ノスしるべ · BEMANIWiki 문서 제목)과 일본어 인용도 있다. 같은 이유로 함께 면제한다.
4. 파일 머리의 이유 있는 `eslint-disable` 의 규칙 7b. 파일 전체에 걸어야 하는 곳이라 한 줄로 좁힐 수 없고, 이유 부분은 합니다체다. 대상은 `music-jacket.tsx` · `music-jacket-form.tsx` · `profile-card-image.tsx` · `tier-export-dialog.tsx` 네 곳이다. 코드 앞에 주석만 있는 머리에서 `--` 이유가 있을 때만 면제한다.
5. Prisma 생성 머리말(`lib/generated` 와 머리말이 있는 파일), `squawk-ignore` · `prisma-lint-ignore-model` 같은 도구 지시어, `next-env.d.ts`. 도구가 만들거나 읽는 형식이라 바꿀 수 없다.

## 이유

사용자가 musecat 파일과 `.claude` 훅 주석 정리를 끝내고 전체 검사를 켜라고 정했다. 편집 직후 훅은 새 줄만 막으므로 기존 파일의 위반은 전체 테스트가 맡는다.
