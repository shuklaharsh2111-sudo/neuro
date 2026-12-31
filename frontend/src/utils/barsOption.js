// Chart settings for the column graphs. rows: [label, count, hex colour]
export function barsOption(rows) {
  const total = rows.reduce((n, r) => n + r[1], 0)
  const fade = (from, to) => ({
    type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
    colorStops: [{ offset: 0, color: from }, { offset: 1, color: to }],
  })
  return {
    animationDuration: 1100,
    animationEasing: 'cubicOut',
    animationDelay: i => i * 120,
    animationDurationUpdate: 600,
    grid: { left: 8, right: 8, top: 52, bottom: 30 },
    tooltip: {
      trigger: 'item', borderWidth: 0, backgroundColor: '#0f172a', textStyle: { color: '#fff', fontSize: 12 },
      formatter: p => `${p.name}<br/><b>${p.value}</b> of ${total} tasks`,
    },
    xAxis: {
      type: 'category', data: rows.map(r => r[0]),
      axisLine: { lineStyle: { color: 'rgba(148,163,184,.3)' } }, axisTick: { show: false },
      axisLabel: { interval: 0, color: '#64748b', fontSize: 12, fontWeight: 600, margin: 12 },
    },
    // Room above the tallest bar for its label.
    yAxis: { type: 'value', show: false, max: Math.max(1, ...rows.map(r => r[1])) },
    series: [{
      type: 'bar', barWidth: '42%', barMaxWidth: 54, barMinHeight: 4,
      showBackground: true,
      backgroundStyle: { color: 'rgba(148,163,184,.12)', borderRadius: 12 },
      data: rows.map(([, value, color]) => ({
        value,
        itemStyle: { color: fade(color, `${color}55`), borderRadius: 12, shadowColor: `${color}55`, shadowBlur: 10, shadowOffsetY: 4 },
        emphasis: { itemStyle: { color, shadowBlur: 18 } },
        label: { rich: { n: { color, fontSize: 18, fontWeight: 700, lineHeight: 22, align: 'center' } } },
      })),
      label: {
        show: true, position: 'top', distance: 8,
        formatter: p => `{n|${p.value}}\n{s|${total ? Math.round((p.value / total) * 100) : 0}%}`,
        rich: { s: { color: '#94a3b8', fontSize: 11, lineHeight: 14, align: 'center' } },
      },
    }],
  }
}
