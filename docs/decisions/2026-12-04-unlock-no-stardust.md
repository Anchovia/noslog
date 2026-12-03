# 해금 조건에서 별가루 수 빼기

- 상태: 유효
- 날짜: 2026-12-04
- 분야: 화면
- 고른 사람: 사용자 지시(「별가루 몇 개는 빼놓자」)

## 결정

- 악곡 상세 개요의 해금 조건은 단계마다 「(→ )이벤트 이름」 한 줄만 보인다. 「· 별가루 N」 은 보이지 않는다.
- 원문 저장 · 이름 번역 사전 · 단계 풀이(`lib/music/unlock-condition.ts`)는 그대로다.

## 바뀌는 곳

- 코드: `features/music/components/overview-panel.tsx` · 문구 `music.info.stardust` 삭제(ko · en · ja)
- 문서: `docs/design/pages/music-detail.md`
