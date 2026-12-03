# 오락실 결과 카드 고른 모양과 상세 대비 · 길찾기 새 탭 · 검색 줄 맞춤

- 상태: 유효
- 날짜: 2026-12-02
- 분야: 디자인 · 화면(오락실 목록, 버그 수정)
- 고른 사람: 사용자 지시

## 맥락

폰 오락실 목록에서 줄을 펼치면 펼친 줄 전체가 밝은 면에 어두운 글자로 보였다. 줄을 펼치면 그 카드가 고른 카드가 되는데, 코드의 고른 카드 규칙이 반전 면(`primary/default` + `primary/on-primary`)이었다. 가이드는 고른 카드를 안쪽 2 `content/strong` 선 + `--nl-overlay-shadow` 로 정했다.

## 결정

- 고른 카드는 면 `surface/surface` 그대로에 안쪽 2 `content/strong` 선과 `--nl-overlay-shadow` 를 쓴다. 반전 면 · 글자색 바꾸기 규칙은 지운다. 가이드 값은 바꾸지 않았다.
- 길찾기(목록 펼친 줄 · 상세 동작 줄)는 외부 지도라 새 탭(`target="_blank"` · `rel="noopener noreferrer"`)으로 연다. 폰 · PC 모두. 뮤즈캣 길찾기는 이미 창 안 링크가 새 탭이다. 「지도에서 보기」 는 앱 안 동작이라 그대로다. 사용자 원문 「길찾기 눌렀을때 지금 창 말고 새 탭에서 열리게 해줘」.
- 패널 바탕이 검정이 된 뒤 안 보이던 것을 오락실 상세 · 기체 화면 안에서만 한 단계 위로 올린다: 구역 띠 면 `surface/surface`, 구분선 `border/default`(이 범위에서 `--nl-border-divider` 를 `--nl-border-default` 로 받음), 영업 상태 접힘 줄 면 `surface/surface`. `border/divider` 토큰 값과 공용 부품은 그대로다.
- 상세 맨 위 검색 알약의 높이 · 안쪽 · 갭 · 면을 공용 검색칸 토큰(`--nl-search-*` · `surface/search`)으로 맞춘다. 돋보기가 왼쪽, ✕ 가 오른쪽인 모양은 그대로다.
