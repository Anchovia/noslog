# 세그먼트 알약 · 탭 밑줄이 칸 사이를 미끄러지는 움직임 (2026-12-02)

공통 층 6단계 판 q14 의 재료다. 고른 표시가 칸을 옮길 때 미끄러지는 방식을 디자인 시스템 문서 · 소스에서 읽는다. 추천은 쓰지 않는다. 실제 서비스 값은 [고름 표시 실측](./2026-11-19-motion-selection.md)을, SEED 움직임은 [당근 실측](./2026-11-19-motion-daangn.md)을 다시 재지 않고 쓴다.

## 읽은 값

| 곳                                   | 방식                                    | 길이                           | 곡선                             | 상태                               |
| ------------------------------------ | --------------------------------------- | ------------------------------ | -------------------------------- | ---------------------------------- |
| SEED 세그먼트 · 탭                   | 알약 `transform`, 탭 밑줄 `left, width` | 200ms(d4)                      | `cubic-bezier(.35,0,.35,1)`      | 소스(`packages/qvism-preset`) 읽음 |
| Mantine                              | `transform · width · height`            | 200ms, FloatingIndicator 150ms | `ease`                           | 소스 읽음                          |
| Radix Themes                         | 알약 `transform`                        | 100ms                          | `cubic-bezier(.445,.05,.55,.95)` | 소스 읽음                          |
| Ant Design                           | `transform · width`                     | `motionDurationSlow`           | `cubic-bezier(.645,.045,.355,1)` | ms 값은 못 읽음                    |
| Material 3 탭(web)                   | 밑줄 `translateX + scaleX`              | 250ms                          | `cubic-bezier(.3,0,0,1)`         | material-web 소스 읽음             |
| Jetpack Compose                      | 스프링 상수                             | —                              | 감쇠비 0.5 · 0.75, 강성 1500     | 공식 레퍼런스 읽음                 |
| motion.dev                           | 스프링 기본값                           | duration 0.3초                 | bounce 0.25                      | 공식 문서 읽음                     |
| Apple SwiftUI · M3 Expressive spring | —                                       | —                              | —                                | 못 찾음(JS 렌더링)                 |

SEED 는 indicator 에 `prefers-reduced-motion` 규칙이 없다. 브라우저 계산값(2026-12-02, headless Chromium 1440×900 다크): SEED 세그먼트 알약 `transform 0.2s cubic-bezier(0.35,0,0.35,1)`, Mantine 알약 `transform, width, height 0.2s ease` · FloatingIndicator `0.15s ease` 확인. Ant Design · Radix Themes · motion.dev 는 요소를 못 찾아 계산값 없음. 프레임별 위치는 재지 않았다.
