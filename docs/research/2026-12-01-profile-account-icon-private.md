# 프로필 계정 아이콘 숨김, 본인 화면 표시

질문: 본인이 숨긴 연결 계정 아이콘(Discord · 선호 오락실)을 본인 화면에서 어떻게 보이나. 판: https://claude.ai/artifact/5Gw7K3MGXsFGE7bcq8P9nA (판 q1-account). 확인 날짜는 모두 2026-12-01, 캡처는 `~/noslog-research/profile-account-icon-private-2026-12-01/`.

연결 계정 아이콘의 본인 보기는 로그인 벽 뒤라 열지 않았다. 아래는 공식 도움말 · 문서 · 가이드 글을 읽은 기록이고 본인 화면 캡처는 0장이다.

## 실제 서비스 13곳

모양을 공식 문서 캡처로 확인한 곳은 2곳(Mastodon: 공개 범위 아이콘 자리가 지구 · 달 · 자물쇠 · @ 로 바뀜, docs.joinmastodon.org/assets/post-visibility.png · GitHub: 숨긴 업적을 눈 아이콘 단추로 조절, docs.github.com …achievements-detail-view.webp)이고 나머지 11곳은 글 설명만 읽었다. Teams 공식 도움말 그림 3장(support.microsoft.com 채널 만들기 · 팀 메뉴 · 비공개 채널 설정)에는 자물쇠가 보이지 않았다. 캡처 저장: `~/noslog-research/profile-account-icon-private-2026-12-01/shots2/`.

| 서비스              | 읽은 내용                                                                                   | 출처                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Slack               | 채널 이름 왼쪽 아이콘이 # 또는 자물쇠, 아이콘 자리를 자물쇠가 대신함                        | O'Reilly Take Control of Slack ch011                                                 |
| Spotify             | 비공개로 바꾸면 길이 옆(또는 이름 옆) 아이콘이 자물쇠, 글마다 위치가 다름. 공식 문서 미확인 | support.spotify.com/…/playlist-privacy-and-access · 가이드 글                        |
| Microsoft Teams     | 비공개 채널은 이름 옆에 자물쇠                                                              | learn.microsoft.com/microsoftteams/private-channels                                  |
| Facebook            | 소개 항목마다 오른쪽에 작은 회색 공개 범위 아이콘(가이드 글, 공식 도움말은 모양 없음)       | facebook.com/help/211513702214269 · 가이드 글                                        |
| GitHub              | 숨긴 업적 배지는 본인에게만 보임(글)                                                        | docs.github.com …showing-your-private-contributions-and-achievements-on-your-profile |
| Pinterest           | 비밀 보드는 본인만 봄(글)                                                                   | help.pinterest.com/en/article/secret-boards                                          |
| Strava              | 활동 공개 범위 Everyone · Followers · Only You(글)                                          | support.strava.com/hc/en-us/articles/216919377                                       |
| Notion              | 개인 구역은 본인만(글)                                                                      | notion.com/help/sharing-and-permissions                                              |
| Discord 연결        | display on profile 를 끄면 프로필에서 빠짐, 설정에서만 조절                                 | support.discord.com …8063233404823-Connections                                       |
| GitLab              | 비공개 프로필은 본인과 관리자만, 숨는 항목 목록 있음                                        | docs.gitlab.com/user/profile/                                                        |
| Discord 채널        | 비공개 채널 자물쇠 아이콘이 헷갈린다는 커뮤니티 글                                          | support.discord.com 커뮤니티 360040648891                                            |
| Discourse           | 제한 범주와 닫힌 글의 자물쇠 혼동 글                                                        | meta.discourse.org 102733                                                            |
| LinkedIn · Mastodon | 연결 목록 only you 설정 · 공개 범위 아이콘 글(표시 모양 미확인)                             | 가이드 글                                                                            |

## 디자인 시스템 4곳

Primer(Label 아이콘은 뜻 보강, 비공개 규칙 없음) · SAP Fiori(아바타 배지는 눌림 표시용) · 정보국 디자인 시스템(상태 배지 겹쳐 쓰기 금지) · GitLab Pajamas(자물쇠 쓰임 통일 논의 중, 확정 규칙 없음). 비공개 표시 규칙을 확정해 둔 곳은 확인하지 못했다.

## 세지 않은 곳 22

- 404 8: GitHub 소셜 계정 문서 · LinkedIn · Twitch · X · Linktree · Trello · Goodreads · Medium.
- 열었으나 본인 보기 표시 없음 14: Steam · Instagram · Hugging Face · Flickr · SoundCloud · YouTube · Duolingo · Last.fm · Letterboxd · Spotify 공식 · Google 계정 · Reddit · osu! · Facebook 공식 도움말.

## 판의 안

- 안 A 자물쇠로 바꿈(profile.md:270 그대로): 캡처로 확인된 꼴 Mastodon 1곳, 글 설명만 Slack · Spotify. 대가는 두 단추가 같은 자물쇠.
- 안 B 아이콘 옆 자물쇠: 캡처로 확인된 곳 0, 글 설명만 Teams · Spotify 일부. 대가는 숨긴 단추 폭이 32에서 52로 넓어지고 본인 보기 규칙을 고쳐야 함.
- 안 C(아이콘 그대로, 올린 창에만 「나에게만 보입니다」)는 GitHub · Pinterest 꼴이지만 단추에서 숨김을 알 수 없어 지금 규칙보다 나빠 내지 않음.
- 추천은 안 A, 근거 약함(본인 화면 캡처 0 · 곳 수로 못 가름).
