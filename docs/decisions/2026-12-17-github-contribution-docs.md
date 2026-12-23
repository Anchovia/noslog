# 외부 기여를 받는 안내 문서를 만든다

- 상태: 일부 대체됨(6 Discord 와 GitHub 피드백 연결 보류) → [2026-12-24 손으로 옮기기](./2026-12-24-discord-feedback-manual.md)
- 날짜: 2026-12-17
- 분야: 구조
- 고른 사람: 사용자(판 1 · 2 · 4 · 7 · 8 · 9 를 골랐고 판 3 은 보류)

## 맥락

혼자 개발하기 어려워 외부 기여와 GitHub 피드백을 받으려 한다. 지금 리포에는 SECURITY.md 와 README 의 「기여하기」 한 절만 있고 CONTRIBUTING · CODE_OF_CONDUCT · 라이선스가 없다. 외부 기여자 실적은 0이다(기여자 1명, 외부 PR · 이슈 0). 조사한 저장소 52곳 중 36곳이 CONTRIBUTING 을, 14곳이 CODE_OF_CONDUCT 를 둔다.

## 결정

1. 저장소는 개인 계정에 그대로 둔다. 조직으로 옮기지 않는다. 문서는 바꾸지 않는다.
2. 지금처럼 라이선스 파일을 두지 않는다. `LICENSE` 를 만들지 않는다. 대신 CONTRIBUTING 에 기여한 코드를 NosLog 에 쓰는 데 동의한다는 취지의 평이한 기여 조건 문장을 둔다. 확정한 문구는 아래 「기여 조건 문구」 에 있다.
3. CONTRIBUTING 과 CODE_OF_CONDUCT(Contributor Covenant 2.1)를 만든다. SUPPORT.md 는 만들지 않는다. 질문과 제안 창구는 README 에 있는 것만 쓴다.
4. 외부 기여자의 AI 생성 이슈 · PR 기준은 CONTRIBUTING 에 절 하나로 둔다. AI 사용을 밝히고 사람이 직접 검토한 것만 받는다.
5. 두 문서는 한국어를 원본으로 두고 영어 · 일본어 번역을 만든다. 번역은 서로 링크한다.
6. Discord 와 GitHub 피드백 연결은 보류한다. `.github/ISSUE_TEMPLATE/config.yml` 은 바꾸지 않는다.
7. 자동화는 지금 그대로 둔다. 새로 만들지 않는다.

### 기여 조건 문구

사용자가 확정했다. CONTRIBUTING 에는 아래 뜻의 문장을 그대로 둔다. 번역본도 같은 뜻으로 옮긴다.

```text
Pull Request 를 올리면 다음 내용에 동의한 것으로 봅니다.
올린 내용의 저작권은 올린 사람에게 그대로 있습니다.
NosLog 는 올린 내용을 기간과 지역에 제한 없이 대가 없이 쓰고 고치고 배포할 수 있습니다. 이 권한은 취소할 수 없습니다.
NosLog 가 나중에 라이선스를 정하면 올린 내용도 그 조건으로 배포할 수 있습니다.
직접 쓴 것이거나 쓸 권리가 있는 것만 올려 주세요.
```

근거는 조사 7절이다. 92곳 중 문구 없음 65, 프로젝트 라이선스를 따르는 꼴 11, CLA 10, DCO 0이고, LICENSE 파일이 없는 저장소 10곳은 모두 문구가 없다. 같은 틀(저작권 유지에 사용 권한 부여)은 3곳뿐이라 근거 약함이다. 법률 효력은 확인하지 못했고 법률 자문이 아니다.

문서 파일은 루트 [CONTRIBUTING.md](../../CONTRIBUTING.md) 와 [영어](../../CONTRIBUTING.en.md) · [일본어](../../CONTRIBUTING.ja.md) 번역, [CODE_OF_CONDUCT.md](../../CODE_OF_CONDUCT.md)와 그 [영어](../../CODE_OF_CONDUCT.en.md) · [일본어](../../CODE_OF_CONDUCT.ja.md) 번역이다. README 의 기여 절은 이 문서들로 이어지게 고친다.

## 고르지 않은 안

- 조직으로 옮기기 — tomo-project 처럼 조직 `.github` 저장소에 기본 양식을 둘 수 있으나 사용자가 개인 계정 유지를 골랐다.
- 오픈소스 라이선스 붙이기 — 사용자가 라이선스 없음 유지를 골랐다.
- SUPPORT.md — 조사한 52곳 중 조직 기본 파일 1곳뿐이고 질문 창구는 config.yml 과 README 가 대신한다.
- 스테일 봇과 자동 닫기 — 52곳 중 11곳이 쓰지만 사용자가 자동화를 지금 그대로 두기로 골랐다.

## 근거

- 실제 저장소: [깃허브 셋팅 조사](../research/2026-12-17-github-setup.md) 2절 52곳 중 CONTRIBUTING 36 · CODE_OF_CONDUCT 14(2.1 판 4곳) · SUPPORT.md 1 · AI 대응 문서나 자동화 19. 게임 기록 서비스 14곳 중 CODE_OF_CONDUCT 는 0곳이다.
- 같은 조사 1절: tomo-project 5곳 · today-it 3곳 모두 CONTRIBUTING · CODE_OF_CONDUCT · LICENSE 가 없다. 이 문서들은 두 조직에서 옮긴 것이 아니라 52곳 조사를 따른다.
- AI 기준: curl 이 LLM 보고서로 버그 바운티를 끝냈고 tldraw 가 외부 PR 을 닫기로 한 사례, es-toolkit 이 CONTRIBUTING 에 같은 기준을 적은 사례가 있다. 근거는 조사 2절.
- 한계: 표본이 활동이 많은 저장소 위주이고 한국어 1인 개발 저장소 사례는 못 찾았다. 라이선스 문구는 사례를 모으지 않았다.

## 바뀌는 곳

- 문서: 루트 `CONTRIBUTING.md` · `CONTRIBUTING.en.md` · `CONTRIBUTING.ja.md` · `CODE_OF_CONDUCT.md` · `CODE_OF_CONDUCT.en.md` · `CODE_OF_CONDUCT.ja.md`, `README.md` 의 「기여하기」 절.
- 코드: 없음. 가이드에 해당하는 화면 문서가 없어 가이드는 바꾸지 않는다.
