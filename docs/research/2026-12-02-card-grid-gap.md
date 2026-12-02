# 카드 그리드 가로 · 세로 간격 — 공개 프로필 · 대시보드 실제 서비스 8곳 측정 (근거 약함)

조사일 2026-12-02. 질문: 프로필 개요처럼 카드를 격자로 놓는 화면에서 가로 간격과 세로 간격을 다르게 쓰는가. NosLog 지금 값은 세로 40(구역 사이) · 가로 24(열 사이)다([간격 눈금 확정본](../decisions/2026-11-19-spacing-scale-final.md)).
먼저 읽은 기록: [간격 눈금 — 실제 서비스 · 디자인 시스템 간격 체계](./2026-11-17-spacing-scale.md)는 「상자 사이」 한 값(15곳)만 적고 가로와 세로를 따로 재지 않았다. 이 기록은 가로 · 세로를 따로 잰다.
방법: headless Playwright(Chromium) · 다크 · 폭 1920 · 로그아웃 공개 화면. 격자(grid · wrap flex) 요소의 `getComputedStyle` gap 과 자식 상자 사이 실제 거리(`getBoundingClientRect`). 원자료 · 캡처는 리포 밖 공유 메모 폴더 `common-layer/stage6/q11-profile-grid/shots/` 에 있다.

| 서비스       | 주소                                | 잰 격자                             | 가로 · 세로(실측)                                                                  | 캡처                       |
| ------------ | ----------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------- | -------------------------- |
| Chess.com    | https://www.chess.com/member/hikaru | 활동 기사 카드 · 통계 네 칸         | 활동 카드 16 · 16, 통계 네 칸 가로 8(한 줄)                                        | shots/chesscom-1920.png    |
| DEV          | https://dev.to/ben                  | 프로필 카드 12칸 격자 · 사이드 카드 | 16 · 16, 사이드 카드 세로 16                                                       | shots/devto-1920.png       |
| Hugging Face | https://huggingface.co/julien-c     | 모델 · 데이터셋 카드 격자(2–4열)    | 20 · 20                                                                            | shots/huggingface-1920.png |
| Kaggle       | https://www.kaggle.com/goldberg     | 프로필 카드 격자 2열                | 24 · 24                                                                            | shots/kaggle-1920.png      |
| GitHub       | https://github.com/torvalds         | 고정 저장소 카드(2차 재측정)        | 16 · 16(카드 440×107)                                                              | shots2/github-1920.png     |
| Sketchfab    | https://sketchfab.com/sketchfab     | 인기 모델 24칸                      | 30 · 30                                                                            | shots2/sketchfab-1920.png  |
| Dribbble     | https://dribbble.com/dribbble       | 작품 24칸                           | 48 · 48                                                                            | shots2/dribbble-1920.png   |
| osu!         | https://osu.ppy.sh/users/2          | 비트맵 카드 · 최근 메달 · 메달 묶음 | 카드 10 · 10, 최근 메달 10 · 10, 메달 묶음 안 가로 20 · 세로 10, 묶음 사이 세로 40 | shots/osu-1920.png         |

막힌 곳(세지 않음, 캡처를 열어 확인): Lichess · LeetCode · Letterboxd · CodePen · Product Hunt · Trakt — Cloudflare 보안 확인 · 차단 화면. Last.fm — Fastly 글자 입력 캡차. Unsplash — 접근 거부. Behance — 빈 흰 화면. Hashnode — Page not found(주소 오류). Duolingo — 빈 화면. MyAnimeList — 격자 요소를 못 찾음. Steam — gap 을 못 읽음. Bandcamp 첫 화면 — 프로필 격자 아님. itch.io 프로필 — 가로 넘김 한 줄이라 열 사이 20 만 있고 격자 아님(세지 않음). GitHub 는 1차에 래퍼 기준 0 으로 잡혔으나 2차에 카드 상자를 직접 재서 16 · 16 으로 확인.

읽은 것(8곳, 근거 약함): 카드 격자 가로 = 세로가 8곳 모두에서 성립하고 값은 10 · 16 · 16 · 16 · 20 · 24 · 30 · 48 이다. 16 이 3곳으로 가장 많고 11-19 눈금 안 값은 5곳이다. 가로와 세로가 다른 격자는 osu! 메달 묶음(20 · 10) 하나다. 구역(묶음) 사이는 따로 크다(osu! 40).
