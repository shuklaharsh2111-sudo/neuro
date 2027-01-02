import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { PieChart } from 'echarts/charts'
import { LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([PieChart, LegendComponent, TitleComponent, TooltipComponent, CanvasRenderer])

// Animated pie chart: one slice per stage that has tasks.
export default function StageChart({ stages, label = 'Tasks by stage' }) {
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
    const rows = JSON.parse(data).filter(r => r[1] > 0)
    chart.current.setOption({
      title: { show: !rows.length, text: 'Nothing to show yet', left: 'center', top: 'middle', textStyle: { color: '#94a3b8', fontSize: 13, fontWeight: 500 } },
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: 0, icon: 'circle', textStyle: { color: '#64748b', fontSize: 11 } },
      series: [{
        type: 'pie', radius: '68%', center: ['50%', '43%'],
        data: rows.map(([name, value, color]) => ({ name, value, itemStyle: { color } })),
        label: { color: '#64748b', formatter: '{c}' },
      }],
    }, true)
  }, [data])

  return <div ref={box} style={{ width: '100%', height: 300 }} role="img" aria-label={label} />
}
