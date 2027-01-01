import { getBrandHealth, HEALTH_META } from '../../data/dashboardData'

// Each brand under its health colour, worst first. The rules are in getTaskHealth (data/dashboardData.js).
const ORDER = ['critical', 'watch', 'healthy', 'idle']

export default function BrandHealth({ companies, tasks }) {
    const rows = companies.map(c => {
        const id = String(c.id || c._id)
        return { id, name: c.name, ...getBrandHealth(tasks, id) }
    })

    return (
        <section className="cs-task-box cs-brand-health-box">
            <div className="cs-box-header">
                <div>
                    <span className="cs-panel-eyebrow">PORTFOLIO STATUS</span>
                    <h3>Brand Health</h3>
                </div>
                <span className="cs-task-total">{rows.length}</span>
            </div>

            <div className="cs-health-grid">
                {ORDER.map(key => {
                    const list = rows.filter(r => r.key === key)
                    return (
                        <div key={key} className="cs-health-col" style={{ '--tone': HEALTH_META[key].color }}>
                            <h4>{HEALTH_META[key].label}<b>{list.length}</b></h4>
                            <ul>
                                {list.map(r => (
                                    <li key={r.id}>
                                        <strong>{r.name}</strong>
                                        <small>{r.detail}</small>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )
                })}
            </div>
        </section>
    )
}
