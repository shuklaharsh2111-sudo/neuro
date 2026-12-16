import Holiday from '../models/Holiday.js'

// First start only: fills the calendar with the national holidays that fall on the same date every
// year. Festivals move around, so admin / HR add those from the calendar.
const FIXED = [
  ['01-26', 'Republic Day'],
  ['05-01', 'Maharashtra Day'],
  ['08-15', 'Independence Day'],
  ['10-02', 'Gandhi Jayanti'],
  ['12-25', 'Christmas'],
]

export async function seedHolidays() {
  if ((await Holiday.estimatedDocumentCount()) > 0) return
  const year = new Date().getFullYear()
  const docs = []
  for (const y of [year, year + 1]) {
    for (const [md, name] of FIXED) docs.push({ date: `${y}-${md}`, name, addedBy: 'System' })
  }
  await Holiday.insertMany(docs, { ordered: false }).catch(() => {})
}
