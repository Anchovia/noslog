# 보안 점검 수정 — state 길이 · 알림 순서 · 쓰기 한도 · 캐시 키 · 본문 그리기 · 세션 수명

- 상태: 유효
- 날짜: 2026-12-15
- 분야: 기능
- 고른 사람: 사용자(점검 보고서의 항목을 모두 고치라는 지시. 19 · 20번은 추천대로)

## 맥락

2026-12-15 보안 점검에서 치명 · 높음은 없었고 중간 2건, 낮음 18건, 의존성 3건이 나왔다. 낮음 가운데 세 건은 이벤트 글쓰기가 닫혀 있어 지금은 닿지 않는 자리다. 값을 새로 골라야 하는 두 건(세션 절대 수명, 공유 카드 글꼴)은 추천을 받아 정했다.

## 결정

1. 파트너 인가 요청의 `state` 는 512자까지 받는다. 넘으면 `invalid_request` 로 돌려보내고 응답에 `state` 를 붙이지 않는다. 동의가 끝날 때까지 세션 쿠키에 실리는 값이라 길면 쿠키가 4,096바이트를 넘어 저장이 실패했다.
2. 파트너 outbox 는 기록 무효화 알림을 연결 해제 알림보다 먼저 집는다. 해제 알림은 받을 주소가 아직 없어 한 시간마다 다시 대기하는데, 이 줄이 쌓이면 한 번에 집는 20줄을 채워 무효화 알림을 밀어냈다. 해제 알림 줄은 지우지 않는다. 뮤즈캣 연결 끊기는 설정 저장 한도에 함께 센다.
3. 검정 합격자 목록은 검정 번호가 양의 정수일 때만 읽고 공개된 검정의 기록만 준다.
4. Discord 2단계 값은 인증을 받아들인 때에만 세션에 넣는다. 거절한 인증에서 받은 값은 남기지 않는다.
5. 의견 · 답글 신고는 평가 · 목표 투표 · 좋아요와 같은 사람당 5분 300회에 함께 센다.
6. 채보 검토 요청과 동기화 실패의 운영자 알림은 사람당 한 시간 10건까지 보낸다. 넘으면 건은 그대로 저장하고 알림만 건너뛴다.
7. 기체 가동 확인은 새 확인일 때만 오락실 공용 캐시를 비우고, 설정 저장 한도에 함께 센다.
8. 공용 캐시 키에 요청 값을 그대로 넣지 않는다. 순위표 쪽 번호는 캐시 앞에서 있는 쪽으로 맞춘다. 곡 index 와 오락실 주소는 캐시한 목록에 있는 것만 읽는다. 손님 탐색은 검색어가 있으면 캐시하지 않는다.
9. 파트너 동의 화면의 동의는 설정 저장 한도에 함께 센다. 넘으면 code 없이 `temporarily_unavailable` 로 돌려보낸다.
10. 처리 중이거나 30초 안에 다시 온 동기화는 전체 채보를 읽기 전에 돌려보낸다.
11. 곡 후보의 관측 횟수는 한 사람이 후보 하나에 한 번만 올린다. 내가 만든 후보와, 후보가 생긴 뒤에 내가 이미 전체 동기화를 보낸 후보는 다시 세지 않는다. 마지막으로 본 때는 볼 때마다 바꾼다.
12. 언어를 붙이지 않는 주소(API · 관리자 · OAuth · Discord 인증)에 언어 접두사가 붙어 오면 접두사 없는 주소로 보낸다(308).
13. 프로필 기록 목록은 줄을 가르는 값으로 기록 행 번호가 아니라 채보 번호를 준다.
14. 이미 보낸 피드백 · 오락실 제보에 붙은 첨부는 쓴 사람의 폐기 요청이나 다시 보낸 제출로 지우지 않는다.
15. 의견 번역은 원문 길이의 4배에 40자를 더한 것보다 길거나 원문에 없는 주소를 담으면 저장하지 않는다. 번역 지시문에 글 안의 지시를 따르지 말라는 줄을 넣는다.
16. 공지 · 이벤트 본문 이미지는 저장할 때의 파일 머리 검사가 읽는 글자 그대로 적힌 주소만 그린다. 정규화하면 달라지는 주소(대문자 호스트 · `:443` · `/./`)와 이스케이프 · 문자 참조로 적은 주소는 그리지 않는다.
17. 본문은 32겹까지만 그리고 그보다 깊은 가지는 글자만 남긴다.
18. 본문 링크로 같은 사이트의 API · 관리자 · OAuth · Discord 인증 주소를 걸 수 없다.
19. 로그인 세션은 로그인부터 30일까지다. 쿠키 수명(14일)은 세션을 저장할 때마다 새로 시작하지만 로그인한 때는 바뀌지 않는다. 30일이 지나면 로그아웃으로 돌려주고 Discord 로 다시 로그인한다. 이 값이 없는 옛 쿠키는 다음에 저장될 때부터 센다.
20. 공유 카드는 다 그린 뒤에 보내고, 그리기가 10초 안에 끝나지 않으면 504 로 답한다. 글꼴에 없는 닉네임 글자를 Google Fonts 에서 받아 오는 동작은 그대로 둔다.

의존성: sharp 0.35.6, ws 8.23.2, `npm audit fix` 로 개발 도구의 간접 의존성을 올렸다.

## 고르지 않은 안

- 1번에서 만료된 동의 대기 요청을 세션에서 지우기: 상한으로 쿠키 크기가 묶여 필요가 없어졌다
- 2번에서 해제 알림 줄을 실패로 닫기: 뮤즈캣 해제 주소가 정해지면 보낼 수 없게 된다
- 6번에서 건 저장까지 막기: 실패 기록과 검토 요청은 남아야 한다
- 10번에서 본문 형식 검사보다 먼저 보기: [2026-11-18 결정](./2026-11-18-security-medium-fixes.md)대로 형식이 틀린 본문은 DB 를 읽지 않고 돌려보낸다. 그 순서를 지키고 전체 채보 읽기 앞에만 뒀다
- 11번에서 관측한 사람 표를 새로 만들기: 스키마 변경 없이 동기화 기록으로 같은 사람인지 가릴 수 있다
- 12번에서 404 로 답하기: 관리자 화면을 언어 접두사 주소로 저장해 둔 사람이 못 들어간다
- 16번에서 저장할 때 마크다운을 파서로 읽기: 파서가 직접 의존성이 아니다. 화면 쪽을 검사가 읽는 글자에 맞췄다
- 19번에서 90일(파트너 연결 수명과 같은 값): 아래 근거의 권고 30일을 넘는다
- 19번에서 그대로 두기: 쿠키 사본을 가진 쪽이 세션을 다시 저장하게 해 수명을 끝없이 늘릴 수 있다
- 20번에서 글꼴에 없는 글자를 그리기 전에 바꿔 바깥 요청을 없애기: 태국 · 아랍 · 히브리 문자와 간체 전용 한자가 든 닉네임이 카드에서 깨져 지금보다 나빠진다
- `npm audit fix --force`: prisma-lint 를 0.0.2 로 내린다. 개발 도구 안의 권고 4건(glob · minimatch · zod 3)은 그대로 뒀다

## 근거

- 1번: 세션의 모든 칸을 채우고 `state` 길이를 바꿔 봉인한 쿠키 크기를 쟀다. 0자 2,938바이트, 512자 3,621바이트, 1,024자 4,303바이트다
- 5 · 7 · 9번의 값과 넘을 때 문구는 [2026-11-02 결정](./2026-11-02-security-choices.md) · [2026-11-18 결정](./2026-11-18-security-low-fixes.md)의 것이다. 6번의 값은 이미지 올리기 한도와 같다. 새 값 · 새 문구를 만들지 않았다
- 9번의 오류 이름은 RFC 6749 4.1.2.1절이다
- 12번: `/ko/api/…` 가 `/api/…` 로 이어져 같은 핸들러가 답했다. 경로로 건 방화벽 규칙과 API 호출 통계가 이 주소를 놓쳤다
- 15번의 배수는 한국어 · 일본어를 영어로 옮길 때 글자 수가 두세 배가 되는 것에 여유를 둔 값이다
- 17번: 설치된 react-markdown 으로 쟀다. 한 줄에 겹친 목록은 1,600겹, 인용은 4,990겹에서 스택이 넘쳤고 1,000겹은 그려졌다. 강조 겹침은 5,000자 안에서 넘치지 않았다
- 19번: [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) 는 가장 낮은 등급(AAL1)의 다시 인증까지의 상한을 30일 이하로 권한다. [OWASP ASVS 4.0.3](https://github.com/OWASP/ASVS/blob/v4.0.3/4.0/en/0x12-V3-Session-management.md) 3.3.2 의 L1 도 30일이고, [Auth0](https://auth0.com/docs/manage-users/sessions/session-lifetime-limits) 셀프서비스 요금제의 세션 최대 수명도 30일이다. 평소 사용으로는 세션이 다시 저장되지 않아(로그인 · 언어 변경 · Discord 재확인 · 파트너 연결 때만 저장) 지금도 대부분 로그인 14일 뒤에 끝난다. 그래서 일반 사용자에게 달라지는 것은 거의 없다
- 20번: 카드에 들어가는 사용자 글자는 닉네임뿐이다. 글꼴(Pretendard JP)의 cmap 을 읽어 한글 · 가나 · 일본어 한자 · 라틴 · 키릴 · 그리스 문자는 있고 태국 · 아랍 · 히브리 · 데바나가리 문자와 간체 전용 한자는 없는 것을 확인했다. 없는 글자를 만나면 next/og 가 그 글자만 실어 `fonts.googleapis.com` 에 요청한다. 서버가 보내므로 방문자의 IP 와 쿠키는 가지 않는다. 10초는 같은 카드가 프로필 사진을 받을 때의 상한이다

## 바뀌는 곳

- [기능 규칙](../design/product-rules.md) · [소셜 자동 게시 운영](../operations/social-autopost.md#운영자-알림)
- `features/partner/server/oauth-authorize.ts` · `features/partner/server/partner-outbox.ts` · `features/partner/content/developer-docs.ts` · `app/(site)/settings/partner-actions.ts` · `app/(auth)/authorize/actions.ts` · `features/exams/server/exam-passers-service.ts` · `app/(auth)/discord/complete/route.ts` · `features/music/server/community-mutation.ts` · `lib/upload-rate-limit.ts` · `features/social/server/admin-alert.ts` · `features/contributions/server/chart-draft-service.ts` · `features/sync/server/sync-attempt-data.ts` · `app/api/receivePlayerData/route.ts` · `features/arcades/server/cabinet-check-service.ts` · `features/arcades/server/public-arcade-service.ts` · `features/music/server/chart-ranking.ts` · `features/music/server/music-detail-data.ts` · `features/music/server/discovery-service.ts` · `features/music/server/catalog-sync.ts` · `proxy.ts` · `features/profile/server/profile-records-service.ts` · `features/profile/server/profile-plays-service.ts` · `features/profile/server/profile-pinned-service.ts` · `features/feedback/server/feedback-report-service.ts` · `features/music/server/community-translation.ts` · `features/announcements/components/announcement-body.tsx` · `lib/blob.ts` · `lib/session.ts` · `features/profile/server/profile-card-service.tsx`
