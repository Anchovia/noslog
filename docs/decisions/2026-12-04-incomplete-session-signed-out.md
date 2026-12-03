# 가입 완료 전 세션은 로그아웃 상태로 본다

- 상태: 유효
- 날짜: 2026-12-04
- 분야: 기능
- 고른 사람: 사용자(눈 검수 지적, 가입 온보딩 결정 파일에서 갈라냄)

## 맥락

가입을 마치지 않은 로그인 상태가 `proxy.ts` 규칙만으로 막혀, 서버 액션 · Route Handler 를 직접 부르면 우회될 수 있었다. 약관 · 처리방침 열람 결정([가입 온보딩 문구 · 동의 줄 간격 · 약관 공개](./2026-12-04-onboarding-copy-terms-public.md))과 같은 검수에서 나왔다.

## 결정

- 가입 완료 전 세션(`profileCompleted === false`)은 세션 공용 입구 `getSession()`(`lib/session.ts`)이 로그아웃 상태로 돌려준다. 서버 액션 · Route Handler · 서버 컴포넌트가 모두 이 입구를 거치므로 한 곳에서 막힌다(`proxy.ts` 우회 · 액션 ID 직접 호출 포함). 가입 흐름(`onboarding-service` · `onboarding-page-service` · `discord/start` · `discord/complete` · `onboarding/complete`)과 로그아웃(`profile/[id]/actions.ts`)만 `allowIncompleteProfile` 로 예외다. 헤더는 이 때문에 방문자 모양이 된다.
- 가입을 마치지 않은 세션은 약관 · 처리방침 말고는 여전히 온보딩으로 간다.

## 바뀌는 곳

- 문서: `docs/design/pages/onboarding-login.md`
- 코드: `lib/session.ts` · 가입 흐름 · 로그아웃 파일(`allowIncompleteProfile`)
