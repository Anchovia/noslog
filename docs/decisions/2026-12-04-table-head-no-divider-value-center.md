# 표 머리 세로선 제거와 값 칸 가운데

- 상태: 유효
- 날짜: 2026-12-04
- 분야: 디자인 · 화면
- 고른 사람: 사용자 지시(「그냥 표 헤더의 구분선 없애자 의미가 없다」, 「grd 점수는 중간에 위치하는 게 좋지 않을까」)

## 결정

- 표 머리 칸 사이 세로 구분선을 없앤다. 머리 면(`surface/control`) · 머리 아래 가로선 · 몸 줄무늬는 그대로다. 규칙은 `list-row.css` 한 곳이라 순위표 · 곡 상세 순위표 · 프로필 기록 표(개요 베스트 · 기록 탭) · 악곡 상세 기록 표에 모두 적용된다.
- 프로필 개요 베스트 · 기록 표의 값(Grd · pt) 칸은 머리 글자도 값도 칸 가운데에 둔다. 다른 표에는 적용하지 않는다.

## 바뀌는 곳

- 문서: `docs/design/foundations.md` 표 머리 문단 · `docs/design/pages/profile.md` 기록 줄
- 코드: `app/styles/components/list-row.css` · `app/styles/profile.css`
