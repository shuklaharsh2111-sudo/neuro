// Unique service + platform pairs from all of a brand's accounts.
export function scopeOf(brand) {
  const found = new Map()
  for (const account of brand?.accounts || []) {
    for (const row of account?.scopeOfWork || []) {
      const service = String(row?.service || '').trim()
      const platform = String(row?.platform || '').trim()
      if (service) found.set(`${service}|${platform}`, { service, platform })
    }
  }
  return [...found.values()]
}
