import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { getCompanyOverdueTasks } from '../data/dashboardData'

// Team chart: one stacked bar per member. Picking a member turns it into their own donut.
const STAGES = [
  ['new', 'New', '#94a3b8'], ['wip', 'WIP', '#38bdf8'], ['completed', 'Pending', '#fb923c'],
  ['approved', 'Approved', '#34d399'], ['revision', 'Revision', '#fbbf24'], ['rejection', 'Rejected', '#f87171'],
]
const TEXT = '#8a8fa3' // readable on light and dark backgrounds

export default function TeamPerformance({ members, tasks, companies, stageOf, selected, onSelect }) {
  const box = useRef(null)
  const chart = useRef(null)
  const select = useRef(onSelect)

  const rows = members.map((member) => {
    const own = tasks.filter((t) => (t.people || []).some((p) => String(p.id) === member.id))
    const counts = STAGES.map(([id]) => own.filter((t) => stageOf(t) === id).length)
    const overdue = companies.reduce((n, c) => n + getCompanyOverdueTasks(own, c.id).length, 0)
    const rate = own.length ? Math.round((counts[3] / own.length) * 100) : 0
    return { id: member.id, name: member.name, counts, overdue, rate, total: own.length }
  })
  const person = rows.find((r) => r.id === selected)

  useEffect(() => {
    select.current = onSelect
  })

  useEffect(() => {
    const instance = echarts.init(box.current)
    chart.current = instance
    instance.on('click', (e) => { if (e.seriesType === 'bar') select.current(e.data.id) })
    const watch = new ResizeObserver(() => instance.resize())
    watch.observe(box.current)
    return () => { watch.disconnect(); instance.dispose() }
  }, [])

  // The data is compared as text so a re-render with the same numbers does not replay the animation.
  const key = JSON.stringify([rows, selected])
  useEffect(() => {
    const animation = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const base = {
      animation, animationDuration: 900, animationEasing: 'cubicOut',
      color: STAGES.map((s) => s[2]),
      legend: { bottom: 0, icon: 'circle', textStyle: { color: TEXT } },
    }
    const option = person ? {
      ...base,
      title: {
        text: `${person.rate}%`, subtext: `approved\n${person.total} tasks · ${person.overdue} overdue`,
        left: 'center', top: '30%', textStyle: { fontSize: 30, color: TEXT }, subtextStyle: { color: TEXT },
      },
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      series: [{
        type: 'pie', radius: ['55%', '75%'], center: ['50%', '43%'], label: { show: false },
        itemStyle: { borderRadius: 6 }, emphasis: { scaleSize: 10 },
        data: STAGES.map(([, name, color], i) => ({ name, value: person.counts[i], itemStyle: { color } })),
      }],
    } : {
      ...base,
      grid: { left: 8, right: 16, top: 8, bottom: 40, containLabel: true },
      tooltip: {
        trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: (items) => {
          const r = rows[items[0].dataIndex]
          const lines = items.filter((i) => i.value).map((i) => `${i.marker} ${i.seriesName}: <b>${i.value}</b>`)
          return [`<b>${echarts.format.encodeHTML(r.name)}</b>`, ...lines, `${r.rate}% approved · ${r.overdue} overdue`].join('<br>')
        },
      },
      xAxis: { type: 'value', minInterval: 1, axisLabel: { color: TEXT }, splitLine: { lineStyle: { opacity: 0.2 } } },
      yAxis: {
        type: 'category', inverse: true, data: rows.map((r) => r.name),
        axisLabel: { color: TEXT, width: 110, overflow: 'truncate' }, axisLine: { show: false }, axisTick: { show: false },
      },
      series: STAGES.map(([, name], s) => ({
        name, type: 'bar', stack: 'tasks', barMaxWidth: 22, cursor: 'pointer',
        emphasis: { focus: 'series' }, animationDelay: (i) => i * 120 + s * 60,
        data: rows.map((r) => ({ value: r.counts[s], id: r.id })),
      })),
    }
    chart.current.setOption(option, true)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  // Tall enough for every member's bar.
  const height = person ? 280 : Math.max(220, rows.length * 38 + 80)

  return (
    <section className="tp-section">
      <header>
        <h2>Team Performance</h2>
        <span>{person ? person.name : 'Click a bar to open a member'}</span>
        {person && <button type="button" onClick={() => onSelect('')}>← All team</button>}
      </header>
      <div className="tp-card" style={{ padding: 12 }}>
        <div ref={box} style={{ height }} />
      </div>
    </section>
  )
}
