<template>
  <p v-if="!relationship.count" class="empty-state chart-empty">직원 비율과 누적 예약 건수가 모두 있는 항목이 없습니다.</p>
  <template v-else>
    <EChart ref="graph" :option="option" height="335px" label="직원 비율과 누적 예약 건수의 격자 산점도" />
    <p class="muted legend-note">점은 격자의 중심입니다. 크기와 색이 진할수록 해당 구간의 항목이 많습니다.</p>
  </template>
</template>

<script setup>
import { computed, ref } from 'vue'
import EChart from './EChart.vue'
import { axisLabel, chartColors, compactNumber, echartsBase, gridLine, wholeNumber } from './chartStyle'

const props = defineProps({
  relationship: { type: Object, required: true },
  maxCellCount: { type: Number, required: true },
})

const graph = ref(null)
const scaleMax = computed(() => Math.max(1, props.maxCellCount))
const r = computed(() => props.relationship)

const option = computed(() => ({
  ...echartsBase,
  grid: { left: 45, right: 28, top: 43, bottom: 88 },
  tooltip: {
    ...echartsBase.tooltip,
    formatter({ value }) {
      const [x, y, n, xMin, xMax, yMin, yMax] = value
      return [
        `격자 대표값  ${x.toFixed(2)} · ${wholeNumber(y)}건`,
        `직원 비율  ${xMin.toFixed(2)}–${xMax.toFixed(2)}`,
        `누적 예약  ${wholeNumber(yMin)}–${wholeNumber(yMax)}건`,
        `항목 수  ${wholeNumber(n)}건`,
      ].join('\n')
    },
  },
  xAxis: {
    type: 'value',
    min: r.value.xMin,
    max: r.value.xMax,
    name: '고객 대비 직원 비율',
    nameLocation: 'middle',
    nameGap: 29,
    splitNumber: 5,
    axisLabel,
    splitLine: gridLine,
  },
  yAxis: {
    type: 'value',
    min: r.value.yMin,
    max: r.value.yMax,
    name: '누적 예약 건수(건)',
    nameGap: 12,
    nameTextStyle: { align: 'left' },
    axisLabel: { ...axisLabel, formatter: compactNumber },
    splitNumber: 4,
    splitLine: gridLine,
  },
  visualMap: {
    type: 'continuous',
    min: 0,
    max: scaleMax.value,
    dimension: 2,
    calculable: false,
    orient: 'horizontal',
    bottom: 3,
    left: 'center',
    itemHeight: 105,
    itemWidth: 11,
    text: [`${wholeNumber(scaleMax.value)}건`, '0건'],
    inRange: { color: [chartColors.pale, '#5eb296', chartColors.teal] },
    textStyle: { color: chartColors.muted, fontSize: 11 },
  },
  series: [{
    type: 'scatter',
    data: r.value.cells.map(({ x, y, count, xMin, xMax, yMin, yMax }) => [x, y, count, xMin, xMax, yMin, yMax]),
    symbolSize: (value) => 6 + 19 * Math.sqrt(value[2] / scaleMax.value),
    itemStyle: { opacity: .87, borderColor: chartColors.white, borderWidth: 1 },
  }],
}))

defineExpose({ getPng: () => graph.value?.getPng() })
</script>

<style scoped>
.chart-empty {
  padding: 1.8rem 1rem;
}
.legend-note {
  font-size: .79rem;
  line-height: 1.5;
  margin: .2rem 0 0;
}
</style>
