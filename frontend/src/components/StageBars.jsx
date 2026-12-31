import { useEffect, useRef } from 'react'
import { barsOption } from '../utils/barsOption'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])

// Animated bar chart: one bar per column, with its count and share.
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
    chart.current.setOption(barsOption(JSON.parse(data)))
  }, [data])

  return <div ref={box} style={{ width: '100%', height: 240 }} role="img" aria-label="Tasks per column" />
}
