<template>
  <p v-if="!hasValues" class="empty-state chart-empty">이 조건에는 표시할 값이 없습니다.</p>
  <template v-else>
    <div class="group-viewport" :tabindex="visibleGroups.length > 10 ? 0 : undefined" aria-label="분류별 막대 차트">
      <div class="group-chart" :style="{ height: chartHeight }">
        <Bar ref="bar" :data="data" :options="options" :plugins="[whiteChartBackground]" :aria-label="metricLabel" />
      </div>
    </div>
    <p v-if="visibleGroups.length > 10" class="muted scroll-note">차트에서 아래로 스크롤하면 나머지 분류를 볼 수 있습니다.</p>
    <details class="group-data">
      <summary>분류별 표본 수와 가격 보기</summary>
      <table>
        <thead>
          <tr><th scope="col">분류</th><th scope="col">항목 수</th><th scope="col">가격 n</th><th scope="col">평균 가격</th><th scope="col">가격 중앙값</th></tr>
        </thead>
        <tbody>
          <tr v-for="group in visibleGroups" :key="group.name">
            <th scope="row">{{ group.name }}</th>
            <td>{{ wholeNumber(group.count) }}</td>
            <td>{{ wholeNumber(group.price.count) }}</td>
            <td>{{ won(group.price.mean) }}</td>
            <td>{{ won(group.price.median) }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </template>
</template>

<script setup>
import { computed, ref } from 'vue'
import { Bar } from 'vue-chartjs'
import { whiteChartBackground } from './chartjs'
import { chartColors, compactNumber, wholeNumber, won } from './chartStyle'

const props = defineProps({
  groups: { type: Array, required: true },
  metric: { type: String, required: true },
})
const bar = ref(null)
const metricNames = { mean: '평균 가격(원)', median: '가격 중앙값(원)', count: '항목 수(건)' }
const metricLabel = computed(() => metricNames[props.metric])
const chartHeight = computed(() => `${Math.max(164, visibleGroups.value.length * 26 + 48)}px`)

function groupValue(group) {
  return props.metric === 'count' ? group.count : group.price[props.metric]
}

const visibleGroups = computed(() => [...props.groups].sort(
  (a, b) => (groupValue(b) ?? -1) - (groupValue(a) ?? -1) || a.name.localeCompare(b.name, 'ko'),
))
const hasValues = computed(() => visibleGroups.value.some((group) => groupValue(group) != null))
const data = computed(() => ({
  labels: visibleGroups.value.map(({ name }) => name),
  datasets: [{
    label: metricLabel.value,
    data: visibleGroups.value.map(groupValue),
    backgroundColor: chartColors.green,
    hoverBackgroundColor: chartColors.teal,
    borderRadius: 3,
    maxBarThickness: 18,
  }],
}))

const options = computed(() => ({
  indexAxis: 'y',
  maintainAspectRatio: false,
  animation: false,
  devicePixelRatio: 1.5,
  layout: { padding: { right: 6 } },
  scales: {
    x: {
      beginAtZero: true,
      position: 'top',
      grid: { color: chartColors.line },
      ticks: { maxTicksLimit: 6, callback: compactNumber },
      title: { display: true, text: metricLabel.value },
    },
    y: {
      grid: { display: false },
      ticks: {
        autoSkip: false,
        font: { size: 11 },
        callback(index) {
          const label = this.getLabelForValue(index)
          return label.length > 13 ? `${label.slice(0, 12)}…` : label
        },
      },
    },
  },
  plugins: {
    tooltip: {
      callbacks: {
        label({ dataIndex }) {
          const group = visibleGroups.value[dataIndex]
          const value = groupValue(group)
          const formatted = props.metric === 'count' ? `${wholeNumber(value)}건` : won(value)
          return `${metricLabel.value}  ${formatted}`
        },
        afterLabel({ dataIndex }) {
          const { count, price } = visibleGroups.value[dataIndex]
          return `전체 n=${wholeNumber(count)} · 유효 가격 n=${wholeNumber(price.count)}`
        },
      },
    },
  },
}))

function getPng() {
  const chart = bar.value?.chart
  chart?.update('none')
  return chart?.toBase64Image()
}

defineExpose({ getPng })
</script>

<style scoped>
.group-viewport {
  max-height: 330px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-width: thin;
}
.group-chart {
  position: relative;
}
.chart-empty {
  padding: 1.8rem 1rem;
}
.scroll-note {
  font-size: .76rem;
  line-height: 1.45;
  margin: .4rem 0 0;
}
.group-data {
  color: #375b50;
  font-size: .79rem;
  margin-top: 1rem;
  overflow-x: auto;
}
.group-data summary {
  cursor: pointer;
  font-weight: 650;
}
.group-data table {
  border-collapse: collapse;
  width: 100%;
  min-width: 445px;
  margin-top: .6rem;
}
.group-data th,
.group-data td {
  border-bottom: 1px solid #e4eae5;
  text-align: right;
  padding: .45rem .35rem;
}
.group-data th:first-child {
  text-align: left;
}
</style>
