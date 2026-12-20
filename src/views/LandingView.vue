<template>
  <section class="home-hero">
    <div class="home-hero-copy">
      <p class="eyebrow hero-eyebrow">숙박·서비스 데이터 탐색</p>
      <h1>같은 유형에서<br />비교가 시작됩니다</h1>
      <p class="hero-lead">지역과 서비스 유형을 맞춰 가격, 평점, 누적 예약 건수를 살펴보세요. 발견한 차이는 항목별 게시글에 남길 수 있습니다.</p>
      <div class="actions">
        <RouterLink class="button button-accent" :to="{ name: 'Insights' }">대시보드 열기 <span aria-hidden="true">↗</span></RouterLink>
        <RouterLink class="button button-on-dark" :to="{ name: 'ItemsList' }">항목 탐색</RouterLink>
      </div>
    </div>
    <aside class="home-brief" aria-label="대표 비교 조건">
      <p class="eyebrow">비교해 볼 조건</p>
      <h2>5성급 호텔</h2>
      <p>같은 서비스 유형의 서울·경기 가격 중앙값</p>
      <div v-for="group in sampleGroups" :key="group.region" class="home-indicator">
        <div><span>{{ group.region }} · {{ fmtNumber(group.price.count) }}건</span><strong>{{ fmtWon(group.price.median) }}</strong></div>
        <span class="home-bar" aria-hidden="true"><i :style="{ width: group.bar + '%' }"></i></span>
      </div>
      <RouterLink :to="{ name: 'Insights', query: { serviceType: '5성급 호텔' } }">5성급 호텔 대시보드 보기 ↗</RouterLink>
    </aside>
  </section>

  <section class="home-overview" aria-labelledby="dataset-title">
    <div class="section-heading">
      <div><p class="eyebrow">표본 범위</p><h2 id="dataset-title">숙박·서비스 데이터</h2></div>
      <p class="muted">샘플 데이터 · 항목 1건은 숙박 또는 서비스 1개를 뜻합니다.</p>
    </div>
    <div class="kpi-grid">
      <div class="kpi"><span>전체 항목</span><strong>{{ fmtNumber(items.length) }}<small>건</small></strong></div>
      <div class="kpi"><span>서비스 유형</span><strong>{{ fmtNumber(types.length) }}<small>개</small></strong></div>
      <div class="kpi"><span>상위 지역</span><strong>{{ fmtNumber(regions.length) }}<small>개</small></strong></div>
    </div>
  </section>

  <section class="panel home-types" aria-labelledby="type-shortcuts">
    <div class="section-heading">
      <div><h2 id="type-shortcuts">유형별 항목 바로가기</h2><p class="muted">전체 {{ fmtNumber(items.length) }}건에서 항목 수 상위 5개 유형</p></div>
      <RouterLink class="text-link" :to="{ name: 'ItemsList' }">모든 항목 보기 →</RouterLink>
    </div>
    <div class="type-links">
      <RouterLink v-for="entry in topTypes" :key="entry.type" :to="{ name: 'ItemsList', query: { serviceType: entry.type } }">
        <span>{{ entry.type }}</span><strong>{{ fmtNumber(entry.count) }}건</strong>
      </RouterLink>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { filterItems, listCategories, summarize } from '@/utils/analytics.js'
import { fmtNumber, fmtWon } from '@/utils/format.js'

const props = defineProps({ items: { type: Array, required: true } })
const types = computed(() => listCategories(props.items, 'serviceType'))
const regions = computed(() => listCategories(props.items, 'region'))
const topTypes = computed(() => {
  const counts = new Map()
  for (const item of props.items) counts.set(item.serviceType, (counts.get(item.serviceType) ?? 0) + 1)
  return Array.from(counts, ([type, count]) => ({ type, count }))
    .sort((first, second) => second.count - first.count || first.type.localeCompare(second.type, 'ko'))
    .slice(0, 5)
})
const sampleGroups = computed(() => {
  const groups = ['서울', '경기'].map((region) => {
    const list = filterItems(props.items, { serviceType: '5성급 호텔', region })
    return { region, price: summarize(list.map((item) => item.price_krw)) }
  })
  const largest = Math.max(...groups.map((group) => group.price.median ?? 0), 1)
  return groups.map((group) => ({ ...group, bar: (group.price.median ?? 0) / largest * 100 }))
})
</script>
