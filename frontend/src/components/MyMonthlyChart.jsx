import { useEffect, useMemo, useRef, useState } from 'react'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, MarkLineComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([BarChart, GridComponent, MarkLineComponent, TooltipComponent, CanvasRenderer])

// One colour per status, [top, bottom] for the bar gradient.
const TONE = {
  present: { name: 'Present', top: '#4ade80', bottom: '#1f9d45' },
  late: { name: 'Late', top: '#fbbf24', bottom: '#d98a06' },
  half: { name: 'Half day', top: '#fb923c', bottom: '#d9601a' },
  leave: { name: 'On leave', top: '#7dd3fc', bottom: '#2f8fd8' },
  absent: { name: 'Absent', top: '#fb7185', bottom: '#d6303f' },
  upcoming: { name: 'Upcoming', top: '#e5e7eb', bottom: '#d1d5db' },
  off: { name: 'Day off', top: '#eef0f3', bottom: '#dfe3e8' },
}

const toneOf = (status) => {
  if (status === 'Present') return 'present'
  if (status === 'Late') return 'late'
  if (status === 'Half Day' || status === 'Half Day Leave') return 'half'
  if (status === 'On Leave') return 'leave'
  return 'absent'
}

const TARGET_HOURS = 8
const pad = (n) => String(n).padStart(2, '0')
const todayKey = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const longDay = (v) =>
  new Date(`${v}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long' })
const weekday = (v) => new Date(`${v}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short' })

function useIsDark() {
  const read = () => document.documentElement.getAttribute('data-theme') === 'dark'
  const [dark, setDark] = useState(read)
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(read()))
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])
  return dark
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const grad = (tone) =>
  new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color: tone.top },
    { offset: 1, color: tone.bottom },
  ])

// Every working day of the month gets a bar: height = hours worked, colour = status.
export default function MyMonthlyChart({ days = [], month }) {
  const dark = useIsDark()
  const el = useRef(null)
  const chart = useRef(null)
  const today = todayKey()

  // Every calendar day of the month gets a bar. Days the server leaves out (weekly offs) show as "Day off".
  const rows = useMemo(() => {
    const ym = month || days[0]?.date?.slice(0, 7)
    if (!ym) return []
    const [y, m] = ym.split('-').map(Number)
    const last = new Date(y, m, 0).getDate()
    const byDate = new Map(days.map((d) => [d.date, d]))
    const list = []
    for (let n = 1; n <= last; n += 1) {
      const date = `${ym}-${pad(n)}`
      const d = byDate.get(date)
      if (!d) {
        list.push({ date, off: true, tone: 'off', upcoming: false, hours: 0, status: 'Day off' })
        continue
      }
      const upcoming = date > today
      const hours = Math.round(((d.minutes || 0) / 60) * 10) / 10
      list.push({ ...d, tone: upcoming ? 'upcoming' : toneOf(d.status), upcoming, hours })
    }
    return list
  }, [days, month, today])

  const stats = useMemo(() => {
    const past = rows.filter((r) => !r.upcoming && !r.off)
    const count = (t) => past.filter((r) => r.tone === t).length
    const worked = past.filter((r) => r.hours > 0)
    const avg = worked.length ? worked.reduce((s, r) => s + r.hours, 0) / worked.length : 0
    return {
      present: count('present'),
      late: count('late'),
      absent: count('absent'),
      avg: Math.round(avg * 10) / 10,
    }
  }, [rows])

  const ink = dark ? '#9098a5' : '#6b7280'
  const strong = dark ? '#eef0f4' : '#111827'
  const line = dark ? '#2b2e36' : '#eef1f5'

  const option = useMemo(() => {
    // Days with no hours (absent / leave / upcoming) still get a short stub so no day is missing.
    const stub = 0.45
    const animate = !reducedMotion()
    return {
      animation: animate,
      animationDuration: 800,
      animationEasing: 'cubicOut',
      animationDelay: (i) => Math.min(i * 28, 500),
      textStyle: { fontFamily: 'inherit' },
      grid: { left: 4, right: 12, top: 28, bottom: 4, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: dark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.05)' } },
        backgroundColor: dark ? '#262a31' : '#ffffff',
        borderColor: line,
        textStyle: { color: strong, fontSize: 12 },
        extraCssText: 'box-shadow:0 8px 24px rgba(0,0,0,.18);border-radius:10px;padding:10px 12px;',
        formatter: (params) => {
          const r = rows[params[0].dataIndex]
          const t = TONE[r.tone]
          const meta = (label, value) =>
            `<div style="display:flex;justify-content:space-between;gap:18px;margin-top:3px"><span style="opacity:.65">${label}</span><b>${value}</b></div>`
          return `<div style="min-width:170px">
            <div style="font-weight:600;margin-bottom:6px">${longDay(r.date)}</div>
            <div style="display:flex;align-items:center;gap:6px"><i style="width:9px;height:9px;border-radius:50%;background:${t.bottom}"></i>${r.upcoming ? 'Upcoming' : r.status}</div>
            ${r.upcoming || r.off ? '' : meta('Login', r.loginTime) + meta('Logout', r.logoutTime) + meta('Worked', r.workingHours)}
          </div>`
        },
      },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.date),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: line } },
        axisLabel: {
          color: ink,
          fontSize: 10,
          interval: 0,
          hideOverlap: false,
          formatter: (v) => `${Number(v.slice(8))}\n{w|${weekday(v)[0]}}`,
          rich: { w: { color: dark ? '#6b7280' : '#b4bac4', fontSize: 9, lineHeight: 14 } },
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: (v) => Math.max(10, Math.ceil(v.max)),
        interval: 2,
        axisLabel: { color: ink, fontSize: 11, formatter: '{value}h' },
        splitLine: { lineStyle: { color: line, type: 'dashed' } },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 22,
          barCategoryGap: '24%',
          emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.22)' } },
          data: rows.map((r) => ({
            value: r.hours > 0 ? r.hours : r.off ? stub * 0.6 : stub,
            itemStyle: {
              color: grad(TONE[r.tone]),
              opacity: r.hours > 0 ? 1 : r.off ? 0.6 : r.upcoming ? 0.55 : 0.7,
              borderRadius: [6, 6, 2, 2],
              borderColor: r.date === today ? strong : 'transparent',
              borderWidth: r.date === today ? 1.5 : 0,
            },
          })),
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: dark ? '#6b7280' : '#9ca3af', type: 'dashed', width: 1 },
            label: { formatter: `${TARGET_HOURS}h target`, color: ink, fontSize: 10, position: 'insideEndTop' },
            data: [{ yAxis: TARGET_HOURS }],
          },
        },
      ],
    }
  }, [rows, dark, ink, strong, line, today])

  const empty = rows.length === 0

  useEffect(() => {
    if (empty || !el.current) return undefined
    const instance = echarts.init(el.current, null, { renderer: 'canvas' })
    chart.current = instance
    const ro = new ResizeObserver(() => instance.resize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      instance.dispose()
      chart.current = null
    }
  }, [empty])

  useEffect(() => {
    chart.current?.setOption(option, true)
  }, [option, empty])

  const legend = ['present', 'late', 'half', 'leave', 'absent', 'off']

  return (
    <div className="my-att-chart">
      <div className="my-att-chart__stats">
        <div><b>{stats.present}</b><span>On time</span></div>
        <div><b>{stats.late}</b><span>Late</span></div>
        <div><b>{stats.absent}</b><span>Absent</span></div>
        <div><b>{stats.avg}h</b><span>Avg / day</span></div>
        <ul className="my-att-chart__legend">
          {legend.map((k) => (
            <li key={k}><i style={{ background: TONE[k].bottom }} />{TONE[k].name}</li>
          ))}
        </ul>
      </div>
      {empty ? (
        <p className="my-att-empty">No attendance data for this month.</p>
      ) : (
        <div ref={el} role="img" aria-label="Daily working hours this month" className="my-att-chart__canvas" />
      )}
    </div>
  )
}
