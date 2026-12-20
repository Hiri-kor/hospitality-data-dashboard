<template>
  <section class="currency" aria-label="미국 달러 참고 환산">
    <div>
      <h2>미국 달러 참고 환산</h2>
      <p>제공 표본의 원화 가격에 기준 환율을 적용합니다.</p>
    </div>
    <p v-if="!hasPrice" class="currency-status">환산할 가격 정보가 없습니다.</p>
    <template v-else>
      <button v-if="converted === null" type="button" class="button button-secondary" :disabled="loading" @click="convert">
        {{ loading ? '환율 조회 중…' : error ? '환율 다시 조회' : 'USD 환산 보기' }}
      </button>
      <p v-if="error" class="currency-error" role="alert">{{ error }} 원화 가격은 계속 확인할 수 있습니다.</p>
      <div v-if="converted !== null" class="currency-output" data-testid="currency-estimate" aria-live="polite">
        <strong>{{ usd.format(converted) }}</strong>
        <p>기준일 {{ rate.date }} · <a :href="RATE_SOURCE" target="_blank" rel="noopener noreferrer">Frankfurter</a></p>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { convertKrwToUsd, loadUsdRate, RATE_SOURCE } from '@/api/exchange.js'

const props = defineProps({ price: { type: Number, default: null } })
const rate = ref(null)
const loading = ref(false)
const error = ref('')
let disposed = false
const usd = new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'USD', currencyDisplay: 'code' })
const hasPrice = computed(() => Number.isFinite(props.price) && props.price >= 0)
const converted = computed(() => rate.value && hasPrice.value ? convertKrwToUsd(props.price, rate.value) : null)

onBeforeUnmount(() => { disposed = true })

async function convert() {
  if (!hasPrice.value || loading.value) return
  loading.value = true
  error.value = ''
  try {
    const latest = await loadUsdRate()
    if (!disposed) rate.value = latest
  } catch (cause) {
    if (!disposed) error.value = cause.message
  } finally {
    if (!disposed) loading.value = false
  }
}
</script>

<style scoped>
.currency { display: grid; gap: .75rem; border: 1px solid #dbe5dd; border-radius: 1rem; padding: 1rem 1.15rem; background: #f6f9f3; }
.currency h2 { margin: 0 0 .3rem; font-size: 1rem; }
.currency p { margin: 0; color: #4d6258; font-size: .88rem; }
.currency .button { justify-self: start; }
.currency .currency-error { color: #8d2424; }
.currency-output strong { color: #10483d; font-size: 1.4rem; }
.currency-output a { color: inherit; text-decoration: underline; }
</style>
