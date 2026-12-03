# 화면 설정 접근성 — 고대비 · 날짜 표시 · 글자 크기

2026-12-01 확인. 실제 서비스 · 디자인 시스템의 공식 문서를 headless Playwright(다크)로 열어 설정이 적힌 곳만 셌다. 목표 30곳 · 5곳에 못 미쳐 셋 모두 근거 약함. 원자료와 캡처는 `~/noslog-research/settings-accessibility-2026-12-01/`.

## 고대비

설정을 확인한 곳. 서비스 7곳: GitHub(테마 모드 high contrast), VS Code(고대비 테마), Windows(대비 테마), iPhone(Increase contrast), Mastodon(higher contrast theme), Google Docs(확대 · 고대비 문서), Spotify(High contrast text). 디자인 시스템 2곳: Apple HIG(Increase Contrast 켜지면 더 높은 대비 구성표), Carbon(high-contrast mode 언급).
주소 52곳 시도, 16곳 없는 주소 · 막힘. 못 찾은 곳은 세지 않음.
NosLog 다크 토큰 대비(검정 위, WCAG 식): 난이도 · 판정 · 상태 13색 6.3 이상, gray-700 10.0, gray-600 6.1, gray-500 3.3, border-default 약 1.2.

## 날짜 표시

서비스 2곳: GitLab(「Use relative times」 체크, 상대 30 minutes ago · 절대 September 3, 2022, 3:57 PM), Wikipedia(환경설정 Date format). 디자인 시스템 1곳: Primer RelativeTime(threshold 기본 P30D, 30일 안은 상대, 넘으면 「on 날짜」 꼴 절대, https://primer.style/components/relative-time). 주소 38곳 시도, 18곳 막힘.
NosLog 지금: `lib/music/score-trend.ts:70-85` · `features/musecat/components/musecat-game-card.tsx:286-293` · `features/music/components/opinion-replies.tsx:253-260` · `tier-history.tsx:21-27` · `lib/format-date.ts:2-17`, 날짜 API 사용 파일 48개.

## 글자 크기

서비스 5곳: Wikipedia(Text Small/Standard/Large, https://www.mediawiki.org/wiki/Reading/Web/Accessibility_for_reading/Updates 200 확인), iPhone(텍스트 크기), Android(글꼴 크기), Chrome(확대), VS Code(Zoom). 디자인 시스템 2곳: Apple HIG(Dynamic Type), Primer(rem 토큰, 브라우저 확대 대응). 주소 36곳 시도, 7곳 막힘. Wikipedia 배율 값 · Android 배율 값은 미확인.
NosLog 지금: `app/styles/tokens/typography.css:3-11` 크기 토큰 아홉 개(계층 12–24 일곱 + 계층 밖 32 · 40), 줄 높이 12-19, 배율 변수 없음.

판: https://claude.ai/artifact/UywGU5wJ8XEGtZSD9boYjT
