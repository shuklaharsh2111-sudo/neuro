// Weekly-off rules, same shape as the server: [{ day: 0..6 (0 = Sunday), weeks: [1..5] }].
// An empty `weeks` list means every week; a weekday with no rule is a working day.
// Keep the preset in step with DEFAULT_RULES in backend/utils/weeklyOff.js.
export const DEFAULT_RULES = [
  { day: 0, weeks: [] },
  { day: 6, weeks: [2, 4] },
]

// Monday first, as in the calendar.
export const WEEKDAYS = [
  { day: 1, name: 'Monday' },
  { day: 2, name: 'Tuesday' },
  { day: 3, name: 'Wednesday' },
  { day: 4, name: 'Thursday' },
  { day: 5, name: 'Friday' },
  { day: 6, name: 'Saturday' },
  { day: 0, name: 'Sunday' },
]

export const WEEK_LABELS = ['1st', '2nd', '3rd', '4th', '5th']

export function isWeeklyOff(iso, rules = DEFAULT_RULES) {
  const rule = rules.find((r) => r.day === new Date(`${iso}T12:00:00`).getDay())
  if (!rule) return false
  if (!rule.weeks.length) return true
  return rule.weeks.includes(Math.ceil(Number(iso.slice(8, 10)) / 7))
}

// "Sundays, 2nd & 4th Saturdays"
export function describeRules(rules) {
  const parts = WEEKDAYS.filter((w) => rules.some((r) => r.day === w.day)).map((w) => {
    const { weeks } = rules.find((r) => r.day === w.day)
    if (!weeks.length) return `${w.name}s`
    return `${weeks.map((n) => WEEK_LABELS[n - 1]).join(' & ')} ${w.name}s`
  })
  return parts.length ? parts.join(', ') : 'None'
}
