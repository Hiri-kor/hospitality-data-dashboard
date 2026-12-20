<template>
  <article class="item-card panel">
    <div class="item-card-top"><span class="tag">{{ item.serviceType }}</span><span class="muted">{{ item.location ?? '지역 정보 없음' }}</span></div>
    <h3>
      <RouterLink v-if="link" :to="{ name: 'ItemDetail', params: { itemId: item.id } }">{{ title }}</RouterLink>
      <template v-else>{{ title }}</template>
    </h3>
    <dl class="item-card-stats">
      <div><dt>가격(원)</dt><dd>{{ fmtWon(item.price_krw) }}</dd></div>
      <div><dt>평점</dt><dd>{{ fmtMetric(item.user_rating, '', 1) }}</dd></div>
      <div><dt>누적 예약</dt><dd>{{ fmtMetric(item.booking_count, '건') }}</dd></div>
    </dl>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { fmtMetric, fmtWon } from '@/utils/format.js'

const props = defineProps({
  item: { type: Object, required: true },
  link: { type: Boolean, default: true },
})
const title = computed(() => props.item.service_name ?? '이름 정보 없음')
</script>
