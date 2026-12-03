# 소식 목록 줄은 정렬이 왼쪽 · 필터 칩이 오른쪽

- 상태: 유효
- 날짜: 2026-12-04
- 분야: 디자인 · 화면(소식 · 공지사항 · 이벤트)
- 고른 사람: 사용자(사용자 지시)

## 맥락

소식 목록(공지사항 · 이벤트)의 탭 아래 줄은 넓은 폭에서 필터 칩이 왼쪽, 정렬이 오른쪽 끝이었다. 악곡 목록 · 프로필 기록은 정렬이 왼쪽이라 이 화면만 반대였고, 폰 폭은 이미 정렬이 왼쪽이었다.

## 결정

1. 공지사항 · 이벤트 목록의 이 줄은 모든 폭에서 정렬 「최신순」이 왼쪽 끝, 필터 칩이 오른쪽 끝이다.
2. 화면 순서와 키보드 포커스 순서를 같게 두려고 DOM 순서(정렬, 칩)를 바꾸고, 폰 폭의 `row-reverse` 를 없앤다.
3. 모양 · 크기 · 간격 · 문구 · 동작은 그대로다. 새 토큰 · 새 값은 없다.

## 바뀌는 곳

- [소식 · 공지사항](../design/pages/news.md) 공지 목록 표 2행, [이벤트](../design/pages/events.md) 이벤트 목록 표 2행
- 코드: `features/announcements/components/announcement-archive.tsx` · `news-loading.tsx`, `features/events/components/event-board.tsx`, `app/styles/announcements.css` · `events.css`
