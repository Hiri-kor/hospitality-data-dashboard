<template>
  <section v-if="!item" class="empty-state panel">
    <h1>항목을 찾을 수 없습니다</h1>
    <p>주소에 해당하는 숙박·서비스 항목이 없습니다.</p>
    <RouterLink class="button" :to="{ name: 'ItemsList' }">항목 목록으로</RouterLink>
  </section>
  <section v-else>
    <RouterLink class="back-link" :to="{ name: 'ItemsList' }">← 항목 탐색</RouterLink>
    <header class="page-heading detail-heading">
      <div><p class="eyebrow">{{ item.serviceType }} · {{ item.region }}</p><h1>{{ item.service_name ?? '이름 정보 없음' }}</h1><p class="muted">{{ item.location ?? '지역 정보 없음' }}</p></div>
      <RouterLink class="button" :to="{ name: 'PostWrite', params: { itemId: item.id } }">이 항목에 글 쓰기 <span aria-hidden="true">↗</span></RouterLink>
    </header>
    <div class="detail-layout">
      <section class="panel detail-panel">
        <h2>항목 지표</h2>
        <dl class="fact-grid">
          <div><dt>가격(원)</dt><dd>{{ fmtWon(item.price_krw) }}</dd></div>
          <div><dt>평점</dt><dd>{{ fmtMetric(item.user_rating, '', 1) }}</dd></div>
          <div><dt>누적 예약 건수</dt><dd>{{ fmtMetric(item.booking_count, '건') }}</dd></div>
          <div><dt>고객 대비 직원 비율</dt><dd>{{ fmtMetric(item.staff_to_guest_ratio, '', 2) }}</dd></div>
        </dl>
        <p class="muted data-note">샘플 표본입니다. 가격에는 1박 금액과 서비스 이용 금액이 함께 들어 있습니다.</p>
        <CurrencyEstimate :key="item.id" :price="item.price_krw" />
      </section>
      <section class="panel detail-panel">
        <h2>같은 서비스 유형의 가격</h2>
        <p class="muted">{{ item.serviceType }} · 전국 유효 가격 {{ fmtNumber(comparison.count) }}건 · 단위 원</p>
        <div v-if="comparison.count" class="detail-comparison">
          <div v-for="point in comparables" :key="point.label" class="comparison-row">
            <div><span>{{ point.label }}</span><strong>{{ fmtWon(point.value) }}</strong></div>
            <div class="comparison-track" aria-hidden="true"><span :style="{ width: point.width + '%' }"></span></div>
          </div>
        </div>
        <p v-else>비교할 수 있는 유효 가격이 없습니다.</p>
        <RouterLink class="text-link" :to="{ name: 'Insights', query: { serviceType: item.serviceType } }">같은 유형 대시보드 보기 →</RouterLink>
      </section>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import CurrencyEstimate from '@/components/items/CurrencyEstimate.vue'
import { summarize } from '@/utils/analytics.js'
import { fmtMetric, fmtNumber, fmtWon } from '@/utils/format.js'

const props = defineProps({ items: { type: Array, required: true } })
const route = useRoute()
const item = computed(() => props.items.find((entry) => entry.id === String(route.params.itemId)))
const comparison = computed(() => summarize(props.items.filter((entry) => entry.serviceType === item.value?.serviceType).map((entry) => entry.price_krw)))
const comparables = computed(() => {
  const max = Math.max(comparison.value.max ?? 0, 1)
  return [
    { label: '이 항목', value: item.value.price_krw },
    { label: '유형 중앙값', value: comparison.value.median },
    { label: '유형 평균', value: comparison.value.mean },
  ].map((entry) => ({ ...entry, width: (entry.value ?? 0) / max * 100 }))
})
</script>
