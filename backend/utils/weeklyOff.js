import WeeklyOff from '../models/WeeklyOff.js'
import { weekday } from './attendanceTime.js'

// Preset: every Sunday, plus the 2nd and 4th Saturday of each month.
export const DEFAULT_RULES = [
  { day: 0, weeks: [] },
  { day: 6, weeks: [2, 4] },
]

const REFRESH_MS = 30_000
let cache = DEFAULT_RULES
let loadedAt = 0

// Checks and tidies a rule list from the client. Returns { rules } or { error }.
export function cleanRules(input) {
  if (!Array.isArray(input)) return { error: 'Weekly off must be a list of rules' }
  const seen = new Set()
  const rules = []
  for (const r of input) {
    const day = Number(r?.day)
    if (!Number.isInteger(day) || day < 0 || day > 6) return { error: 'Pick a valid weekday' }
    if (seen.has(day)) return { error: 'Each weekday can only be listed once' }
    seen.add(day)
    const rawWeeks = Array.isArray(r?.weeks) ? r.weeks : []
    const weeks = [...new Set(rawWeeks.map(Number))].sort((a, b) => a - b)
    if (weeks.some((w) => !Number.isInteger(w) || w < 1 || w > 5)) {
      return { error: 'Weeks must be between 1st and 5th' }
    }
    // Ticking all five weeks is the same as "every week".
    rules.push({ day, weeks: weeks.length === 5 ? [] : weeks })
  }
  if (rules.filter((r) => r.weeks.length === 0).length === 7) {
    return { error: 'At least one weekday must be a working day' }
  }
  return { rules }
}

// Reads the saved rule (or the preset when nothing has been saved yet) into the in-memory copy.
export async function loadWeeklyOff() {
  const doc = await WeeklyOff.findOne({ key: 'company' }).lean()
  cache = doc ? doc.rules.map((r) => ({ day: r.day, weeks: [...(r.weeks || [])] })) : DEFAULT_RULES
  loadedAt = Date.now()
  return cache
}

export async function saveWeeklyOff(rules, updatedBy = '') {
  await WeeklyOff.findOneAndUpdate(
    { key: 'company' },
    { rules, updatedBy },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  )
  cache = rules
  loadedAt = Date.now()
  return cache
}

// Sync on purpose, so the day-counting code does not have to become async. The copy refreshes
// itself in the background so several servers stay in step within about half a minute.
export function getWeeklyOff() {
  if (Date.now() - loadedAt > REFRESH_MS) {
    loadedAt = Date.now()
    loadWeeklyOff().catch(() => {})
  }
  return cache
}

// Is this calendar day (YYYY-MM-DD) a weekly off?
export function isWeeklyOff(dayKey, rules = getWeeklyOff()) {
  const rule = rules.find((r) => r.day === weekday(dayKey))
  if (!rule) return false
  if (!rule.weeks.length) return true
  const nth = Math.ceil(Number(dayKey.slice(8, 10)) / 7) // 1st..5th occurrence of that weekday
  return rule.weeks.includes(nth)
}
