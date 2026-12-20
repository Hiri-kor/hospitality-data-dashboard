<template>
  <div ref="element" role="img" :aria-label="label" :style="{ width: '100%', height }"></div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { init, use } from 'echarts/core'
import { BarChart, ScatterChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, VisualMapComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([BarChart, ScatterChart, GridComponent, TooltipComponent, VisualMapComponent, CanvasRenderer])

const props = defineProps({
  option: { type: Object, required: true },
  height: { type: String, default: '300px' },
  label: { type: String, required: true },
})

const element = ref(null)
let chart
let observer

onMounted(() => {
  chart = init(element.value, null, { renderer: 'canvas' })
  chart.setOption(props.option)
  observer = new ResizeObserver(() => chart?.resize())
  observer.observe(element.value)
})

watch(() => props.option, (option) => chart?.setOption(option, { notMerge: true }), { flush: 'post' })

onBeforeUnmount(() => {
  observer?.disconnect()
  chart?.dispose()
  chart = undefined
})

function getPng() {
  return chart?.getDataURL({ type: 'png', pixelRatio: 1.5, backgroundColor: '#ffffff' })
}

defineExpose({ getPng })
</script>
