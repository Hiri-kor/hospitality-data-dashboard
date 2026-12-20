<template>
  <section>
    <header class="page-heading">
      <p class="eyebrow">숙박·서비스 표본</p>
      <h1>항목 탐색</h1>
      <p class="muted">서비스 유형과 지역을 맞춰 비교할 항목을 찾아보세요.</p>
    </header>

    <form class="panel item-filter" aria-label="항목 필터" @submit.prevent>
      <label>서비스 유형
        <select aria-label="서비스 유형" :value="criteria.serviceType" @change="setQuery({ serviceType: $event.target.value })">
          <option value="">전체 유형</option><option v-for="type in types" :key="type">{{ type }}</option>
        </select>
      </label>
      <label>지역
        <select aria-label="지역" :value="criteria.region" @change="setQuery({ region: $event.target.value })">
          <option value="">전체 지역</option><option v-for="region in regions" :key="region">{{ region }}</option>
        </select>
      </label>
      <label>이름·위치 검색
        <input :value="criteria.search" placeholder="예: 강남구" type="search" maxlength="120" @input="setQuery({ search: $event.target.value })" />
      </label>
      <label>정렬
        <select aria-label="정렬" :value="sortKey" @change="setQuery({ sort: $event.target.value })">
          <option value="">원본 순서</option><option value="cheap">가격 낮은 순</option><option value="expensive">가격 높은 순</option>
          <option value="rating">평점 높은 순</option><option value="bookings">누적 예약 많은 순</option>
        </select>
      </label>
      <button class="button button-secondary" type="button" @click="router.replace({ name: 'ItemsList' })">필터 초기화</button>
    </form>

    <div class="results-heading">
      <h2>검색 결과 <span aria-live="polite" data-testid="item-count">{{ fmtNumber(sorted.length) }}건</span></h2>
      <span v-if="sorted.length" class="muted">{{ fmtNumber(start + 1) }}–{{ fmtNumber(start + pageItems.length) }}번째 항목</span>
    </div>
    <div v-if="!sorted.length" class="empty-state panel">
      <h3>조건에 맞는 항목이 없습니다</h3>
      <p>검색어를 바꾸거나 유형과 지역 조건을 넓혀 보세요.</p>
      <button class="button button-secondary" type="button" @click="router.replace({ name: 'ItemsList' })">필터 지우기</button>
    </div>
    <div v-else class="item-grid">
      <ItemCard v-for="item in pageItems" :key="item.id" :item="item" />
    </div>
    <nav v-if="pages > 1" class="pagination" aria-label="항목 페이지">
      <button type="button" class="button button-secondary" :disabled="page === 1" @click="setQuery({}, 1)">처음</button>
      <button type="button" class="button button-secondary" :disabled="page === 1" @click="setQuery({}, page - 1)">이전</button>
      <span aria-live="polite">{{ page }} / {{ pages }}</span>
      <button type="button" class="button button-secondary" :disabled="page === pages" @click="setQuery({}, page + 1)">다음</button>
      <button type="button" class="button button-secondary" :disabled="page === pages" @click="setQuery({}, pages)">마지막</button>
    </nav>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ItemCard from '@/components/items/ItemCard.vue'
import { filterItems, listCategories } from '@/utils/analytics.js'
import { fmtNumber } from '@/utils/format.js'

const props = defineProps({ items: { type: Array, required: true } })
const route = useRoute()
const router = useRouter()
const pageSize = 24
const orders = {
  cheap: ['price_krw', 1],
  expensive: ['price_krw', -1],
  rating: ['user_rating', -1],
  bookings: ['booking_count', -1],
}
const types = computed(() => listCategories(props.items, 'serviceType'))
const regions = computed(() => listCategories(props.items, 'region'))

function queryValue(key) {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

const criteria = computed(() => ({
  serviceType: queryValue('serviceType'),
  region: queryValue('region'),
  search: queryValue('search').slice(0, 120),
}))
const sortKey = computed(() => Object.hasOwn(orders, queryValue('sort')) ? queryValue('sort') : '')
const sorted = computed(() => {
  const rows = filterItems(props.items, criteria.value)
  const order = orders[sortKey.value]
  if (!order) return rows
  const [key, direction] = order
  return [...rows].sort((first, second) => {
    const a = first[key]
    const b = second[key]
    if (a === b) return first.id.localeCompare(second.id)
    if (a == null) return 1
    if (b == null) return -1
    return (a - b) * direction
  })
})
const pages = computed(() => Math.max(1, Math.ceil(sorted.value.length / pageSize)))
const page = computed(() => {
  const requested = Number(queryValue('page'))
  return Number.isSafeInteger(requested) ? Math.max(1, Math.min(pages.value, requested)) : 1
})
const start = computed(() => (page.value - 1) * pageSize)
const pageItems = computed(() => sorted.value.slice(start.value, start.value + pageSize))

function setQuery(changes, nextPage = 1) {
  const query = { ...criteria.value, sort: sortKey.value, ...changes, page: nextPage > 1 ? nextPage : '' }
  const filled = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ''))
  router.replace({ name: 'ItemsList', query: filled })
}
</script>
