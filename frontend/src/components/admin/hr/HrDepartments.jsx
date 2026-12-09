import { isActiveEmployee } from './hrHelpers'

export default function HrDepartments({ users }) {
  const counts = {}

  users.filter(isActiveEmployee).forEach(u => {
    const dept = u.employment?.department || 'Unassigned'
    counts[dept] = (counts[dept] || 0) + 1
  })

  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1])
  const max = rows[0]?.[1] || 1

  return (
    <section>
      <h2 className="section-title">Headcount by department</h2>

      <div className="hp-card">
        {rows.length === 0 ? (
          <p className="hp-empty">No workforces yet.</p>
        ) : (
          <ul className="hp-bars">
            {rows.map(([dept, count]) => (
              <li key={dept}>
                <span className="hp-bars__label">{dept}</span>

                <div className="hp-bars__track">
                  <div
                    className="hp-bars__fill"
                    style={{ width: `${(count / max) * 100}%` }}
                  />
                </div>

                <strong>{count}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
