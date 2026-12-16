import { useEffect, useMemo, useRef, useState } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([BarChart, LineChart, PieChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

const COLORS = { present: '#22a447', half: '#dfa51f', absent: '#e5484d', rate: '#6366f1' }
const LABEL = { present: 'Present', half: 'Half day', absent: 'Absent' }

const longDay = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
const shortDay = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })

const pctOf = (n, total) => (total ? Math.round((n / total) * 1000) / 10 : 0)

// Follows the app's light / dark switch so axis text, grid lines and tooltips stay readable.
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

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Counts a number up from its previous value (from 0 on first open) with an ease-out.
function useAnimatedNumber(value, duration = 650) {
  const [display, setDisplay] = useState(0)
  const current = useRef(0)
  useEffect(() => {
    if (prefersReducedMotion()) {
      const raf = requestAnimationFrame(() => {
        current.current = value
        setDisplay(value)
      })
      return () => cancelAnimationFrame(raf)
    }
    const from = current.current
    if (from === value) return
    let raf
    const start = performance.now()
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration)
      const v = from + (value - from) * (1 - Math.pow(1 - p, 3))
      current.current = v
      setDisplay(v)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return display
}

const AnimatedNumber = ({ value, format = (v) => String(Math.round(v)) }) => {
  const v = useAnimatedNumber(value)
  return <>{format(v)}</>
}

const fmtPct = (v) => `${Math.round(v * 10) / 10}%`

// One ECharts canvas. The first setOption plays the opening animation; later ones animate the change.
function EChart({ option, height, label }) {
  const el = useRef(null)
  const chart = useRef(null)

  useEffect(() => {
    const instance = echarts.init(el.current, null, { renderer: 'canvas' })
    chart.current = instance
    const ro = new ResizeObserver(() => instance.resize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      instance.dispose()
      chart.current = null
    }
  }, [])

  useEffect(() => {
    chart.current?.setOption(option)
  }, [option])

  return <div ref={el} role="img" aria-label={label} className="att-chart__canvas" style={{ height }} />
}

// Daily stacked bars + attendance-rate line, and an overall donut with the key facts.
export default function AttendanceCharts({
  rows,
  overviewTitle = 'Month overview',
  overviewNote = 'All working days',
  emptyText = 'No attendance data for this month.',
}) {
  const dark = useIsDark()

  const { days, totals, late } = useMemo(() => {
    const map = new Map()
    const sum = { present: 0, half: 0, absent: 0 }
    let lateCount = 0
    for (const r of rows) {
      for (const d of r.daily) {
        if (!map.has(d.date)) map.set(d.date, { date: d.date, present: 0, half: 0, absent: 0, late: 0 })
        const day = map.get(d.date)
        day[d.status] += 1
        sum[d.status] += 1
        if (d.late && d.status !== 'half') {
          day.late += 1
          lateCount += 1
        }
      }
    }
    const list = [...map.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => {
        const total = d.present + d.half + d.absent
        return { ...d, total, rate: pctOf(d.present + d.half, total) }
      })
    return { days: list, totals: sum, late: lateCount }
  }, [rows])

  const grand = totals.present + totals.half + totals.absent
  const ink = dark ? '#9098a5' : '#6b7280'
  const strong = dark ? '#eef0f4' : '#111827'
  const line = dark ? '#2b2e36' : '#eef1f5'
  const surface = dark ? '#1b1d22' : '#ffffff'
  const animate = !prefersReducedMotion()

  const facts = useMemo(() => {
    if (days.length === 0) return null
    const withPeople = days.filter((d) => d.total > 0)
    if (withPeople.length === 0) return null
    const best = withPeople.reduce((a, b) => (b.rate > a.rate ? b : a))
    const worst = withPeople.reduce((a, b) => (b.rate < a.rate ? b : a))
    const avg = pctOf(totals.present + totals.half, grand)
    return { best, worst, avg, workingDays: days.length }
  }, [days, totals, grand])

  const barOption = useMemo(() => {
    const dense = days.length > 14
    const tipRow = (color, name, value, total) =>
      `<div style="display:flex;align-items:center;justify-content:space-between;gap:18px;margin-top:3px">
         <span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${color};margin-right:6px"></i>${name}</span>
         <b>${value} <span style="opacity:.6;font-weight:400">(${pctOf(value, total)}%)</span></b>
       </div>`
    return {
      animation: animate,
      animationDuration: 900,
      animationEasing: 'cubicOut',
      animationDelay: (i) => Math.min(i * 35, 420),
      animationDurationUpdate: 500,
      textStyle: { fontFamily: 'inherit' },
      grid: { left: 36, right: 40, top: 36, bottom: 8, containLabel: true },
      legend: { top: 0, right: 0, itemWidth: 10, itemHeight: 10, itemGap: 14, textStyle: { color: ink, fontSize: 12 } },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: dark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.05)' } },
        backgroundColor: dark ? '#262a31' : '#ffffff',
        borderColor: line,
        textStyle: { color: strong, fontSize: 12 },
        extraCssText: 'box-shadow:0 8px 24px rgba(0,0,0,.18);border-radius:10px;padding:10px 12px;',
        formatter: (params) => {
          const d = days[params[0].dataIndex]
          return `<div style="min-width:190px">
            <div style="font-weight:600;margin-bottom:4px">${longDay(d.date)}</div>
            ${tipRow(COLORS.present, 'Present', d.present, d.total)}
            ${tipRow(COLORS.half, 'Half day', d.half, d.total)}
            ${tipRow(COLORS.absent, 'Absent', d.absent, d.total)}
            <div style="margin-top:6px;padding-top:6px;border-top:1px solid ${line}">
              <div style="display:flex;justify-content:space-between;gap:18px"><span>Employees counted</span><b>${d.total}</b></div>
              <div style="display:flex;justify-content:space-between;gap:18px;margin-top:3px"><span>Late remarks</span><b>${d.late}</b></div>
              <div style="display:flex;justify-content:space-between;gap:18px;margin-top:3px"><span>Attendance rate</span><b style="color:${COLORS.rate}">${d.rate}%</b></div>
            </div>
          </div>`
        },
      },
      xAxis: {
        type: 'category',
        data: days.map((d) => d.date),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: line } },
        axisLabel: {
          color: ink,
          // Up to a month of days: show every day's label. Longer ranges thin out automatically.
          fontSize: dense ? 10 : 11,
          interval: days.length <= 31 ? 0 : 'auto',
          hideOverlap: days.length > 31,
          formatter: (v) => (dense ? String(Number(v.slice(8))) : shortDay(v).replace(',', '').split(' ').join('\n')),
        },
      },
      yAxis: [
        {
          type: 'value',
          minInterval: 1,
          name: 'Employees',
          nameTextStyle: { color: ink, fontSize: 11, align: 'left' },
          axisLabel: { color: ink, fontSize: 11 },
          splitLine: { lineStyle: { color: line } },
        },
        {
          type: 'value',
          min: 0,
          max: 100,
          interval: 25,
          axisLabel: { color: ink, fontSize: 11, formatter: '{value}%' },
          splitLine: { show: false },
        },
      ],
      // Only the top segment of each stack gets rounded corners.
      series: [
        {
          name: 'Present', type: 'bar', stack: 'day', barMaxWidth: 34,
          itemStyle: { color: COLORS.present }, emphasis: { focus: 'series' },
          data: days.map((d) => ({ value: d.present, itemStyle: { borderRadius: d.half === 0 && d.absent === 0 ? [6, 6, 0, 0] : [0, 0, 0, 0] } })),
        },
        {
          name: 'Half day', type: 'bar', stack: 'day', barMaxWidth: 34,
          itemStyle: { color: COLORS.half }, emphasis: { focus: 'series' },
          data: days.map((d) => ({ value: d.half, itemStyle: { borderRadius: d.absent === 0 ? [6, 6, 0, 0] : [0, 0, 0, 0] } })),
        },
        {
          name: 'Absent',
          type: 'bar',
          stack: 'day',
          barMaxWidth: 34,
          itemStyle: { color: COLORS.absent, borderRadius: [6, 6, 0, 0] },
          emphasis: { focus: 'series' },
          data: days.map((d) => d.absent),
        },
        {
          name: 'Attendance rate',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          showSymbol: !dense,
          lineStyle: { width: 2.5, color: COLORS.rate },
          itemStyle: { color: COLORS.rate, borderColor: surface, borderWidth: 2 },
          animationDuration: 1000,
          animationDelay: (i) => 300 + Math.min(i * 30, 430),
          data: days.map((d) => d.rate),
        },
      ],
    }
  }, [days, animate, dark, ink, strong, line, surface])

  const donutOption = useMemo(() => ({
    animation: animate,
    animationType: 'expansion',
    animationDuration: 1000,
    animationEasing: 'cubicOut',
    animationDurationUpdate: 500,
    textStyle: { fontFamily: 'inherit' },
    tooltip: {
      trigger: 'item',
      backgroundColor: dark ? '#262a31' : '#ffffff',
      borderColor: line,
      textStyle: { color: strong, fontSize: 12 },
      extraCssText: 'box-shadow:0 8px 24px rgba(0,0,0,.18);border-radius:10px;padding:8px 12px;',
      formatter: (p) => `<b>${p.name}</b><br/>${p.value} person-days · ${p.percent}%`,
    },
    series: [
      {
        type: 'pie',
        animationDelay: (i) => 120 + i * 90,
        radius: ['60%', '84%'],
        center: ['50%', '50%'],
        startAngle: 90,
        padAngle: grand ? 2 : 0,
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 8, borderColor: surface, borderWidth: 2 },
        label: { show: false },
        emphasis: { scale: true, scaleSize: 6, itemStyle: { shadowBlur: 14, shadowColor: 'rgba(0,0,0,0.25)' } },
        data: grand
          ? ['present', 'half', 'absent'].map((k) => ({ name: LABEL[k], value: totals[k], itemStyle: { color: COLORS[k] } }))
          : [{ name: 'No data', value: 1, itemStyle: { color: line } }],
      },
    ],
  }), [totals, grand, animate, dark, strong, line, surface])

  return (
    <div className="att-charts att-charts--compact">
      <section className="att-chart att-chart--bars">
        <header>
          <strong>Daily attendance</strong>
          <span>Employees per day · line shows attendance rate</span>
        </header>
        {days.length === 0 ? (
          <p className="muted att-chart__empty">{emptyText}</p>
        ) : (
          <EChart option={barOption} height={210} label="Daily attendance chart" />
        )}
      </section>

      <section className="att-chart att-chart--donut">
        <header>
          <strong>{overviewTitle}</strong>
          <span>{overviewNote}</span>
        </header>
        <div className="att-donut__row">
          <div className="att-donut__wrap">
            {/* Remounts when real data lands (or clears) so the slice expansion only plays then. */}
            <EChart key={grand ? 'data' : 'empty'} option={donutOption} height={122} label="Attendance split" />
            <div className="att-donut__center" aria-hidden="true">
              <strong><AnimatedNumber value={pctOf(totals.present, grand)} format={fmtPct} /></strong>
              <span>present</span>
            </div>
          </div>
          <ul className="att-legend att-legend--rows">
            {['present', 'half', 'absent'].map((k, i) => (
              <li key={k} style={{ '--att-delay': `${i * 70}ms` }}>
                <i style={{ background: COLORS[k] }} />
                <span>{LABEL[k]}</span>
                <b><AnimatedNumber value={totals[k]} /></b>
                <em><AnimatedNumber value={pctOf(totals[k], grand)} format={fmtPct} /></em>
              </li>
            ))}
          </ul>
        </div>
        {facts && (
          <dl className="att-facts att-facts--compact">
            <div className="att-fact-tile" style={{ '--att-delay': '0ms' }}><dt>Working days</dt><dd><AnimatedNumber value={facts.workingDays} /></dd></div>
            <div className="att-fact-tile" style={{ '--att-delay': '60ms' }}><dt>Avg attendance</dt><dd><AnimatedNumber value={facts.avg} format={fmtPct} /></dd></div>
            <div className="att-fact-tile" style={{ '--att-delay': '120ms' }}><dt>Late remarks</dt><dd><AnimatedNumber value={late} /></dd></div>
            <div className="att-fact-line" style={{ '--att-delay': '180ms' }}><dt>Best day</dt><dd>{shortDay(facts.best.date)} · <AnimatedNumber value={facts.best.rate} format={fmtPct} /></dd></div>
            <div className="att-fact-line" style={{ '--att-delay': '240ms' }}><dt>Lowest day</dt><dd>{shortDay(facts.worst.date)} · <AnimatedNumber value={facts.worst.rate} format={fmtPct} /></dd></div>
          </dl>
        )}
      </section>
    </div>
  )
}
