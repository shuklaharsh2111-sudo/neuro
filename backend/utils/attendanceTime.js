// Calendar-day helpers. Attendance days are bucketed in one fixed timezone
// (ATTENDANCE_TZ, default India) so results don't depend on where the server runs.
// Env vars are read lazily because dotenv may load after imports are evaluated.

const DAY_MS = 86400000
const DEFAULT_TZ = 'Asia/Kolkata'

let cached = { requested: null, tz: DEFAULT_TZ, fmt: null }

function formatter() {
  const requested = process.env.ATTENDANCE_TZ || DEFAULT_TZ
  if (cached.requested !== requested) {
    const make = (tz) =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    try {
      cached = { requested, tz: requested, fmt: make(requested) }
    } catch {
      cached = { requested, tz: DEFAULT_TZ, fmt: make(DEFAULT_TZ) } // invalid tz name
    }
  }
  return cached
}

export const timeZone = () => formatter().tz

// -> { dayKey: 'YYYY-MM-DD', minutes: minutes since local midnight }
export function localParts(date) {
  const p = Object.fromEntries(
    formatter()
      .fmt.formatToParts(new Date(date))
      .map((x) => [x.type, x.value])
  )
  return {
    dayKey: `${p.year}-${p.month}-${p.day}`,
    minutes: Number(p.hour) * 60 + Number(p.minute),
  }
}

function cutoff(envName, fallback) {
  const re = /^([01]?\d|2[0-3]):([0-5]\d)$/
  const m = re.exec(process.env[envName] || fallback) || re.exec(fallback)
  const h = Number(m[1])
  const min = Number(m[2])
  return { label: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`, minutes: h * 60 + min }
}

export const lateAfter = () => cutoff('LATE_AFTER', '10:30')

// A first login at or after this time (default 12:00 PM) counts as a half day.
export const halfDayAfter = () => cutoff('HALF_DAY_AFTER', '12:00')

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

const utcOf = (dayKey) => {
  const [y, m, d] = dayKey.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

// "2026-02-30" matches the regex but is not a real day.
export function isRealDate(str) {
  if (!DATE_RE.test(str)) return false
  const dt = new Date(utcOf(str))
  const [y, m, d] = str.split('-').map(Number)
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export const weekday = (dayKey) => new Date(utcOf(dayKey)).getUTCDay() // 0 = Sunday

export function monthDays(month) {
  const [y, m] = month.split('-').map(Number)
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
}

// Wide UTC window that surely contains every instant of local days from..to
// (timezone offsets are < 1 day). Callers then filter by exact local day.
export const windowFor = (fromKey, toKey) => ({
  $gte: new Date(utcOf(fromKey) - DAY_MS),
  $lt: new Date(utcOf(toKey) + 2 * DAY_MS),
})
