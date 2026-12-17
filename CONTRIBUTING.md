# NosLog 기여 안내

한국어 | [English](CONTRIBUTING.en.md) | [日本語](CONTRIBUTING.ja.md)

NosLog 는 NOSTALGIA 비공식 기록 · 랭킹 · 아카이브 서비스입니다. 버그 수정, 데이터 오류 정정, 문서 개선, 작은 기능을 환영합니다. 참여하는 모든 분은 [행동 강령](CODE_OF_CONDUCT.md)을 따릅니다.

## 받는 것과 먼저 논의할 것

- 받는 것: 버그 수정, 데이터 오류 정정, 문서와 번역 개선, 범위가 작은 기능 추가.
- 먼저 이슈로 논의할 것: 가이드에 없는 토큰, 색, 움직임 추가, 기존 기록의 의미를 바꾸는 변경, 의존성 추가나 업그레이드, 데이터베이스 스키마 변경.
- 받지 않는 것: 사용자 브라우저 밖으로 음원(MP3)을 올리거나 저장하는 변경.

새 동작이나 화면 규칙을 더하기 전에 [디자인 가이드](docs/design/README.md)와 [기능 규칙](docs/design/product-rules.md)을 확인해 주세요.

## 기여 조건

Pull Request 를 올리면 다음 내용에 동의한 것으로 봅니다.

- 올린 내용의 저작권은 올린 사람에게 그대로 있습니다.
- NosLog 는 올린 내용을 기간과 지역에 제한 없이 대가 없이 쓰고 고치고 배포할 수 있습니다. 이 권한은 취소할 수 없습니다.
- NosLog 가 나중에 라이선스를 정하면 올린 내용도 그 조건으로 배포할 수 있습니다.
- 직접 쓴 것이거나 쓸 권리가 있는 것만 올려 주세요.

## AI 사용

AI 도구로 만든 이슈와 Pull Request 는 본문에 AI 를 썼다고 밝혀 주세요. 작성자가 내용을 직접 읽고 확인한 것만 받습니다. 화면 문구와 코드 기준은 [AGENTS.md](AGENTS.md)와 [AI 티 확인](docs/ai-check.md)을 따릅니다.

## 기여 순서

1. 같은 이슈가 있는지 [Issues](https://github.com/Anchovia/noslog/issues)에서 찾고, 없으면 해당 폼으로 새로 엽니다.
2. `dev` 에서 브랜치를 따서 고칩니다. 브랜치 이름과 Pull Request 대상은 [협업 컨벤션의 브랜치와 병합](docs/CONVENTION.md#브랜치와-병합)을 따릅니다.
3. 커밋 제목과 Pull Request 양식은 [커밋](docs/CONVENTION.md#커밋)과 [Pull Request](docs/CONVENTION.md#pull-request)를 따릅니다.
4. 실행한 검사와 화면 확인 결과를 Pull Request 에 적습니다. 검사 명령은 [AGENTS.md 의 스택 · 명령](AGENTS.md#스택--명령)에 있습니다.

## 마일스톤

마일스톤은 릴리스 버전 단위입니다(예: v3.1.0). 이슈와 Pull Request 에 붙이는 일은 메인테이너가 합니다.

## 응답

이슈와 Pull Request 는 메인테이너가 확인하는 대로 답합니다. 응답 시간은 약속하지 않습니다. 보안 취약점은 공개 이슈에 쓰지 말고 [SECURITY.md](SECURITY.md)의 방법으로 알려 주세요.

## 질문과 제안

버그, 데이터 오류, 기능 제안은 [Issues](https://github.com/Anchovia/noslog/issues)에 남겨 주세요.
