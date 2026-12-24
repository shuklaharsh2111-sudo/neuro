import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])

// Animated bar chart: one bar per stage, with its count, share and number of brands.
export default function StageChart({ stages }) {
  const box = useRef(null)
  const chart = useRef(null)

  useEffect(() => {
    chart.current = echarts.init(box.current)
    const resize = new ResizeObserver(() => chart.current?.resize())
    resize.observe(box.current)
    return () => { resize.disconnect(); chart.current.dispose(); chart.current = null }
  }, [])

  // Redraw only when the numbers change, so the animation does not restart on every render.
  const data = JSON.stringify(stages.map(s => [s.label, s.tasks.length, new Set(s.tasks.map(t => t.company)).size, s.color]))
  useEffect(() => {
    const rows = JSON.parse(data)
    const total = rows.reduce((n, r) => n + r[1], 0)
    chart.current.setOption({
      animationDuration: 1200,
      animationEasing: 'elasticOut',
      animationDelay: i => i * 150,
      grid: { left: 28, right: 8, top: 28, bottom: 44 },
      tooltip: { trigger: 'item' },
      xAxis: {
        type: 'category',
        data: rows.map(([label, , brands]) => `${label}\n${brands} ${brands === 1 ? 'brand' : 'brands'}`),
        axisLine: { show: false }, axisTick: { show: false }, axisLabel: { interval: 0, color: '#64748b' },
      },
      yAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { color: 'rgba(148,163,184,.18)' } } },
      series: [{
        type: 'bar', barWidth: 34,
        data: rows.map(([, value, , color]) => ({ value, itemStyle: { color, borderRadius: [8, 8, 0, 0] } })),
        label: { show: true, position: 'top', color: '#64748b', formatter: p => `${p.value}  ${total ? Math.round((p.value / total) * 100) : 0}%` },
        emphasis: { itemStyle: { shadowBlur: 12, shadowColor: 'rgba(15,23,42,.25)' } },
      }],
    })
  }, [data])

  return <div ref={box} style={{ width: '100%', height: 220 }} role="img" aria-label="Tasks per stage" />
}
