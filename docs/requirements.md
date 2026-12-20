# StayScope 요구사항 대응표

> 아래 수치는 원본 데이터(SSAFY 제공, 미포함) 기준 결과이며, 저장소의 샘플 데이터로는 같은 값이 나오지 않습니다.

11회차 프로젝트 요구사항을 기준으로 작성했다. 필수 기능 12개, 선택 3개, 심화 4개, 필수 비기능 요구사항 4개를 다룬다. 댓글 저장은 F1112 범위에 포함했다. 실행 상태와 증거는 [검증 기록](validation.md)에서 확인한다. 캡처 열의 파일명은 `docs/screenshots/` 기준이다.

| ID | 등급 | 구현 위치 | 검증 기준과 증거 | 확인이 필요한 조건 |
|---|---|---|---|---|
| F1101 | 필수 | [README](../README.md), [`preprocess.js`](../src/utils/preprocess.js), [`public/data/`](../public/data/), [`.gitattributes`](../.gitattributes) | `test/data.test.js`의 원본 해시·10,000건·23개 유형·14개 상위 지역·37개 상세 지역 대조 | 데이터 판본을 바꾸면 해시·식별자·검증 기준 갱신 |
| F1102 | 필수 | [`hospitality.js`](../src/api/hospitality.js), [`preprocess.js`](../src/utils/preprocess.js), [`App.vue`](../src/App.vue) | `test/data.test.js`의 BOM·CRLF·깨진 행·결측과 0·중복·이상치 검토, 경로·fallback·재시도 | 실제 오류 화면은 검증 기록 참조 |
| F1103 | 필수 | [`LandingView.vue`](../src/views/LandingView.vue), [`NavBar.vue`](../src/components/NavBar.vue), [`router/index.js`](../src/router/index.js) | `/`에서 항목·대시보드·게시글 이동, `01-home.png` | |
| F1104 | 선택 | [`LandingView.vue`](../src/views/LandingView.vue), [`analytics.js`](../src/utils/analytics.js) | 실제 항목·지역·유형 수와 유형 바로가기, `01-home.png` | |
| F1105 | 필수 | [`ItemsListView.vue`](../src/views/items/ItemsListView.vue), [`ItemCard.vue`](../src/components/items/ItemCard.vue) | 비필터 전체 10,000건과 페이지별 항목, `02-items-filter.png` | |
| F1106 | 필수 | [`ItemsListView.vue`](../src/views/items/ItemsListView.vue), [`analytics.js`](../src/utils/analytics.js) | 정확한 `5성급 호텔`과 `서울` 선택 시 466건, `02-items-filter.png` | |
| F1107 | 선택 | [`ItemsListView.vue`](../src/views/items/ItemsListView.vue), [`analytics.js`](../src/utils/analytics.js) | 이름·상세 지역 검색, 필터·정렬 후 페이지 보정, 결과 없음과 초기화 | |
| F1108 | 필수 | [`ItemDetailView.vue`](../src/views/items/ItemDetailView.vue), [`router/index.js`](../src/router/index.js) | 원본 여섯 필드와 연결 글 작성, 잘못된 항목 ID, `03-item-detail.png` | |
| F1109 | 선택 | [`ItemDetailView.vue`](../src/views/items/ItemDetailView.vue), [`analytics.js`](../src/utils/analytics.js) | 같은 유형의 원 단위 가격 비교와 유효 n, `03-item-detail.png` | |
| F1110 | 필수 | [`PostWriteView.vue`](../src/views/posts/PostWriteView.vue), [`PostForm.vue`](../src/components/posts/PostForm.vue), [`posts.js`](../src/utils/posts.js), [`App.vue`](../src/App.vue) | 참조 항목 카드, 빈값·길이·중복 검사, 저장 성공 후 이동, `04-post-write.png` | |
| F1111 | 필수 | [`PostsListView.vue`](../src/views/posts/PostsListView.vue), [`App.vue`](../src/App.vue) | 목록에 저장 글과 연결 항목·작성 시각 표시, 상세 이동, `05-post-list.png` | |
| F1112 | 필수 | [`PostDetailView.vue`](../src/views/posts/PostDetailView.vue), [`CommentForm.vue`](../src/components/comments/CommentForm.vue), [`posts.js`](../src/utils/posts.js) | 댓글 작성 후 새로고침에서 본문과 댓글 보존, `06-post-detail.png` | 브라우저별 로컬 저장 |
| F1113 | 필수 | [`CategoryCompareChart.vue`](../src/components/charts/CategoryCompareChart.vue), [`analytics.js`](../src/utils/analytics.js) | Chart.js 그룹 평균 가격·항목 수 및 n, 유형 선택 후 지역 비교, `07-insights-all.png`, `08-insights-five-star.png` | |
| F1114 | 필수 | [`TrendChart.vue`](../src/components/charts/TrendChart.vue), [`RelationChart.vue`](../src/components/charts/RelationChart.vue), [`analytics.js`](../src/utils/analytics.js) | ECharts 히스토그램 빈도 합과 구간 경계, 전체 유효 쌍 Pearson r과 격자 건수, `test/data.test.js`, `07-insights-all.png`, `08-insights-five-star.png` | |
| F1115 | 필수 | [`InsightsView.vue`](../src/views/InsightsView.vue), [`analytics.js`](../src/utils/analytics.js) | 전체 10,000 → 5성급 호텔 2,185 → 서울 466 및 초기화, KPI·차트 n과 각 필터 일치, 검증 기록 | |
| F1116 | 심화 | [`InsightsView.vue`](../src/views/InsightsView.vue), [`ChartPanel.vue`](../src/components/charts/ChartPanel.vue), [`App.vue`](../src/App.vue), [`PostWriteView.vue`](../src/views/posts/PostWriteView.vue), [`PostDetailView.vue`](../src/views/posts/PostDetailView.vue) | 실제 차트 PNG 열기, 글 첨부 미리보기·저장·새로고침 확인, `04-post-write.png`, `06-post-detail.png` | 브라우저 저장 공간 제한 |
| F1117 | 심화 | [`InsightsView.vue`](../src/views/InsightsView.vue), [`gms.js`](../src/api/gms.js), [`server/gms.js`](../server/gms.js) | 필터 집계의 모의 분석·실패·지연과 빈 응답, `test/integrations.test.js`, `14-ai-insights-mock.png` | GMS LIVE는 승인 및 키 필요 |
| F1118 | 심화 | [`WritingAssist.vue`](../src/components/posts/WritingAssist.vue), [`PostForm.vue`](../src/components/posts/PostForm.vue), [`gms.js`](../src/api/gms.js) | 모의 수정안의 diff, 명시적 적용과 원문 보존, `10-ai-writing-mock.png` | GMS LIVE는 승인 및 키 필요 |
| F1119 | 심화 | [`CurrencyEstimate.vue`](../src/components/items/CurrencyEstimate.vue), [`exchange.js`](../src/api/exchange.js), [`ItemDetailView.vue`](../src/views/items/ItemDetailView.vue) | KRW→USD 방향·스키마·기준일·캐시와 실패 시 원화 유지, `11-currency-mock.png`, `12-currency-live.png` | |
| NF1101 | 필수 | [README의 협업 기록](../README.md#팀-협업) | 팀 저장소 `master`에서 README 정리·회고 브랜치의 머지 이력을 확인했다. | |
| NF1102 | 필수 | [`.env.example`](../.env.example), [`.gitignore`](../.gitignore), [`vite.config.js`](../vite.config.js), [`server/gms.js`](../server/gms.js) | 서버 키 주입, 브라우저 모듈·요청·빌드에서 가짜 sentinel 배제, env ignore, 검증 기록 | |
| NF1103 | 필수 | [`App.vue`](../src/App.vue), [`components/charts/`](../src/components/charts/), [`analytics.js`](../src/utils/analytics.js) | App 상태의 props·emit 흐름과 차트 공통 설정·래퍼 재사용, 실제 화면 이동 | |
| NF1104 | 필수 | [`ItemsListView.vue`](../src/views/items/ItemsListView.vue), [`analytics.js`](../src/utils/analytics.js), [`EChart.vue`](../src/components/charts/EChart.vue) | 페이지별 렌더링 제한, 막대·분포·관계 집계와 격자 범위 검산, 차트 재진입·리사이즈 | |
