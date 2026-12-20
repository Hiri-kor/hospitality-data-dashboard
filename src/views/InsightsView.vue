<template>
  <section class="insights">
    <header class="page-heading insights-heading">
      <p class="eyebrow">숙박·서비스 데이터</p>
      <h1>데이터 대시보드</h1>
      <p class="muted">전체 표본의 관계가 서비스 유형을 맞춰도 보이는지 비교해 보세요.</p>
    </header>

    <section class="panel filter-panel" aria-label="대시보드 필터">
      <div class="filter-heading">
        <h2>비교 조건</h2>
        <button type="button" class="button button-secondary" @click="resetFilters">필터 초기화</button>
      </div>
      <div class="insight-fields">
        <div class="insight-field">
          <label for="insights-service-type">서비스 유형</label>
          <select id="insights-service-type" v-model="filters.serviceType">
            <option value="">전체 유형</option>
            <option v-for="type in serviceTypes" :key="type" :value="type">{{ type }}</option>
          </select>
        </div>
        <div class="insight-field">
          <label for="insights-region">지역</label>
          <select id="insights-region" v-model="filters.region">
            <option value="">전체 지역</option>
            <option v-for="region in regions" :key="region" :value="region">{{ region }}</option>
          </select>
        </div>
        <div class="insight-field">
          <label for="insights-min-price">최소 가격(원)</label>
          <input id="insights-min-price" v-model="filters.minPrice" type="number" min="0" step="1" inputmode="numeric" placeholder="제한 없음">
        </div>
        <div class="insight-field">
          <label for="insights-max-price">최대 가격(원)</label>
          <input id="insights-max-price" v-model="filters.maxPrice" type="number" min="0" step="1" inputmode="numeric" placeholder="제한 없음">
        </div>
      </div>
      <p v-if="invalidPrice" class="insight-error" role="alert">가격은 0원 이상의 정수로 입력하고 최소 가격은 최대 가격 이하로 설정해 주세요.</p>
      <p v-else class="active-filter" data-testid="active-filter">{{ filterSummary }}</p>
    </section>

    <div class="kpi-grid insight-kpis" aria-label="필터 결과 요약">
      <div class="kpi" data-testid="insights-count" :data-count="stats.count">
        <span>항목 수</span><strong>{{ wholeNumber(stats.count) }}건</strong>
        <small>전체 {{ wholeNumber(baseline.count) }}건 중</small>
      </div>
      <div class="kpi" data-testid="insights-median" :data-value="stats.price.median">
        <span>가격 중앙값</span><strong>{{ won(stats.price.median) }}</strong>
        <small>유효 가격 n = {{ wholeNumber(stats.price.count) }}</small>
      </div>
      <div class="kpi" data-testid="insights-mean" :data-value="stats.price.mean">
        <span>평균 가격</span><strong>{{ won(stats.price.mean) }}</strong>
        <small>유효 가격 n = {{ wholeNumber(stats.price.count) }}</small>
      </div>
      <div class="kpi" data-testid="insights-rating" :data-value="stats.rating.mean">
        <span>평균 평점</span><strong>{{ stats.rating.mean == null ? '정보 없음' : stats.rating.mean.toFixed(2) }}</strong>
        <small>유효 평점 n = {{ wholeNumber(stats.rating.count) }}</small>
      </div>
    </div>

    <p v-if="!stats.count && !invalidPrice" class="empty-state panel zero-result">
      일치하는 항목이 없습니다. 유형이나 지역을 바꾸거나 가격 범위를 넓혀 보세요.
    </p>

    <div class="chart-grid">
      <ChartPanel
        title="분류별 비교"
        library="Chart.js"
        :description="compareDescription"
        test-id="category-chart"
        :count="stats.count"
        :exportable="Boolean(metric === 'count' ? stats.count : stats.price.count)"
        @download="exportChart('category', 'download')"
        @save="exportChart('category', 'save')"
      >
        <div class="metric-picker" role="group" aria-label="비교 지표">
          <button
            v-for="choice in metrics"
            :key="choice.id"
            type="button"
            :aria-pressed="choice.id === metric"
            @click="metric = choice.id"
          >{{ choice.label }}</button>
        </div>
        <CategoryCompareChart ref="category" :groups="groups" :metric="metric" />
      </ChartPanel>

      <ChartPanel
        title="가격 분포"
        library="ECharts"
        :description="`고정 가격 구간별 빈도 · 유효 가격 n = ${wholeNumber(stats.histogram.count)}`"
        test-id="price-chart"
        :count="stats.histogram.count"
        :exportable="Boolean(stats.histogram.count)"
        @download="exportChart('price', 'download')"
        @save="exportChart('price', 'save')"
      >
        <TrendChart ref="price" :histogram="stats.histogram" />
      </ChartPanel>
    </div>

    <ChartPanel
      title="직원 비율과 누적 예약 건수"
      library="ECharts"
      description="같은 축과 격자로 전체 표본과 필터 결과를 비교합니다."
      test-id="relationship-chart"
      :count="stats.relationship.count"
      :exportable="Boolean(stats.relationship.count)"
      @download="exportChart('relation', 'download')"
      @save="exportChart('relation', 'save')"
    >
      <div class="relation-body">
        <div class="plot-frame">
          <RelationChart ref="relation" :relationship="stats.relationship" :max-cell-count="maxCellCount" />
        </div>
        <aside class="relation-summary" data-testid="relationship-summary" :data-r="stats.relationship.r">
          <span class="relation-label">현재 조건 Pearson r</span>
          <strong class="relation-value">{{ signedCorrelation(stats.relationship.r) }}</strong>
          <span>유효 쌍 n = {{ wholeNumber(stats.relationship.count) }}</span>
          <div class="relationship-baseline">
            <span>전체 표본 r <strong>{{ signedCorrelation(baseline.relationship.r) }}</strong></span>
            <span>n = {{ wholeNumber(baseline.relationship.count) }}</span>
          </div>
          <p v-if="stats.relationship.count > 0 && stats.relationship.count < 100">
            유효한 쌍이 {{ wholeNumber(stats.relationship.count) }}개인 조건입니다. 표본 수를 함께 확인하세요.
          </p>
          <p>전체와 유형 내부의 계수가 다르면 유형 구성이 영향을 줬는지 확인해 볼 수 있습니다. 이 샘플 표본에는 관측 기간과 객실 수가 없습니다.</p>
        </aside>
      </div>
    </ChartPanel>

    <section class="panel insight-ai" aria-labelledby="ai-analysis-heading">
      <div class="filter-heading">
        <div>
          <h2 id="ai-analysis-heading">AI 시각화 해석</h2>
          <p class="muted">현재 조건의 집계 결과로 관찰, 해석 가설, 추가 확인 항목을 받아봅니다.</p>
        </div>
        <button class="button button-secondary" type="button" :disabled="analysisBusy || !stats.count || gmsStatus?.available !== true" @click="requestAnalysis">
          {{ analysisBusy ? '해석 요청 중…' : 'AI 해석 요청' }}
        </button>
      </div>
      <p v-if="gmsStatus?.mode === 'mock'" class="muted analysis-notice">로컬 모의 응답 모드</p>
      <p v-else-if="gmsStatus?.available === false" class="muted analysis-notice">서버에 GMS 키가 설정되면 AI 해석을 요청할 수 있습니다.</p>
      <p v-if="gmsStatusError || gmsError" class="insight-error" role="alert">{{ gmsStatusError || gmsError }}</p>
      <div v-if="analysis" class="analysis-grid" aria-live="polite">
        <section v-for="part in analysisParts" :key="part.key">
          <h3>{{ part.title }}</h3>
          <ul>
            <li v-for="(line, index) in analysis[part.key]" :key="index">{{ line }}</li>
          </ul>
        </section>
      </div>
    </section>

    <Transition>
      <p v-if="captureMessage" class="capture-status" role="status">{{ captureMessage }}</p>
    </Transition>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { analyzeInsights, getGmsStatus } from '@/api/gms.js'
import { computeDashboard, createDashboardBounds, filterItems, listCategories } from '@/utils/analytics.js'
import { POST_LIMITS } from '@/utils/posts.js'
import CategoryCompareChart from '@/components/charts/CategoryCompareChart.vue'
import ChartPanel from '@/components/charts/ChartPanel.vue'
import RelationChart from '@/components/charts/RelationChart.vue'
import TrendChart from '@/components/charts/TrendChart.vue'
import { signedCorrelation, wholeNumber, won } from '@/components/charts/chartStyle.js'

const props = defineProps({ items: { type: Array, required: true } })
const emit = defineEmits(['save-snapshot'])
const route = useRoute()
const router = useRouter()
const initialFilters = () => ({ serviceType: '', region: '', minPrice: '', maxPrice: '' })
const filters = reactive(initialFilters())
const metrics = [
  { id: 'mean', label: '평균 가격' },
  { id: 'count', label: '항목 수' },
  { id: 'median', label: '가격 중앙값' },
]
const metric = ref('mean')

const serviceTypes = computed(() => listCategories(props.items, 'serviceType'))
const regions = computed(() => listCategories(props.items, 'region'))
watch([() => route.query.serviceType, serviceTypes], ([type, available]) => {
  filters.serviceType = typeof type === 'string' && available.includes(type) ? type : ''
}, { immediate: true })
const bounds = computed(() => createDashboardBounds(props.items))
const baseline = computed(() => computeDashboard(props.items, bounds.value))
const invalidPrice = computed(() => {
  const { minPrice, maxPrice } = filters
  return [minPrice, maxPrice].some((price) => price !== '' && (!Number.isSafeInteger(price) || price < 0))
    || (minPrice !== '' && maxPrice !== '' && Number(minPrice) > Number(maxPrice))
})
const hasFilters = computed(() => Object.keys(filters).some((key) => filters[key] !== ''))
const stats = computed(() => {
  if (!hasFilters.value) return baseline.value
  return computeDashboard(invalidPrice.value ? [] : filterItems(props.items, filters), bounds.value)
})
const groups = computed(() => filters.serviceType ? stats.value.regionGroups : stats.value.typeGroups)
const groupLabel = computed(() => filters.serviceType ? '지역별' : '서비스 유형별')
const compareDescription = computed(() => `${groupLabel.value} 비교 · ${wholeNumber(groups.value.length)}개 분류`)
const maxCellCount = computed(() => Math.max(1, ...baseline.value.relationship.cells.map(({ count }) => count)))
const filterSummary = computed(() => {
  const { serviceType, region, minPrice, maxPrice } = filters
  const conditions = [serviceType || '전체 유형', region || '전체 지역']
  if (minPrice !== '') conditions.push(`${won(minPrice)} 이상`)
  if (maxPrice !== '') conditions.push(`${won(maxPrice)} 이하`)
  return conditions.join(' · ')
})

function resetFilters() {
  Object.assign(filters, initialFilters())
  if (route.query.serviceType !== undefined) {
    const { serviceType, ...query } = route.query
    router.replace({ name: 'Insights', query })
  }
}

const category = ref(null)
const price = ref(null)
const relation = ref(null)
const captureMessage = ref('')
let captureTimer

function notifyCapture(message) {
  clearTimeout(captureTimer)
  captureMessage.value = message
  captureTimer = setTimeout(() => { captureMessage.value = '' }, 4200)
}

async function exportChart(chart, action) {
  await nextTick()
  const charts = {
    category: {
      source: category.value,
      title: `${groupLabel.value} ${metrics.find(({ id }) => id === metric.value).label}`,
      n: metric.value === 'count' ? stats.value.count : stats.value.price.count,
    },
    price: { source: price.value, title: '가격 분포', n: stats.value.histogram.count },
    relation: { source: relation.value, title: '직원 비율과 누적 예약 건수', n: stats.value.relationship.count },
  }
  const { source, title, n } = charts[chart]
  let dataUrl
  try {
    dataUrl = source?.getPng()
  } catch {
    notifyCapture('이 브라우저에서 차트 이미지를 만들지 못했습니다.')
    return
  }
  if (!dataUrl?.startsWith('data:image/png;base64,')) {
    notifyCapture('차트 이미지를 만들지 못했습니다. 화면이 표시된 뒤 다시 시도해 주세요.')
    return
  }

  const capturedAt = new Date().toISOString()
  if (action === 'save') {
    if (dataUrl.length > POST_LIMITS.image) {
      notifyCapture('첨부 용량을 초과했습니다. 필터를 좁혀 다시 보관해 주세요.')
      return
    }
    emit('save-snapshot', { id: crypto.randomUUID(), title, dataUrl, filters: filterSummary.value, sampleSize: n, capturedAt })
    return
  }

  const link = document.createElement('a')
  link.href = dataUrl
  link.download = `stayscope-${chart}-${capturedAt.slice(0, 10)}.png`
  document.body.append(link)
  link.click()
  link.remove()
  notifyCapture('차트 PNG 다운로드를 시작했습니다.')
}

const gmsStatus = ref(null)
const gmsStatusError = ref('')
const gmsError = ref('')
const analysis = ref(null)
const analysisBusy = ref(false)
const analysisParts = [
  { key: 'observations', title: '관찰' },
  { key: 'hypotheses', title: '해석 가설' },
  { key: 'nextChecks', title: '다음 확인' },
]
let requestController
const statusController = new AbortController()

onMounted(async () => {
  try {
    const status = await getGmsStatus({ signal: statusController.signal })
    if (!statusController.signal.aborted) gmsStatus.value = status
  } catch {
    if (!statusController.signal.aborted) gmsStatusError.value = 'AI 설정 상태를 확인하지 못했습니다.'
  }
})

watch(filters, () => {
  requestController?.abort()
  requestController = undefined
  analysis.value = null
  analysisBusy.value = false
  gmsError.value = ''
})

onBeforeUnmount(() => {
  statusController.abort()
  requestController?.abort()
  clearTimeout(captureTimer)
})

async function requestAnalysis() {
  if (analysisBusy.value || !gmsStatus.value?.available || !stats.value.count) return
  const controller = new AbortController()
  requestController = controller
  analysisBusy.value = true
  gmsError.value = ''
  analysis.value = null
  const current = stats.value
  const snapshot = {
    filters: { ...filters },
    count: current.count,
    price: current.price,
    rating: current.rating,
    relationship: { count: current.relationship.count, pearsonR: current.relationship.r },
    baseline: { count: baseline.value.count, pearsonR: baseline.value.relationship.r },
    groups: { by: groupLabel.value, values: groups.value },
    priceBins: current.histogram.bins,
    limitations: '샘플 표본이며 관측 기간, 수용 가능 객실 수, 실제 매출은 제공되지 않습니다.',
  }
  try {
    const result = await analyzeInsights(snapshot, { signal: controller.signal })
    if (!controller.signal.aborted) analysis.value = result
  } catch (error) {
    if (!controller.signal.aborted) gmsError.value = error.message
  } finally {
    if (requestController === controller) {
      analysisBusy.value = false
      requestController = undefined
    }
  }
}
</script>

<style scoped>
.insights {
  display: grid;
  min-width: 0;
  gap: 1.15rem;
}
.insights-heading {
  margin-bottom: .15rem;
}
.insights-heading h1 {
  margin-bottom: .4rem;
}
.insights-heading p:last-child {
  margin: 0;
}
.filter-panel,
.insight-ai {
  padding: clamp(1rem, 2.3vw, 1.55rem);
}
.filter-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: .55rem 1rem;
}
.filter-heading h2 {
  font-size: 1.12rem;
  line-height: 1.35;
  margin: .12rem 0 0;
}
.filter-heading p {
  font-size: .84rem;
  line-height: 1.55;
  margin: .3rem 0 0;
}
.filter-heading .button {
  min-height: 2.1rem;
  padding: .3rem .63rem;
  font-size: .78rem;
}
.insight-fields {
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr 1fr;
  gap: .65rem;
  margin: .8rem 0 0;
}
.insight-field {
  display: grid;
  gap: .28rem;
  min-width: 0;
  font-size: .8rem;
  font-weight: 650;
}
.insight-fields input,
.insight-fields select {
  width: 100%;
  min-width: 0;
}
.active-filter,
.analysis-notice,
.insight-error {
  font-size: .83rem;
  margin: .7rem 0 0;
}
.active-filter {
  color: #427063;
  font-weight: 600;
}
.insight-error {
  color: #a5322a;
}
.insight-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: .65rem;
}
.insight-kpis .kpi {
  display: grid;
  align-content: start;
  gap: .2rem;
}
.insight-kpis .kpi > span {
  color: #355e52;
  font-size: .82rem;
  font-weight: 650;
}
.insight-kpis .kpi > strong {
  font-size: clamp(1.05rem, 2.5vw, 1.6rem);
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.insight-kpis .kpi > small {
  color: #526b62;
  font-size: .74rem;
}
.chart-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
  gap: 1.1rem;
}
.metric-picker {
  display: flex;
  flex-wrap: wrap;
  gap: .35rem;
  margin-bottom: .4rem;
}
.metric-picker button {
  border: 1px solid #dce6dd;
  border-radius: 1rem;
  background: #f5f8f4;
  color: #294c42;
  font-family: inherit;
  font-size: .76rem;
  min-height: 2rem;
  padding: .25rem .68rem;
  cursor: pointer;
}
.metric-picker button[aria-pressed=true] {
  background: #10483d;
  border-color: #10483d;
  color: #fff;
}
.relation-body {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(170px, 1fr);
  gap: 1.2rem;
  align-items: center;
}
.plot-frame {
  min-width: 0;
}
.relation-summary {
  display: grid;
  gap: .35rem;
  align-content: center;
  border-radius: .85rem;
  background: #eef4e9;
  padding: 1.2rem;
  min-width: 0;
  font-size: .83rem;
  color: #375b50;
}
.relation-label {
  font-weight: 650;
}
.relation-value {
  color: #154c40;
  font-size: 1.65rem;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.relationship-baseline {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: .2rem .55rem;
  border-top: 1px solid #d3e2d4;
  border-bottom: 1px solid #d3e2d4;
  padding: .6rem 0;
  margin: .3rem 0;
}
.relation-summary p {
  margin: 0;
  line-height: 1.6;
}
.zero-result {
  padding: 1rem 1.25rem;
  margin: 0;
}
.analysis-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: .7rem;
  margin-top: .9rem;
}
.analysis-grid section {
  border: 1px solid #dfebe1;
  border-radius: .65rem;
  padding: .8rem;
  background: #f5f8f3;
}
.analysis-grid h3 {
  font-size: .94rem;
  margin: 0 0 .25rem;
}
.analysis-grid ul {
  padding-left: 1.1rem;
  margin: 0;
  font-size: .81rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.capture-status {
  position: fixed;
  z-index: 3;
  right: 1.1rem;
  bottom: 1rem;
  max-width: calc(100vw - 2.2rem);
  border-radius: .7rem;
  background: #10483d;
  color: #fff;
  font-size: .88rem;
  padding: .8rem 1rem;
  margin: 0;
}
.v-enter-active,
.v-leave-active {
  transition: opacity .18s ease;
}
.v-enter-from,
.v-leave-to {
  opacity: 0;
}
@media (max-width: 800px) {
  .chart-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 620px) {
  .insight-fields,
  .insight-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .relation-body,
  .analysis-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .relation-body {
    gap: .6rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  .v-enter-active,
  .v-leave-active {
    transition: none;
  }
}
</style>
