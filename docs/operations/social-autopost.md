# 소셜 자동 게시 운영

공지 · 이벤트 · 공식 NOSTALGIA X 새 글을 NosLog 디스코드 서버(웹훅)와 X 계정 @noslog77 에 자동으로 올린다. 무엇을 어떻게 올릴지는 [결정 기록](../decisions/2026-12-01-social-autopost-plan.md)이 정본이고, 이 문서는 운영에 필요한 것만 적는다.

## 올라가는 것

| 원본                 | 디스코드(웹훅, 공지 채널 하나)                                                                  | X(@noslog77)                       |
| -------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------- |
| 공지(공개 주소 있음) | 한 메시지에 한국어 임베드(제목 · 본문 · 그림), 일본어 · 영어 임베드는 제목만(`/ja/…` · `/en/…`) | 한국어 글 하나, 제목 + 링크 + 배너 |
| 이벤트(승인 때)      | 임베드 하나(제목 · 본문 · 그림)                                                                 | 제목 + 링크 + 배너                 |
| 공식 X 새 글         | 글 주소만(디스코드가 펼친다)                                                                    | 리포스트                           |

수정 · 삭제는 디스코드에는 수정 · 삭제가 반영되고, X 에는 삭제만 반영된다(X 글은 고치지 않는다). 공지를 비공개로 바꾸거나 이벤트가 반려되면 지운 것과 같다. 내렸다가 다시 공개하면 새로 올린다.

## 흐름

1. 공지 저장 · 이벤트 승인 · 공식 X 수집이 끝나는 같은 트랜잭션에서 `social_outbox_messages` 에 보낼 줄을 넣는다(`social_posts` 가 원본 하나당 채널별 한 줄, 밖에 올라간 글 id 를 가진다).
2. 저장이 끝난 뒤 `after()` 로 바로 한 번 보낸다.
3. 실패한 줄은 `GET /api/cron/social-outbox`(Vercel Cron, 5분마다, `CRON_SECRET`)가 다시 보낸다. 대기 시간은 Full Jitter(10초 시작, 1시간 상한), 만든 지 24시간이 지나면 `dead` 로 닫는다.
4. 같은 글의 앞선 줄(올리기)이 끝나기 전에는 뒤 줄(고치기 · 지우기)이 나가지 않는다.
5. 429 는 상대가 알려 준 대기 시간을 따르고, 웹훅 404 · 400 · 403 같은 4xx 는 다시 보내지 않고 `dead` 로 닫는다.

환경 변수가 없는 채널에는 줄을 넣지 않는다. 개발 환경은 비워 두어 실제 서버와 계정에 쓰지 않는다.

## 환경 변수

| 이름                                                                    | 뜻                                                                                       |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `DISCORD_WEBHOOK_URL`                                                   | 공지 채널 웹훅 주소. 주소 안의 토큰이 곧 보내기 권한이다                                 |
| `DISCORD_ADMIN_WEBHOOK_URL`                                             | 운영자 전용 채널 웹훅 주소. 관리자 「처리할 일」 새 건 알림에 쓴다. 비우면 보내지 않는다 |
| `X_CLIENT_ID` · `X_CLIENT_SECRET`                                       | X 개발자 앱(OAuth 2.0 사용자 인증)                                                       |
| `X_TOKEN_KEY`                                                           | 토큰 암호화 키. 32바이트를 base64 로 만든 값                                             |
| `CRON_SECRET` · `X_BEARER_TOKEN` · `OFFICIAL_X_SYNC_SECRET` · `APP_URL` | 이미 있는 값                                                                             |

## 운영자 알림

관리자 대시보드 「처리할 일」 항목에 새 건이 생기면 운영자 전용 디스코드 채널에 한 건씩 알린다([결정](../decisions/2026-12-07-admin-todo-discord-alert.md)). 공지 채널과 다른 웹훅(`DISCORD_ADMIN_WEBHOOK_URL`)이고, 위 보낼 일 대기열 표를 쓰지 않는다.

| 알림           | 새 건이 생기는 자리                                                               |
| -------------- | --------------------------------------------------------------------------------- |
| 인증 심사 대기 | 검정 증빙 제출(`exam-proof-service`)                                              |
| 피드백 접수    | 피드백 제보 저장(`feedback-report-service`)                                       |
| 오락실 제보    | 오락실 제보 저장(`arcade-report-service`)                                         |
| 동기화 실패    | 처리 중 실패 기록(`failSyncAttempt`), 처리 시간이 지난 이전 시도를 실패로 닫을 때 |
| 업데이트 대기  | 일반 사용자 동기화가 새 카탈로그 후보를 넣을 때(한 번 동기화에 한 번)             |
| 기여 제안      | 새 제안 저장(대기 중 제안을 고치는 저장은 알리지 않는다)                          |
| 채보 검토      | 채보 초안 검토 요청(`submitMyChartDraft`)                                         |

- 문구는 「종류 + 새 건 + 관리자 주소」 한 줄이고 임베드가 없다. 사용자 이름 · 글 내용 · 제목은 담지 않는다.
- 동기화 지연은 새 건이 생기는 순간이 없는 파생 상태라 알리지 않는다.
- 채보 검토와 동기화 실패 알림은 사람당 한 시간 10건까지 보낸다. 넘으면 건은 그대로 저장하고 알림만 건너뛴다([결정](../decisions/2026-12-15-security-audit-fixes.md)).
- 저장이 끝난 뒤 `after()` 로 보낸다. 429 · 5xx · 네트워크 오류는 응답 안에서 최대 세 번(대기 최대 5초) 다시 보내고, 끝내 안 되면 로그 `admin_alert_failed` 만 남긴다. 크론 재시도와 24시간 보관은 없다.
- 개발 환경은 비워 두어 실제 채널에 보내지 않는다.

## 배포 준비 — 사용자가 수행

1. 마이그레이션(환경 변수보다 먼저 적용한다. 환경 변수가 있는데 표가 없으면 공지 저장이 실패한다) `prisma/migrations/20261201105821_social_autopost_tables` 를 검토하고 운영 DB 에 적용한다(새 표 셋과 enum 넷뿐이고 기존 표는 건드리지 않는다).
2. 디스코드 공지 채널에서 채널 편집 → 연동 → 웹훅 → 새 웹훅으로 웹훅을 만들고 주소를 Vercel 환경 변수 `DISCORD_WEBHOOK_URL` 에 넣는다. 공지(Announcement) 채널에서 웹훅이 되는지는 문서로 확인하지 못했으므로 이때 확인한다.
3. X 개발자 콘솔에서 @noslog77 로 앱을 만들고 User authentication 에서 OAuth 2.0 · Read and write · 콜백 주소 `https://noslog.app/admin/social/x/callback` 을 넣는다. 스코프는 `tweet.read` `tweet.write` `users.read` `media.write` `offline.access`. Client ID · Secret 을 `X_CLIENT_ID` · `X_CLIENT_SECRET` 에 넣는다.
4. `X_TOKEN_KEY` 를 만든다: `openssl rand -base64 32`.
5. X 요금제를 콘솔에서 확인한다. 종량제면 크레딧과 지출 한도를 정한다. 링크가 든 글은 건당 $0.20 이다(2026-12-01 가격표).
6. 프로필에 Automated 라벨을 켜고 소개글에 운영자를 적는다(X 자동화 계정 요건).
7. 배포한 뒤 관리자로 로그인해 `/admin/social/x/connect` 를 열고 @noslog77 로 승인한다. 결과는 `/admin?social_x=connected` 로 돌아온다. 승인하기 전에는 X 줄이 `x_not_connected` 로 대기하다 24시간이 지나면 `dead` 가 된다.
8. GitHub Actions 의 공식 X 수집 실행 시각이 한국 11:17 · 23:17 로 바뀐 것을 확인한다([공식 X 소식 수집](official-x-sync.md)).
9. 운영자 알림을 받으려면 운영자 전용 디스코드 채널에서 웹훅을 만들고 주소를 Vercel 환경 변수 `DISCORD_ADMIN_WEBHOOK_URL` 에 넣는다. 마이그레이션은 필요 없다.

## 확인 SQL(읽기 전용)

```sql
SELECT p.source, p.source_id, p.channel, m.action, m.status, m.attempts, m.last_http_status, m.last_error, m.created_at
FROM social_outbox_messages m
JOIN social_posts p ON p.id = m.post_id
ORDER BY m.created_at DESC
LIMIT 50;
```

`dead` 줄의 `last_error` 로 원인을 본다: `not_configured`(환경 변수 없음), `http_404`(웹훅 삭제됨), `message_missing`(디스코드 메시지가 이미 지워짐), `x_refresh_failed`(X 연결을 다시 해야 함), `http_403`(X 중복 글 등).

## 한계

- X 토큰을 갱신하는 도중 저장이 실패하면 새 refresh token 을 잃어 `x_refresh_failed` 가 이어진다. 로그에 `social.x.refresh.failed` 또는 `social.x.refresh.save_failed` 가 보이면 `/admin/social/x/connect` 로 다시 연결한다.
- 한 번 실행은 시작한 뒤 경과 시간 + 줄 하나의 최악 시간(X 77초) + 여유 20초가 120초를 넘으면 새 줄을 시작하지 않는다(한 번에 10건까지 집는다). 남은 줄은 다음 5분 실행이 보낸다.
- DB 쿼리는 시간 상한이 없어 여유 20초로 덮는다.
- X 에서 글 생성 응답을 못 받고 끊기면 같은 글을 다시 보내 X 가 중복으로 거절(403)할 수 있다. 그때 글은 올라갔지만 글 id 를 몰라 나중에 지우지 못한다.
- 공식 X 새 글은 한 번 수집에 최대 5개까지만 받는다. 수정 · 삭제는 감지하지 못한다.
- 공지 채널(Announcement) 자동 퍼블리시(다른 서버로 퍼뜨리기)는 봇 토큰이 필요해 하지 않는다.
- 디스코드 임베드는 본문을 글자만 남겨 1800자로 자른다. 본문 이미지 · 표는 빠진다.
