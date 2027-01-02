import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

// Animated line graph: one line that rises and falls with the task count of each column.
export default function StageBars({ stages }) {
  const box = useRef(null)
  const chart = useRef(null)

  useEffect(() => {
    chart.current = echarts.init(box.current)
    const resize = new ResizeObserver(() => chart.current?.resize())
    resize.observe(box.current)
    return () => { resize.disconnect(); chart.current.dispose(); chart.current = null }
  }, [])

  // Redraw only when the numbers change, so the animation does not restart on every render.
  const data = JSON.stringify(stages.map(s => [s.label, s.tasks.length, s.color]))
  useEffect(() => {
    const rows = JSON.parse(data)
    chart.current.setOption({
      grid: { left: 8, right: 24, top: 28, bottom: 8, containLabel: true },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: rows.map(r => r[0]), axisTick: { show: false }, axisLabel: { color: '#64748b', interval: 0 } },
      yAxis: { type: 'value', minInterval: 1, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.2)' } } },
      series: [{
        type: 'line', name: 'Tasks', symbol: 'circle', symbolSize: 10,
        lineStyle: { color: '#4f46e5', width: 3 }, itemStyle: { color: '#4f46e5' },
        areaStyle: { color: 'rgba(79,70,229,.08)' },
        label: { show: true, position: 'top', color: '#64748b' },
        data: rows.map(([, value, color]) => ({ value, itemStyle: { color } })),
      }],
    })
  }, [data])

  return <div ref={box} style={{ width: '100%', height: 240 }} role="img" aria-label="Tasks per column" />
}
