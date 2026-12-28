// Unique service + platform pairs from all of a brand's accounts.
export function scopeOf(brand) {
  const found = new Map()
  for (const account of brand?.accounts || []) {
    for (const row of account?.scopeOfWork || []) {
      const service = String(row?.service || '').trim()
      const platform = String(row?.platform || '').trim()
      if (!service) continue
      const key = `${service}|${platform}`
      // TAT in days; if the same pair is listed twice, the longer one wins.
      const tat = Math.max(Math.ceil(Number(row?.tat) || 0), found.get(key)?.tat || 0)
      // Departments that verify this type, in order. Rows saved earlier have a single `department`.
      const departments = [...new Set([
        ...(found.get(key)?.departments || []),
        ...[].concat(row?.departments?.length ? row.departments : row?.department || [])
          .map((d) => String(d).trim()).filter(Boolean),
      ])]
      found.set(key, { service, platform, departments, tat })
    }
  }
  return [...found.values()]
}
