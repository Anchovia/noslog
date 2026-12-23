# 깃허브 셋팅 조사: 외부 기여 안내 · 이슈와 라벨 · 브랜치와 긴급 수정 · 외부 PR 검사 · AI 리뷰 · 점검 전환 · Discord 피드백 연결

2026-12-16부터 17일까지 읽기 전용으로 조사했다. 깃허브에 쓴 것도 리포 파일을 바꾼 것도 없다. 이 조사로 정한 것은 [기여 안내 문서](../decisions/2026-12-17-github-contribution-docs.md) · [이슈 · 브랜치 · 마일스톤](../decisions/2026-12-17-github-issue-branch-flow.md) · [릴리스 작성자 멘션](../decisions/2026-12-17-github-release-author-mention.md) · [AI 리뷰 도구 도입](../decisions/2026-12-21-github-sourcery-adopt.md) 결정에 있다.
캡처는 두지 않았고 값은 모두 `gh api` GET · 공개 페이지 · 공식 문서에서 읽은 것이다. 숫자는 조사 세션이 낸 보고서를 취합 세션이 다시 열어 대조한 값이며, 대조하지 못한 칸은 아래에 「대조 안 함」 으로 적었다.

## 1. 조직 두 곳과 NosLog 의 지금 셋팅 (저장소 9곳)

대상은 tomo-project 5곳(`.github` · frontend · backend · workflow · infrastructure), today-it 3곳(`.github` · frontend · backend), NosLog 1곳이다. 열람일 2026-12-16.

| 항목                                     | tomo-project                                                                  | today-it                                                | NosLog                                                           |
| ---------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------- |
| 소유                                     | 조직, 모두 공개                                                               | 조직, 모두 공개                                         | 개인 계정, 공개                                                  |
| 이슈 폼                                  | 저장소마다 9~10개와 `blank_issues_enabled: false`                             | frontend 10 · backend 9, 같은 설정                      | 10개와 같은 설정                                                 |
| 라벨                                     | 12~17개. 유형 9~10에 단계 3과 담당자 라벨                                     | frontend 12 · backend 14 · `.github` 11                 | 11개 모두 기본값. 이슈 50개와 최근 PR 10개에 라벨 0              |
| 마일스톤                                 | frontend 13 · backend 11(주차별) · workflow 4 · infrastructure 2              | backend 13(주차별)만                                    | 0                                                                |
| 룰셋                                     | 4곳 같은 구성: 삭제 · force push 금지, 선형 이력, squash 만, 스레드 해결 필수 | 2곳 같은 구성, 승인 2                                   | 3개: main(PR 필수, 필수 체크 `ci-ok`), dev(삭제 금지), `v*` 태그 |
| PR 흐름                                  | 같은 저장소 브랜치에서 develop 으로. 최근 20건 모두 이슈 연결                 | backend 최근 10건 전부 포크, frontend 7건 내부 3건 포크 | 최근 이력 전부 `dev`에서 `main`. 외부 PR · 이슈 0                |
| CONTRIBUTING · CODE_OF_CONDUCT · LICENSE | 5곳 모두 없음                                                                 | 3곳 모두 없음                                           | 없음(SECURITY.md 만 있음)                                        |
| 커뮤니티 건강도                          | 37 · 50 · 50 · 37 · 50 %                                                      | 25 · 50 · 50 %                                          | 57 %                                                             |

tomo 에서 좋다고 확인된 것은 이름 한 벌이다. 커밋 Type 9종, 이슈 폼 9종, 라벨 9종, 브랜치 type 이 같고 문서 3개가 5곳에 같다. 이슈 폼이 제목 접두와 유형 라벨을 붙이고, frontend · backend 최근 PR 20건이 모두 이슈를 연결한다. 브랜치는 `{type}/{이슈번호}-{요약}`이다.
tomo 에서 좋다고 보기 어려운 것은 frontend `ci.yml` 이 `echo` 한 줄이라 프로필 README 의 검사 설명과 다르고, 필수 상태 검사 룰이 없고, 릴리스와 태그가 0이라는 점이다.
today-it 은 같은 틀에서 나왔지만 규칙이 저장소마다 다르다. frontend 는 소문자 type 12종에 브랜치에 이슈 번호가 없고, backend 는 tomo 와 같은 9종에 이슈 번호가 있다.
NosLog 의 외부 실적은 기여자 1명(1,390커밋), PR 82개 중 78개가 소유자이고 4개가 Dependabot 이다. 이슈 50개는 모두 소유자가 열었다.

한계: 조직 프로젝트(보드)는 토큰 권한과 로그인 벽으로 두 조직 모두 못 읽었다. 병합 방식 설정은 API 가 null 이라 룰셋 값으로만 읽었다. 룰셋 우회 대상은 권한 때문에 숨겨졌을 수 있다. 보고서 장부 51줄 중 48줄을 직접 열어 일치를 확인했고 3줄(tomo 프로필 README 문장, 이슈 본문 준수, NosLog 결정 기록 줄 번호)은 대조하지 못했다.

## 2. 소규모 1인 개발과 커뮤니티 기여 저장소 52곳

열람일 2026-12-16. 대형 프레임워크 9곳, 셀프호스팅 웹앱 10곳, 게임과 리듬게임 기록 서비스 14곳, 한국 저장소 10곳, 1인에서 소수 운영 9곳이다. 공식 가이드 20건과 실패 사례 8건을 함께 읽었다. 분모는 따로 적지 않으면 52곳이다. 3곳 안팎은 근거 약함이다.

| 항목                        | 곳 수                                                                                                                                        |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 이슈 폼                     | yml 폼 29, 마크다운 템플릿만 7, 없음 16                                                                                                      |
| 빈 이슈 차단                | 21(config.yml 을 연 27곳 중). config.yml 문의 링크가 있는 곳 24                                                                              |
| PR 템플릿                   | 27                                                                                                                                           |
| CONTRIBUTING                | 파일 있음 36(그중 외부 문서로 가는 한 줄 3곳), 다른 경로의 안내 3, 없음 13                                                                   |
| CODE_OF_CONDUCT             | 14. 판은 Contributor Covenant 2.1 이 4곳, 2.0 이 2곳, 1.4 가 4곳이다. 게임 기록 서비스 14곳 중에는 0곳이다                                   |
| SECURITY.md                 | 25                                                                                                                                           |
| SUPPORT.md                  | 1(astro 조직 기본 파일). 근거 약함                                                                                                           |
| 라벨 접두어 체계            | 17곳 안팎. 라벨 총수는 4개(seed-design)에서 101개(astro)까지, 10개 안팎의 기본 세트 중심이 약 10곳                                           |
| Discussions                 | 켬 30, 끔 22                                                                                                                                 |
| 스테일 봇                   | 11. 닫기 기준은 2일에서 90일까지 갈린다                                                                                                      |
| 환영 봇                     | 4. 근거 약함                                                                                                                                 |
| 기본 브랜치                 | main 25, master 18, dev 4, 나머지 5                                                                                                          |
| 장기 브랜치(dev 류)         | 14곳(4절의 브랜치 이름으로 센 값. 칸 설명으로 센 앞선 집계는 12곳 안팎). umami 는 PR 대상이 `dev`이고 YARG 는 master 로 온 PR 을 받지 않는다 |
| Conventional Commits        | 문서나 최근 이력으로 쓰는 곳 23. PR 제목 검사 워크플로 6                                                                                     |
| 릴리스 노트에서 작성자 멘션 | 자동 노트를 쓰는 곳은 모두 멘션한다. 별도 인정 방식은 all-contributors 1, 신뢰 명단 1(karakeep), 후원자 명단 1(vue)                          |
| 다국어 문서                 | README 번역 파일이 있는 곳 4(immich 21개 · es-toolkit 4개 · DmNote 3개 · slash 2개). 게임 기록 서비스는 대부분 영어나 중국어 한 언어         |
| AI 생성 이슈 · PR 대응      | 정책이 문서나 자동화로 있는 곳 19                                                                                                            |
| 자동 의존성 PR 도구         | Dependabot 14, Renovate 8, 없음 26                                                                                                           |

AI 대응 19곳의 형태는 CONTRIBUTING 절, 별도 `AI_POLICY.md`(ripgrep · TanStack), 이슈 폼 필수 칸(caddy · paperless), 자동 닫기(immich · paperless · homepage), 차단 명단(karakeep)이다. PR 이나 이슈 양식에 AI 사용 공개 칸이 있는 곳은 5곳(근거 약함)이다.
실패 사례는 직접 열어 확인한 것이 다음과 같다. curl 은 LLM 이 쓴 취약점 신고가 늘어 확정률이 15% 이상에서 5% 미만으로 떨어져 버그 바운티를 끝냈다. tldraw 는 AI 생성 PR 증가로 2026-01-15 에 외부 PR 을 자동으로 닫겠다고 선언했다. es-toolkit(한국 회사 저장소)은 사람이 쓰지 않은 이슈와 PR 설명을 자세한 리뷰 없이 닫는다고 CONTRIBUTING 에 적었다. pocketbase 는 최근 이슈 100개가 모두 잠겨 있고 PR 을 닫아 둔 상태이며 2026-10-26 에 저장소가 GitHub 밖으로 옮겼다는 공지가 있다. uptime-kuma 는 `ai-slop` 라벨이 79건이다.
「템플릿이 너무 많거나 길어서 문제였다」 는 유지보수자 본인의 글은 찾지 못했다.

한계: 클래식 브랜치 보호, 공개 프로젝트 보드 내용, 비공개 취약점 신고 켜짐 여부(32곳 중 true 13, 나머지 20곳은 미확인)는 읽기 권한으로 못 봤다. 표본은 활동이 많은 저장소 위주라 조용한 저장소의 셋팅을 대표하지 못한다. 한국어 저장소 중 외부 기여가 활발한 1인 개발 저장소는 근거를 못 찾았다(한국 10곳은 대부분 회사나 조직 소유). 곳 수 중 칸 설명을 읽고 센 값(PR 템플릿 설명형 비율, 라벨 접두어, 병합 방식 추정)은 정확도를 보증하지 않는다. 장부 297줄 중 약 80건을 직접 열어 4건을 고쳤다(immich README 번역 22개를 21개로, YARG 워크플로 수 5개, CHAOSS 사이트 열림, homepage 잠긴 이슈 4건).

## 3. 외부(포크) PR 의 CI

`ci.yml` 은 `push`(main · dev)와 수동 실행만 쓰고 `pull_request` 를 쓰지 않는다. 이유는 같은 커밋을 두 번 돌리지 않고, PR 이벤트에서 잡을 건너뛴 체크가 실패한 푸시 결과를 가리기 때문이다. `main` 룰셋은 필수 체크 `ci-ok` 를 요구한다.
공식 문서에서 확인한 것: 포크 PR 의 토큰은 읽기 전용이고 시크릿이 넘어오지 않는다. 필수 체크는 `push` · `pull_request` 등이 올린 체크만 채우고, `workflow_dispatch` 로 돈 잡의 체크는 PR 체크 칸에 안 나와 룰셋 필수 체크를 못 채운다. 문서에 「포크 PR 인데 워크플로가 push 로만 돈다」 를 직접 쓴 문장은 없다. 그래서 NosLog 포크 PR 에서 `ci-ok` 가 올라오지 않을 것이라는 말은 추정이고, 병합 칸에 표시되는 문구는 시험으로만 확정된다.
트리거 파일을 직접 연 10곳 중 PR 검사를 `push` 와 `pull_request` 로 병행하는 곳이 8곳, `pull_request` 만 쓰는 곳이 2곳, `push` 만 쓰는 곳이 0곳이다. 필수 상태 검사가 걸린 5곳은 모두 `pull_request` 를 쓴다. `pull_request_target` 로 CI 를 돌리는 곳은 0곳이다(PR 템플릿 검사에 쓰는 immich 1곳뿐).
이 조사는 포크 PR 시험까지 가지 못했다. 보조 계정이 없어 시험은 보류다.

한계: 트리거를 열지 않은 곳이 PR 검사 워크플로가 이름으로 확인된 45곳 중 35곳이다. 같은 이름 `ci-ok` 를 두 실행이 올릴 때 병합 칸이 어느 쪽을 보는지, 승인 정책의 다른 두 값, 룰셋 우회를 둘 때의 포크 PR 병합은 확인하지 못했다. 장부 58줄 중 21줄만 직접 대조했다.

## 4. 브랜치 전략과 긴급 수정

### tomo 방식

tomo 5곳은 같은 문서로 `{type}/{이슈번호}-{요약}` 브랜치를 쓰고 기본 브랜치는 develop 이다. tomo 의 이슈 없는 작은 수정(docs · chore)은 근거가 없다. 브랜치 규칙이 이슈 번호 형태 하나뿐이고 이슈 폼 9종에 docs 와 chore 가 있으며 빈 이슈를 막는다. 최근 PR 20건(frontend 10 · backend 10)은 모두 이슈를 연결했다. 「hotfix」 · 「긴급」 은 tomo 문서에 0건이다.

### 긴급 수정이 나가는 길 (직접 연 85곳)

앞선 52곳과 표본 밖 33곳이다. 「긴급」 여부는 판정하지 못했고 최근 패치 릴리스를 대리 지표로 썼다. 한 곳이 여러 방식을 쓰면 각각 센다.

| 방식                                   | 곳 수                              |
| -------------------------------------- | ---------------------------------- |
| 기본 브랜치에 바로 고쳐 새 패치 릴리스 | 42                                 |
| dev 에서 고쳐 dev 에서 main 으로 올림  | 16                                 |
| main 에서 따서 병합한 뒤 dev 로 되돌림 | 확실 1(Dokploy), 흔적 3. 근거 약함 |
| 릴리스나 유지 브랜치에 cherry-pick     | 27(모두 여러 버전 줄을 지원)       |
| 롤백이나 revert 뒤 나중에 고침         | 6                                  |
| 기능 플래그나 설정으로 끔              | 1(Grafana). 근거 약함              |
| 기타(비공개 포크 보안 병합 등)         | 7                                  |

미확인은 6곳이고 열리지 않은 4곳(리듬게임 서버 저장소 포함)은 85곳에서 뺐다. 공식 문서 16건을 읽었고 Atlassian Gitflow 는 hotfix 를 main 에서 따서 main 과 develop 양쪽에 병합한다고 쓴다. GitHub flow 문서에는 hotfix 라는 말이 없다. NosLog 의 실제 선례는 PR #130(v3.0.0 배포 뒤 긴급 수정)이 `dev`에서 `main`으로 간 11커밋이다.
NosLog 규칙과 부딪치는 점은 다음과 같다. main 에서 따는 방식은 `ci.yml` 이 새 브랜치 head 커밋에 `ci-ok` 를 올리지 않고, 작업 브랜치 PR 은 `dev`로 보낸다는 규칙과 다르다. 릴리스 브랜치 방식은 NosLog 에 유지 브랜치가 없고 룰셋이 기본 브랜치에만 걸려 있다.
한계: 제목에 hotfix 가 든 PR 만 검색했고 각 저장소의 hotfix 절은 일부만 열었다. 하위 보고의 next.js · node PR 두 건이 병합되지 않은 PR 이라 증거에서 뺐다. 그 밖에 5건을 고쳤다.

## 5. AI 코드 리뷰 도구

tomo-project 는 Sourcery 를 쓴다. 저장소 5곳 모두 설정 파일이 없고(0/5) 설정은 대시보드에 있다. backend 는 PR 34건 중 30건, frontend 는 18건 중 15건에서 `sourcery-ai[bot]` 흔적이 있다. 프로필 README 가 이를 안내한다.
공식 확인: 공개 저장소는 무료이고 월 10,000줄 한도다. 한도를 넘으면 리뷰를 건너뛰며 병합을 막지 않는다. 개인 계정에 설치할 수 있다. diff 와 코드 문맥을 OpenAI 와 Anthropic 에 보내고 리뷰 뒤 코드를 보관하지 않는다. 개인정보 방침은 공급자를 Azure OpenAI 까지 적어 문서와 다르다. 약관에 서비스를 예고 없이 바꾸거나 중단할 수 있다는 조항이 있다. 기본 언어는 영어다.
표본 52곳 중 새로 연 15곳에서 Sourcery 봇은 0곳, CodeRabbit 은 3곳, Copilot 리뷰 봇은 2곳이고 PR 최근 20건에 AI 리뷰 봇 댓글이 없는 곳이 9곳이다. 근거 약함.
NosLog 문구 규칙과 부딪칠 수 있는 점은 봇 댓글의 이모지 접두어와 영어 상투 표현, 요청 밖 개선 제안, GitHub App 의 쓰기 권한과 제안 적용 기능이다. Sourcery 가 `AGENTS.md` 의 임포트를 따라가는지와 한국어 지원 목록(로그인 필요)은 미확인이다. CodeRabbit 과 Copilot 의 가격 · 약관은 열지 않았다. 장부 22줄 중 14줄을 직접 대조했다.
2026-12-21 사용자가 도입으로 최종 결정했다. 결정은 [Sourcery 를 도입한다](../decisions/2026-12-21-github-sourcery-adopt.md).

## 6. 점검 안내를 재배포 없이 바꾸는 방법

지금은 환경변수 `MAINTENANCE_MODE` 를 `proxy.ts` 가 요청마다 읽고, 값을 바꾸면 새 배포가 필요하다(Vercel 문서가 직접 밝힌다). 점검 중 DB 연결은 프로세스 시작 값으로 읽기 전용이 고정되어 점검을 재배포 없이 켜려면 이 전환도 풀어야 한다. 배포 한 번의 소요 시간은 리포와 공식 문서 어디에도 수치가 없어 미확인이다.
선택지는 여섯 갈래다. 설정 저장소(Vercel Global Config), KV 나 Redis, 이미 쓰는 Postgres 의 설정 행, 피처 플래그 서비스, CDN이나 프록시 앞단 규칙, 원격 JSON 이나 정적 파일이다. 자체 서버(Lightsail + Kamal)로 옮기면 `kamal app maintenance` 가 더해진다.
표본은 실제 서비스 36곳(상태 페이지 18 · 한국 게임과 웹 확인 4 · 리듬게임 2 · 오픈소스 점검 모드 10 · 호스팅 신규 2)과 공식 문서와 가격 페이지 약 60곳이다. 상태 페이지 서비스 6곳은 따로 센다. 근거 약함은 한국 게임과 웹 4곳, 리듬게임 기록 2곳, 호스팅 점검 전용 기능 2곳이다. 한국 대형 서비스 다수는 공지 주소가 막혀 점검 글을 못 읽었다.
사용자는 Postgres 설정 행과 짧은 캐시 방식을 골랐고 2026-12-18 에 구현했다. 결정은 [점검 상태를 DB 설정 행으로 읽는다](../decisions/2026-12-18-maintenance-state-db.md).

## 7. 기여 조건 문구

열람일 2026-12-18. 라이선스 파일이 없는 NosLog 가 외부 PR 에 붙일 문구를 정하려고 조사했다. 법률 자문이 아니고 법률 효력은 판단하지 않았다. 앞선 표본 52곳(모두 라이선스 있음)과 표본 밖 40곳을 합해 92곳이다. 표본 밖 40곳은 검색으로 모은 소스 공개 저장소라 무작위 표본이 아니다. 공식 문서 11건을 읽었다.

| 방식                                                          | 52곳 | 표본 밖 40곳   | 합 92곳         |
| ------------------------------------------------------------- | ---- | -------------- | --------------- |
| 문구 없음                                                     | 40   | 25             | 65              |
| 프로젝트와 같은 라이선스로 낸다고 적음                        | 9    | 2              | 11              |
| CLA(서명, 봇, 제출 시 동의 간주)                              | 2    | 8              | 10              |
| DCO(`Signed-off-by`)                                          | 0    | 0              | 0               |
| 저작권은 기여자가 유지하고 소유자에게 사용 권한을 줌          | 0    | 3(CLA 와 겹침) | 3               |
| 프로젝트 라이선스와 다른 허용형(MIT · 0BSD)으로 받음          | 0    | 3              | 3. 근거 약함    |
| 권리 확인만(마) · 권리 확인과 배포 동의(사) · 저작권 양도(아) | 마 1 | 사 1 · 아 1    | 각 1. 근거 약함 |

LICENSE 파일이 없는 저장소 10곳은 모두 기여 조건 문구가 없다. 그중 4곳은 README 에 라이선스를 적었고 6곳은 어디에도 라이선스가 보이지 않는다. 「LICENSE 없음에 문구 있음」 선례는 이 조사에서 0곳이고, 이는 근거 약함이 아니라 못 찾은 것이다. 소스 공개와 상용을 병행하는 30곳은 문구 없음 15, CLA 계열 8, 다른 허용형 3, 같은 라이선스 2, 권리 확인 1, 양도 1이다(겹침 있음). 저작권 유지형 3곳은 thingsboard · Notifuse · geopulse 이고 모두 라이선스가 있는 상용 병행 저장소다.
공식 문서는 라이선스나 계약이 없으면 기여는 작성자가 소유한다고 쓰고(opensource.guide), 라이선스가 없는 프로젝트가 기여를 받으려면 기여자 계약을 알아보라고 권한다(choosealicense). GitHub 약관 D.6 의 「같은 조건으로 라이선스한다」 는 라이선스 고지가 있는 저장소에만 적용된다. 라이선스 없는 저장소에서 DCO 나 한 줄 문구가 효력을 갖는지는 어느 문서에도 없다.

검토한 후보는 셋이다. 후보 1은 저작권은 기여자에게 두고 NosLog 에 영구 · 무상 · 취소 불가의 사용 · 수정 · 배포 권한을 주는 문구로, 같은 틀이 3곳이다. 후보 2는 쓸 권리가 있음을 확인하고 NosLog 사용에 동의하는 가장 짧은 문구로, 같은 틀이 사 1곳이다. 후보 3은 기여물을 MIT 나 0BSD 로 제공하는 문구로, 선례 3곳이 모두 프로젝트 라이선스가 있다. 사용자는 후보 1에 재라이선스 문장을 더한 것을 골랐고 확정 문구는 [기여 안내 문서 결정](../decisions/2026-12-17-github-contribution-docs.md)에 있다.

한계: 더 찾으려면 코드 검색이 필요했으나 공유 한도에 걸렸다. 「All rights reserved」 LICENSE 를 가진 저장소는 못 찾았다. 표본 밖 외부 PR 수는 `author_association` 값 기준이라 직원이 섞였을 수 있고 3곳만 다시 세었다. react 의 CLA 본문과 Google · Microsoft CLA 본문, Linux Foundation DCO 설명(404 · 403)은 열지 못했다. 곳 수가 3곳 안팎인 방식은 근거 약함이다.

## 8. Discord 포럼 피드백과 GitHub 이슈 연결

2026-12-21 조사와 2026-12-22 확인이다. 읽기 전용이고 Discord 서버 가입, 봇 생성, 앱 설치를 하지 않았다. 그래서 Discord 쪽 실제 화면은 모든 곳에서 미확인이다. 비교 판은 <https://claude.ai/artifact/Trkbhat5maeqJkMsienJUJ> 이다. 2026-12-24 첫 검수에서 불통과했고, 걸린 곳을 고친 버전(1798061361-bb6c)이 같은 날 재검수를 통과했다. 사용자는 2026-12-24 에 「가. 연동 없이 손으로 옮김」 을 골랐다([결정](../decisions/2026-12-24-discord-feedback-manual.md)).
캡처와 조사 원문(`F/`)은 `~/noslog-research/2026-12-22-discord-feedback/` 에 있다. 아래 저장소 이름은 `https://github.com/<이름>` 이다.

### 저장소 45곳의 연결 방식 (2026-12-21)

저장소 파일(`config.yml`, CONTRIBUTING, SUPPORT, README, 워크플로)을 읽었다. `gh search code` 순서와 앞선 표본에서 고른 곳이라 무작위 표본이 아니다.

| 방식                            | 곳 수 | 저장소                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Discord 를 안내만 함            | 24    | 리듬게임: etternagame/etterna · Quaver/Quaver · YARC-Official/YARG · ppy/osu · BeatLeader/beatleader-website · ppy/osu-web. 게임: Anuken/Mindustry · OpenRCT2/OpenRCT2 · PrismLauncher/PrismLauncher. 도구: TanStack/query · remix-run/react-router · sveltejs/svelte · vitejs/vite · vuejs/core · withastro/astro · immich-app/immich · strapi/strapi · prisma/prisma · Vendicated/Vencord · gethomepage/homepage · discordjs/discord.js · mealie-recipes/mealie · karakeep-app/karakeep · Kareadita/Kavita |
| 포럼 글을 이슈로 자동 생성      | 2     | rusty-key/spoken-wow · freefrank/LostOdysseyRecomp                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 이슈를 Discord 포럼 글로 만듦   | 4     | AU-Avengers/TOU-Mira(포럼 여부 미확인) · rocketride-org/rocketride-server · tharunbirla/LibreCuts · MrJackSpade/SuperMetroidDecomp                                                                                                                                                                                                                                                                                                                                                                           |
| 이슈를 Discord 일반 채널로 알림 | 6     | Macro-Deck-App/Macro-Deck · nocodb/nocodb · concrete-utopia/utopia · sofa-framework/sofa · unclecode/crawl4ai · bmad-code-org/BMAD-METHOD                                                                                                                                                                                                                                                                                                                                                                    |
| 기타(자동 닫기와 안내, PR 알림) | 4     | actualbudget/actual · facebook/react · jestjs/jest · WeakAuras/WeakAuras2                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 미확인(Discord 안내를 못 찾음)  | 5     | stepmania/stepmania · zkldi/Tachi · FunkinCrew/Funkin · beatmaps-io/beatsaver-main · DmNote-App/DmNote                                                                                                                                                                                                                                                                                                                                                                                                       |

리듬게임 11곳은 안내만 6곳, 미확인 5곳이고 자동 연결은 0곳이다. 손으로 옮기는 일은 저장소 파일에 남지 않는다. 이슈 본문에서 확인한 곳은 ppy/osu 1곳이다. `repo:ppy/osu is:issue "reported on discord"` 검색 11건 중 7건을 Collaborator 나 Member 가 열었고, [#24274](https://github.com/ppy/osu/issues/24274) 는 「Originally reported on discord. Opening as issue」 라고 적었다(2026-12-22).

### 포럼 글을 이슈로 옮기는 두 곳의 동작 (2026-12-22, spoken-wow 는 12-24 갱신)

| 항목         | freefrank/LostOdysseyRecomp                                                            | rusty-key/spoken-wow                                                                             |
| ------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 별, 라이선스 | 1,117, GPL-3.0                                                                         | 151, MIT                                                                                         |
| 방식         | 15분 예약 워크플로와 Python 453줄                                                      | 상시 Node 봇(pm2)과 이슈 닫힘 워크플로                                                           |
| 옮기는 것    | 새 글은 이슈, 답글은 댓글. GitHub 댓글은 안 감                                         | 새 글, 운영자가 벌레 이모지를 단 메시지(직전 4개 포함), 첨부 파일. 답글은 안 옮김                |
| 결과 알림    | 닫힘과 `Solved` 태그를 양쪽으로 맞춤. 알림 글 없음                                     | 닫힘 때 `Fixed` 나 `Not planned` 태그와 안내 글. 닫기 직전 10분 안의 메인테이너 댓글 하나를 인용 |
| 중복 방지    | 이슈 본문의 숨은 표시(글 id)와 `discord` 라벨                                          | `from-discord` 라벨 이슈의 링크와 봇의 답글                                                      |
| 비밀값       | `DISCORD_BOT_TOKEN`                                                                    | 봇 토큰(서버와 저장소 시크릿), `issues: write` 토큰(첨부를 올리려면 push 권한 필요)              |
| 봇 권한      | Message Content 인텐트, 채널 보기, 기록 읽기, Manage Threads                           | Message Content · Server Members 인텐트, 채널 보기, 보내기, 기록 읽기, Manage Threads            |
| 서버         | 없음                                                                                   | 있음(웹과 같은 droplet)                                                                          |
| 파일         | `.github/workflows/discord-discussions-sync.yml`, `tools/discord_sync/discord_sync.py` | `scripts/lib/forum-issues.mjs`, `apps/brann/`, `.github/workflows/forum-issues.yaml`             |
| 이슈 예      | [#559](https://github.com/freefrank/LostOdysseyRecomp/issues/559)                      | [#1708](https://github.com/rusty-key/spoken-wow/issues/1708)                                     |

spoken-wow 의 첨부 복사와 댓글 인용은 2026-12-22~23 에 들어갔다(`28195db`, `153dcd6`, `3e8df92`). LostOdyssey 는 보관된 글을 포럼마다 최근 50개까지만 읽는다.

지연은 공개 API 의 실행 시각, 이슈 생성 시각, 이슈에 남은 Discord 글 시각으로 계산했다.

| 저장소와 기간          | 예약 실행 간격(중앙, 최근 100회)    | 글에서 이슈까지(중앙)              |
| ---------------------- | ----------------------------------- | ---------------------------------- |
| LostOdyssey, 15분 예약 | 7시간 45분(11-16~12-21, 2:47~26:15) | 2시간 55분(11건, 1:00~9:44)        |
| spoken-wow, 15분 예약  | 4시간 18분(10-31~11-17, 0:10~10:37) | 약 2시간 13분(11-08~11-17 의 18건) |
| spoken-wow, 상시 봇    | 해당 없음                           | 7초(11-20 이후 44건 모두 1분 안)   |

spoken-wow 15분 예약 기간에서 10-20~11-03 의 5건(1분 미만~4시간 52분)과 17시간 넘게 걸린 11-05~11-07 의 9건(이유 미확인)은 뺐다.

### 도구 후보 19곳 (2026-12-21, 실제로 쓰는 곳은 확인하지 못함)

| 저장소                                     | 방식과 닫힘이 포럼에 돌아오는지                 | 별 · 라이선스 · 마지막 푸시               |
| ------------------------------------------ | ----------------------------------------------- | ----------------------------------------- |
| JordiMa/discord-forum-issues-bot           | 상시 봇, 태그는 안 바뀜                         | 1 · MIT · 2026-07-05                      |
| Sillhouette/discord-github-sync-bot        | 상시 봇, 보관으로 반영                          | 2 · 불명 · 2026-03-20                     |
| cryptiklemur/discord-github-bridge         | 상시 봇, 라벨 변경이 태그로, 닫으면 보관과 잠금 | 1 · 없음 · 2025-07-11                     |
| Yarden-zamir/Discord-Github-Bridge         | 상시 봇, 닫으면 closed 태그                     | 1 · GPL-3.0 · 2026-12-08                  |
| autoplus-gg/forum-relay                    | 상시 봇, 라벨과 태그 동기화                     | 1 · Apache-2.0 · 2026-08-30               |
| RPGM-Tools/discord-github-sync             | 상시 봇, 카테고리 태그만                        | 0 · MIT · 2026-12-04                      |
| holmityd/GitHub-Issues-Discord-Threads-Bot | 상시 봇, 태그 안 바뀜                           | 68 · 없음 · 2024-07-16                    |
| anegostudios/VintagestoryBugBot            | 운영자가 우클릭으로 올림, 단방향                | 0 · 없음 · 2023-07-06, 보관됨             |
| voidrender/triage                          | 상시 봇, 단방향                                 | 0 · MIT · 2026-12-09                      |
| CodyBontecou/isobot                        | 특정 서비스용 봇                                | 1 · 없음 · 2026-12-21                     |
| EndBug/discuss-on-discord                  | Actions, 방향이 이슈에서 Discord                | 8 · MIT · 2026-12-16                      |
| DaDragonDen/issues-sync                    | Actions, 태그 미확인                            | 0 · GPL-3.0 · 2025-01-04                  |
| lkkuma/discord-forum-channel-issues        | Actions 웹훅, 문서 두 줄                        | 0 · MIT · 2022-09-24                      |
| merlinfuchs/dissue                         | 상시 서버, 작업 중                              | 1 · MIT · 2023-05-15                      |
| tcgdex/github-discord-sync                 | 상시 봇, 대상이 Discussions                     | 3 · 없음 · 2025-05-24                     |
| Zapier · Pipedream · n8n 과 Make           | 외부 서비스, 태그를 바꾸는 동작을 못 봄         | Zapier 유료 월 $19.99 부터, 나머지 미확인 |
| GitHub 마켓플레이스 Discord 앱 4곳         | 포럼에서 이슈로 가는 기능 없음                  | 무료 요금제 표기                          |

### 공식 문서와 요금

- 필수 태그, 관리자만 붙이는 태그, 안내 글(4096자)은 채널 관리 권한만으로 되고 봇이 필요 없다. 이미 있는 글의 태그를 바꾸려면 봇 토큰의 `PATCH /channels/{thread_id}` 가 필요하다(Discord DevDocs `channel.mdx`, 2026-12-16).
- Message Content 는 특권 인텐트다. 사용자 1만 명 미만 앱은 개발자 포털에서 켜기만 하고 넘으면 심사를 받는다([특권 인텐트](https://docs.discord.com/developers/events/gateway#privileged-intents), 2026-12-22).
- `schedule` 은 부하 때 늦어지고 일부가 버려질 수 있다. 공개 저장소는 60일간 활동이 없으면 예약 워크플로가 꺼진다([GitHub 문서](https://github.com/github/docs/blob/main/content/actions/reference/workflows-and-actions/events-that-trigger-workflows.md), 2026-12-22).
- 공개 저장소의 표준 러너는 무료다. Lightsail 은 공인 IPv4 를 포함하면 0.5GB 월 $5, 2GB 월 $12, IPv6 전용은 512MB 월 $3.50 이다(12-24). `api.github.com` 과 `discord.com` 에 IPv6 주소가 없어(2026-12-24 DNS 조회) IPv6 전용 서버는 봇에 그대로 쓸 수 없다. DigitalOcean 최소는 월 $4 다([Lightsail](https://aws.amazon.com/lightsail/pricing/) · [DigitalOcean](https://www.digitalocean.com/pricing/droplets), 2026-12-22).
- 봇이 채널의 메시지를 읽으려면 `VIEW_CHANNEL` 과 `READ_MESSAGE_HISTORY` 가 필요하다([메시지 API](https://docs.discord.com/developers/resources/message), 2026-12-24).
- GitHub 에서 Discord 로 알리는 길은 `/github` 웹훅, Actions 의 직접 호출, 공개 Action 세 가지다. tomo-project 2곳은 `sarisia/actions-status-discord`, today-it backend 는 직접 호출을 쓴다. 근거 약함.

미확인: Discord 서버 안의 구조, 닫은 뒤 태그가 붙기까지 걸리는 시간, 상시 봇을 NosLog 서버에 함께 올릴 때의 메모리, 유저 글을 공개 이슈에 복사하는 일을 개인정보 처리방침에 넣어야 하는지.
