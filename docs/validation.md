# StayScope 검증 기록

> 아래 수치는 원본 데이터(SSAFY 제공, 미포함) 기준 결과이며, 저장소의 샘플 데이터로는 같은 값이 나오지 않습니다.

실행일 **2026-12-04**, Node.js **24.22.3**, npm **11.19.1**, Vite **6.2.4**, Playwright **1.62.1**. Windows의 브라우저 검증에는 Edge **158.0.4370.45**와 Chrome **158.0.8127.38**을 사용했습니다. `PASS`는 실행 결과를 확인한 항목입니다. `BLOCKED`는 외부 조건이 필요한 항목, `NOT RUN`은 해당 모드의 실행을 하지 않은 항목입니다.

## 실제 실행과 데이터

| 항목 | 환경·버전 | 재현 명령·조작 | 예상 | 실제 | 상태 | 증거 경로 |
|---|---|---|---|---|---|---|
| 잠금 파일 설치 | Node 24.22.3 · npm 11.19.1 | 앱 루트에서 `npm ci --no-audit --no-fund` | 고정 의존성 설치 | 잠금 파일 기준 패키지 63개 설치 | PASS | [lockfile](../package-lock.json) |
| JSONL 원본 보존 | Node 24.22.3 | `npm test`, 원본과 공개 파일의 SHA-256 대조 | `51a5890c…eec107` | 같은 해시와 10,000행. Git 줄바꿈 속성에서 JSONL 변환 제외 | PASS | [데이터 테스트](../test/data.test.js), [바이트 보존 설정](../.gitattributes) |
| 파싱과 품질 | Node 24.22.3 | `npm test` | BOM·CRLF·오류 행 건너뜀, 0과 결측 구분, 비율 1 초과 유지, 안정 ID | 모든 계약 검사를 통과. 원본 JSON 오류·완전 중복 0, IQR 검토 0/46/660/289 | PASS | [데이터 테스트](../test/data.test.js) |
| 계산 오라클 | Node 24.22.3 | `npm test` | 샘플 수, 중앙값, r 오차 1e-6 이내 | 전체·호텔·리조트·에어비앤비·서울·경기 6개 조건 일치. 마지막 구간의 최댓값과 상수열 Pearson 검증 | PASS | [데이터 테스트](../test/data.test.js), [실측 요약](../README.md#b-시각화-설계-의도와-해석) |
| 빌드와 키 표식 | Vite 6.2.4 | 가짜 `GMS_KEY`로 `npm run build -- --sourcemap` 후 `dist` 전체 검색 | 클라이언트 JS·CSS·소스맵에 표식 0건 | 클라이언트 산출물과 소스맵에서 표식 0건 | PASS | [Vite 설정](../vite.config.js), [서버 어댑터](../server/gms.js) |
| 정상 빌드 | Vite 6.2.4 | 키 미설정 상태에서 `npm run build` | 정적 산출물 생성 | 빌드 성공. 지연 로드되는 대시보드 번들의 크기가 Vite 기본 500kB 경고 기준을 넘음 | PASS | [빌드 설정](../vite.config.js) |
| Git 환경변수 처리 | Git | `git check-ignore -- .env .env.local .env.production`, `git ls-files -- .env.example` | 실제 env 무시, 예시 포함 | 세 파일이 무시되고 기존 `.env.example`은 추적 중 | PASS | [ignore 규칙](../.gitignore), [env 예시](../.env.example) |
| 런타임 프록시 | Node 24.22.3 · Vite dev/preview | 키 없이 `/gms/status`, 모의 모드에서 고정 POST | 키 미설정 표시와 모의 응답 분리 | dev 키 없음은 `{available:false,mode:"disabled"}`. preview 모의 상태와 응답 및 글 작성 직링크 HTTP 200 확인 | PASS | [통합 테스트](../test/integrations.test.js), [Vite 설정](../vite.config.js) |

## 브라우저

| 항목 | 환경·버전 | 재현 명령·조작 | 예상 | 실제 | 상태 | 증거 경로 |
|---|---|---|---|---|---|---|
| 기본 이동과 목록 | Edge 158 · 1280×900 | 홈 → 항목, 다음, 유형·지역, 강남구 검색 및 가격 오름차순 | 전체 접근, 페이지별 24건, 조건에 맞는 검색 결과 | 전체 10,000건과 417쪽, 5성급 호텔 2,185건, 서울 466건. 페이지 전환·빈 결과·정렬·뒤로/앞으로 이동 확인 | PASS | [01 홈](screenshots/01-home.png), [02 목록](screenshots/02-items-filter.png), [브라우저 검사](../scripts/browser-check.mjs) |
| 상세·글·댓글 | Edge 158 · 1280×900 | 원본 항목 → 글 작성, 빈 제목 검사, 글 등록, 목록, 댓글, 새로고침 | 링크와 저장 상태 유지, 동일 원문 이중 등록 방지 | 상세에서 참조 항목을 연결했고 글·댓글이 새로고침 후 보존. 동일 항목에 중복 등록을 막고 초안을 유지 | PASS | [03 항목](screenshots/03-item-detail.png), [04 작성](screenshots/04-post-write.png), [05 목록](screenshots/05-post-list.png), [06 상세](screenshots/06-post-detail.png) |
| 차트 첨부와 보존 | Edge 158 | 서울 조건 가격 분포를 보관, 글 작성에서 선택·등록, 새로고침 | PNG와 필터·표본·보관 시각 유지 | 754×429 PNG가 작성 화면과 새로고침한 상세에서 열림. 5성급 호텔·서울 466건 확인 | PASS | [04 작성](screenshots/04-post-write.png), [06 상세](screenshots/06-post-detail.png) |
| 오류와 저장 실패 | Edge 158 · 오류 모의 | 알 수 없는 항목·글·경로, JSONL HTML 응답과 재시도, 손상 localStorage 및 용량 오류 | 상태별 화면, 재시도와 원문 보존 | 세 주소 유형 구분, HTML fallback 해제 후 복구, 손상 저장 원본과 작성 중인 본문 보존 | PASS | [브라우저 검사](../scripts/browser-check.mjs) |
| 모바일 폼과 preview | Edge 158 · 390×844, Vite preview | 모바일에서 필터 변경·글 작성·등록, preview에서 상세·대시보드 주소 직접 열기 | 가로 넘침 없음, 글 저장, 10,000건 렌더링 | 모바일 등록 및 대시보드 확인. preview에서 직접 링크, 차트, 키 없음 상태 확인. 최종 브라우저 검사 중 예상 밖의 콘솔 오류 및 Vue 경고 0 | PASS | [13 모바일](screenshots/13-mobile-insights.png), [브라우저 검사](../scripts/browser-check.mjs) |
| 대시보드 조건 동기화 | Chrome 158 · 1440×1000 | `/insights` 전체 → 5성급 호텔 → 서울 → 초기화 | 10,000 → 2,185 → 466 → 10,000 | KPI, 실제 Chart.js 그룹 23 → 14 → 1개, ECharts의 9개 가격 구간과 관계 격자를 집계 결과와 검산 | PASS | [07 전체](screenshots/07-insights-all.png), [08 호텔](screenshots/08-insights-five-star.png), [09 서울](screenshots/09-insights-five-star-seoul.png) |
| 차트 값과 조건 없음 | Chrome 158 | 서울 구간 툴팁, 최소 가격 1,000,000원, 필터 초기화 | 툴팁 n 정확, 빈 결과에서는 의미 없는 축 없음 | 서울 평균 597,418원(n=466), 400,000–500,000원 구간 106건, 관계 격자의 범위와 셀 빈도 확인. 0건일 때 canvas 0개 | PASS | [09 서울](screenshots/09-insights-five-star-seoul.png), [계산 소스](../src/utils/analytics.js) |
| 비교 축과 관계 | Chrome 158 | 전체와 호텔의 ECharts 축 및 r 대조 | 동일한 축과 가격 구간, 필터별 유효 n | X 0–2.5, Y 0–80,000 고정. r = -0.476935793849 → +0.017314310643 → -0.020597965977 | PASS | [07 전체](screenshots/07-insights-all.png), [08 호텔](screenshots/08-insights-five-star.png) |
| 꺼낸 차트의 PNG | Chrome 158 | 서울 조건에서 각 차트 PNG 다운로드 및 브라우저 다시 열기 | 읽을 수 있는 비어 있지 않은 PNG | 막대 854×246, 분포 754×429, 관계 1,123×502. PNG 디코딩과 비백색 픽셀 확인 | PASS | [다운로드 소스](../src/views/InsightsView.vue), [09 서울](screenshots/09-insights-five-star-seoul.png) |
| 모바일 대시보드 | Chrome 158 · 390×844 | 유형·지역 변경, 가로 넘침 확인 | 같은 결과, 화면 너비 안에 배치 | 466건과 동일 집계, scrollWidth 390, 콘솔 오류 0 | PASS | [13 모바일](screenshots/13-mobile-insights.png) |

기본 기능 캡처의 차트와 KPI는 모두 원본 JSONL에서 계산했습니다. 07–09 화면을 캡처한 서버는 별도로 GMS 모의 모드를 켰으며, 14는 실제 모의 요청을 실행한 화면입니다.

### 브라우저 검사 재현

`npm run dev`와 `npm run preview`를 별도 터미널에서 실행합니다. dev와 preview에서 키와 모의 설정을 비워 두고, 앱 루트에서 아래 검사를 실행합니다. 검사 스크립트는 독립 브라우저 컨텍스트를 열고 `docs/screenshots/`의 기본 기능 캡처를 갱신합니다. 이미 설치된 Playwright와 브라우저가 있으면 첫 세 줄을 생략하고 해당 설치 경로를 지정해도 됩니다.

```powershell
$stayscopeTools = Join-Path ([System.IO.Path]::GetTempPath()) 'stayscope-browser-tools'
npm install --prefix $stayscopeTools --no-save playwright@1.62.1
& (Join-Path $stayscopeTools 'node_modules/.bin/playwright.cmd') install chromium
$env:STAYSCOPE_PLAYWRIGHT = Join-Path $stayscopeTools 'node_modules/playwright'
$env:STAYSCOPE_PREVIEW_URL = 'http://127.0.0.1:4173/'
node scripts/browser-check.mjs
```

실행에서는 제공된 Playwright와 설치된 Edge 경로를 환경변수로 지정했습니다. `STAYSCOPE_BROWSER`는 다른 Chromium 실행 파일을 지정할 때 사용합니다.

## 심화 API

| 항목 | 환경·버전 | 재현 명령·조작 | 예상 | 실제 | 상태 | 증거 경로 |
|---|---|---|---|---|---|---|
| API 계약 | Node 24.22.3 | `node --test test/integrations.test.js` | 고정 경로·메서드·스키마·크기, 지연·오류·환율 캐시 | 9개 테스트 통과. 서버 측 헤더만 인증 정보를 포함하고 브라우저에 정제된 오류 반환 | PASS · 모의 | [통합 테스트](../test/integrations.test.js) |
| AI 시각화 | Chrome 158 · GMS success | `GMS_MOCK=success` 서버, 서울 필터, AI 해석 요청 | 집계와 해석 3개 묶음 | 집계 요청 1,764자, 브라우저 인증 헤더 없음. 관찰·해석 가설·다음 확인 표시 | PASS · 모의 | [14 AI 해석](screenshots/14-ai-insights-mock.png) |
| AI 글쓰기 | Chrome 158 · GMS success/delay/error/disabled | `/posts/hs-51a5890c-00001/write`에서 제목·본문 입력 후 AI 글쓰기 제안과 적용 | 명시적 적용 전 원문 유지, 오래된 응답 적용 제한, 실패 시 초안 유지 | 성공 diff와 적용, 지연 중 수정한 초안의 적용 제한, 모의 429, 키 없음의 버튼 비활성 확인 | PASS · 모의 | [10 글쓰기](screenshots/10-ai-writing-mock.png), [통합 테스트](../test/integrations.test.js) |
| API 요청과 개발 모듈 키 검사 | Chrome 158 · 가짜 `GMS_KEY` | 개발 환경의 GMS 클라이언트 모듈·환경 응답, GMS 모의 요청 헤더 검사 | 브라우저에서 키와 Bearer 인증 없음 | 모듈과 응답에서 가짜 표식 0건, 브라우저 GMS 요청의 Authorization 없음 | PASS · 모의 | [클라이언트 API](../src/api/gms.js), [서버 어댑터](../server/gms.js) |
| SSAFY GMS 실제 요청 | 외부 서비스 | 승인과 서버 키가 있을 때 GMS 모의 변수를 비우고 요청 | 공식 upstream 및 모델 응답 | 로컬 모의와 전송 계약까지 검증. 실제 키·외부 요청·비용 사용은 미실행 | NOT RUN · LIVE | [GMS 설정](../.env.example) |
| Frankfurter 오류와 환산 | Chrome 158 · 응답 가로채기 | `/items/hs-51a5890c-00001` → USD 환산 보기 → 모의 503 후 재시도 | 원화 보존, 통화쌍 검증과 참고 환산 | 모의 환율로 583,196원 → USD 437.40, 기준일 2024-02-29. 스키마·방향·캐시·중복은 Node 테스트도 통과 | PASS · 모의 | [11 환율 모의](screenshots/11-currency-mock.png), [통합 테스트](../test/integrations.test.js) |
| Frankfurter 실제 환산 | Chrome 158 · 공개 API | 동일 항목에서 USD 환산 보기, `GET /v2/rate/KRW/USD` | CORS 응답으로 환산 | 200, `Access-Control-Allow-Origin: *`, rate 0.0007553, 기준일 2026-12-04, 화면 583,196원 → USD 440.53 | PASS · LIVE | [12 환율 LIVE](screenshots/12-currency-live.png), [Frankfurter 공식 문서](https://frankfurter.dev/) |

## GitLab 팀 작업 확인

아래 커밋 해시는 이전 SSAFY GitLab 저장소 기준이며, 이 저장소의 이력에는 없습니다.

| 항목 | 환경·버전 | 재현 명령·조작 | 예상 | 실제 | 상태 | 증거 경로 |
|---|---|---|---|---|---|---|
| 기존 팀 작업 확인 | 팀 저장소 Git | `git log --oneline master`, `git status --short --branch` | 기존 프로젝트 반영과 팀 작업 이력 확인 | 프로젝트 통합 커밋 `0f77e188` 이후 README 정리와 회고 변경이 `master`에 머지된 것을 확인 | PASS | [README 협업 기록](../README.md#팀-협업) |
| 브랜치·커밋·팀 GitLab 화면 | GitLab 팀 저장소 | `master`의 Commits 화면 확인 | 팀 커밋과 머지 기록 확인 | 머지 커밋 `9f53c8d`, `ac9b9a0` 및 팀원 커밋 `90eaa3b`, `240d377` 확인 | PASS | |
| 최종 파일 재검증 | Node 24.22.3 · npm 11.19.1 · Vite 6.2.4 · Edge 158 | 팀 저장소 파일의 임시 사본에서 `npm ci --offline --ignore-scripts`, `npm test`, `npm run build` 후 `node scripts/browser-check.mjs` 실행 | 핵심 기능과 저장 상태 재현 | 자동 테스트 14개·빌드 통과. 데스크톱과 390px 모바일에서 필터, 글·댓글, PNG 첨부와 새로고침 유지 확인. Preview 직링크와 콘솔 오류 0건 확인 | PASS | [브라우저 검사](../scripts/browser-check.mjs), [실행 화면](../README.md#실제-실행-화면) |
