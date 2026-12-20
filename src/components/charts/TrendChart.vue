<template>
  <p v-if="!histogram.count" class="empty-state chart-empty">이 조건에는 유효한 가격이 없습니다.</p>
  <template v-else>
    <EChart ref="graph" :option="option" height="286px" label="원 단위 가격 구간별 항목 수 히스토그램" />
    <p class="muted legend-note">가로축은 가격(원)입니다. 마지막 구간은 상한값을 포함합니다.</p>
    <details class="histogram-data">
      <summary>구간별 항목 수 보기</summary>
      <dl>
        <div v-for="bin in histogram.bins" :key="bin.min">
          <dt>{{ priceRange(bin) }}</dt>
          <dd>{{ wholeNumber(bin.count) }}건</dd>
        </div>
      </dl>
    </details>
  </template>
</template>

<script setup>
import { computed, ref } from 'vue'
import EChart from './EChart.vue'
import { axisLabel, binLabel, chartColors, echartsBase, gridLine, priceRange, wholeNumber } from './chartStyle'

const props = defineProps({ histogram: { type: Object, required: true } })
const graph = ref(null)

const option = computed(() => ({
  ...echartsBase,
  grid: { left: 45, right: 10, top: 40, bottom: 55 },
  tooltip: {
    ...echartsBase.tooltip,
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    formatter([point]) {
      const bin = props.histogram.bins[point.dataIndex]
      return `${priceRange(bin)}\n${wholeNumber(bin.count)}건`
    },
  },
  xAxis: {
    type: 'category',
    data: props.histogram.bins.map(binLabel),
    name: '가격(원)',
    nameLocation: 'middle',
    nameGap: 43,
    axisLabel: { ...axisLabel, rotate: 34 },
  },
  yAxis: {
    type: 'value',
    name: '항목 수(건)',
    minInterval: 1,
    axisLabel,
    splitLine: gridLine,
  },
  series: [{
    type: 'bar',
    data: props.histogram.bins.map(({ count }) => count),
    barCategoryGap: '3%',
    itemStyle: { color: chartColors.green, borderRadius: [3, 3, 0, 0] },
    emphasis: { itemStyle: { color: chartColors.teal } },
  }],
}))

defineExpose({ getPng: () => graph.value?.getPng() })
</script>

<style scoped>
.chart-empty {
  padding: 1.8rem 1rem;
}
.legend-note,
.histogram-data {
  font-size: .79rem;
  line-height: 1.5;
}
.legend-note {
  margin: .2rem 0 0;
}
.histogram-data {
  color: #375b50;
  margin-top: 1rem;
}
.histogram-data summary {
  cursor: pointer;
  font-weight: 650;
}
.histogram-data dl {
  margin: .5rem 0 0;
}
.histogram-data dl > div {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: .1rem .5rem;
  border-bottom: 1px solid #e4eae5;
  padding: .3rem 0;
}
.histogram-data dd {
  margin: 0;
}
</style>
