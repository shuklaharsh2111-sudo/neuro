// Shared chart primitives for the dashboards (admin + HR).
// Lightweight, dependency-free: plain SVG for the donut, flex boxes for bars.

import { C } from './dashChartColors'

const sum = (row, parts) => parts.reduce((total, part) => total + (row[part.key] || 0), 0)

export const Empty = ({ text }) => <div className="sc-empty">{text}</div>

export function Legend({ items }) {
  return (
    <ul className="sc-legend">
      {items.map((item) => (
        <li key={item.label}>
          <span className="sc-dot" style={{ background: item.color }} />
          <span className="sc-legend__label">{item.label}</span>
          <strong className="sc-legend__value">{item.value}</strong>
        </li>
      ))}
    </ul>
  )
}

export function Donut({ slices, center, sub }) {
  const size = 132
  const radius = 52
  const stroke = 15
  const circumference = 2 * Math.PI * radius
  const total = slices.reduce((a, slice) => a + (slice.value || 0), 0)

  let offset = 0

  return (
    <div className="sc-donut-wrap" style={{ width: size, height: size }}>
      <svg className="sc-donut" viewBox="0 0 132 132" role="img" aria-label={sub || 'Chart'}>
        <circle
          cx="66"
          cy="66"
          r={radius}
          fill="none"
          stroke={C.track}
          strokeWidth={stroke}
        />

        {total > 0 &&
          slices.map((slice) => {
            const value = slice.value || 0
            const length = (value / total) * circumference
            const dash = `${Math.max(0, length - 2)} ${circumference - Math.max(0, length - 2)}`
            const element = (
              <circle
                key={slice.label}
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={stroke}
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
                transform="rotate(-90 66 66)"
              />
            )
            offset += length
            return element
          })}
      </svg>

      <div className="sc-donut-center">
        <strong>{center}</strong>
        <span>{sub}</span>
      </div>
    </div>
  )
}

export function Bars({ groups, parts }) {
  const max = Math.max(1, ...groups.map((group) => sum(group, parts)))

  return (
    <div className="sc-bars" style={{ '--sc-cols': groups.length }}>
      {groups.map((group) => {
        const total = sum(group, parts)

        return (
          <div className="sc-bars__group" key={group.label}>
            <span className="sc-bars__value">{total}</span>
            <div className="sc-bars__track">
              <div
                className="sc-bars__stack"
                style={{ height: `${(total / max) * 100}%` }}
                title={`${group.label}: ${total}`}
              >
                {parts.map((part) => {
                  const value = group[part.key] || 0
                  if (!value) return null

                  return (
                    <span
                      key={part.key}
                      style={{ flex: value, background: part.color }}
                    />
                  )
                })}
              </div>
            </div>
            <span className="sc-bars__label">{group.label}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Rows({ rows, parts }) {
  const max = Math.max(1, ...rows.map((row) => sum(row, parts)))

  return (
    <ul className="sc-rows">
      {rows.map((row) => {
        const total = sum(row, parts)

        return (
          <li key={row.label}>
            <span className="sc-rows__label" title={row.label}>{row.label}</span>
            <div className="sc-rows__track">
              <div
                className="sc-rows__fill"
                style={{
                  width: `${(total / max) * 100}%`,
                  background: parts[0]?.color || C.orange
                }}
              />
            </div>
            <strong className="sc-rows__value">{total}</strong>
          </li>
        )
      })}
    </ul>
  )
}
