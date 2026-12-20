import {
  BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip,
} from 'chart.js'
import { chartColors } from './chartStyle'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)
Chart.defaults.font.family = 'system-ui, sans-serif'
Chart.defaults.color = chartColors.muted

export const whiteChartBackground = {
  id: 'whiteChartBackground',
  beforeDraw(chart) {
    const { ctx, width, height } = chart
    ctx.save()
    ctx.fillStyle = chartColors.white
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  },
}
