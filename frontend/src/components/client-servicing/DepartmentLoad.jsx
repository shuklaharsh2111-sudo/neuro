import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

const escape = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')

// "My Team": open tasks per department as a mountain (area) graph, with each one's share of the workload.
export default function DepartmentLoad({ brandId, tasks }) {
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  const box = useRef(null)
  const chart = useRef(null)

  // `tasks` is a dependency so the graph reloads after a task is saved.
  useEffect(() => {
    let live = true
    axios.get('/api/tasks/department-load', { params: brandId ? { company: brandId } : {}, withCredentials: true })
      .then(({ data }) => { if (live) { setRows(data); setError('') } })
      .catch((err) => { if (live) { setRows([]); setError(err.response?.data?.message || 'Could not load the team workload') } })
    return () => { live = false }
  }, [brandId, tasks])

  const total = rows.reduce((n, r) => n + r.tasks, 0)
  const share = (n) => (total ? Math.round((n / total) * 100) : 0)

  useEffect(() => {
    chart.current = echarts.init(box.current)
    const resize = new ResizeObserver(() => chart.current?.resize())
    resize.observe(box.current)
    return () => { resize.disconnect(); chart.current.dispose(); chart.current = null }
  }, [])

  useEffect(() => {
    const sum = rows.reduce((n, r) => n + r.tasks, 0)
    const pct = (n) => (sum ? Math.round((n / sum) * 100) : 0)
    chart.current.setOption({
      grid: { left: 40, right: 40, top: 46, bottom: 44 },
      tooltip: {
        trigger: 'axis',
        formatter: ([p]) => `${escape(p.name)}<br/><b>${p.value}</b> open tasks (${pct(p.value)}%)`,
      },
      xAxis: {
        type: 'category', boundaryGap: false, data: rows.map((r) => r.department),
        axisTick: { show: false },
        axisLabel: { interval: 0, width: 90, overflow: 'break', color: '#64748b' },
      },
      yAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { color: 'rgba(148,163,184,.2)' } } },
      series: [{
        type: 'line', smooth: 0.4, smoothMonotone: 'x', symbolSize: 8,
        data: rows.map((r) => r.tasks),
        color: '#6366f1',
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [{ offset: 0, color: 'rgba(99,102,241,.55)' }, { offset: 1, color: 'rgba(99,102,241,.04)' }],
          },
        },
        label: { show: true, position: 'top', color: '#6366f1', fontWeight: 700, formatter: (p) => `${p.value} · ${pct(p.value)}%` },
      }],
    }, true)
  }, [rows])

  return (
    <section className="cs-task-box cs-team">
      <div className="cs-box-header">
        <div>
          <span className="cs-panel-eyebrow">DEPARTMENT WORKLOAD</span>
          <h3>My Team</h3>
        </div>
        <span className="cs-task-total">{total}</span>
      </div>
      {error && <div className="cs-box-empty">{error}</div>}
      {!error && !rows.length && <div className="cs-box-empty">No department tasks yet.</div>}
      {/* Kept in the page so the chart always has its element. */}
      <div ref={box} className="cs-team-chart" style={{ display: rows.length ? 'block' : 'none' }} role="img" aria-label="Open tasks per department" />
      <ul className="cs-team-list">
        {rows.map((r) => (
          <li key={r.department}>{r.department}: <strong>{r.tasks}</strong> ({share(r.tasks)}%)</li>
        ))}
      </ul>
    </section>
  )
}
