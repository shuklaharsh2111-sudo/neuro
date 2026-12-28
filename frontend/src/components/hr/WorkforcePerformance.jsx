
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { getTaskHealth } from '../../data/dashboardData'
import { isMine } from '../../utils/myTasks'
import '../../styles/taskboard.css'
import '../../styles/hremp_perf.css'

const ROW = 58
const STORE = 'neuro.workforceZoneTrail'
const REFRESH_MS = 30000

const ZONES = [
    { key: 'critical', name: 'Threat', note: 'Critical / Blocked', color: '#dc2626' },
    { key: 'watch', name: 'War', note: 'In Progress', color: '#0284c7' },
    { key: 'healthy', name: 'Safe', note: 'Healthy / Ready', color: '#059669' },
]

const centre = zone => ((zone + 0.5) * 100) / ZONES.length

function readTrail() {
    try {
        return JSON.parse(localStorage.getItem(STORE)) || {}
    } catch {
        return {}
    }
}

function Avatar({ user }) {
    const photo = user.avatar || user.profilePhoto || user.photo

    return photo
        ? <img className="pz-logo" src={photo} alt="" />
        : <span className="pz-logo" style={{ background: '#475569' }}>
            {(user.name || user.fullName || '?').slice(0, 1).toUpperCase()}
        </span>
}

function StatCard({ label, value, color, note }) {
    return (
        <div style={{
            padding: '18px',
            border: '1px solid var(--line, #e5e7eb)',
            borderRadius: 14,
            background: 'var(--surface, #fff)',
            minWidth: 0,
        }}>
            <div style={{ color: '#64748b', fontSize: 13, fontWeight: 600 }}>{label}</div>
            <div style={{ fontSize: 27, fontWeight: 750, color, marginTop: 7 }}>{value}</div>
            {note && <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 3 }}>{note}</div>}
        </div>
    )
}

export default function WorkforcePerformance({ users = [] }) {
    const [tasks, setTasks] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [trail, setTrail] = useState(readTrail)

    useEffect(() => {
        let cancelled = false


        const loadTasks = async () => {
            try {
                const { data } = await axios.get('/api/tasks/workforce', {
                    withCredentials: true,
                })

                if (!cancelled) {
                    setTasks(Array.isArray(data) ? data : [])
                    setError('')
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.response?.data?.message || err.message || 'Could not load workforce tasks.')
                }
            } finally {
                if (!cancelled) setLoading(false)
            }
        }


        loadTasks()
        const timer = setInterval(loadTasks, REFRESH_MS)

        return () => {
            cancelled = true
            clearInterval(timer)
        }
    }, [])

    const people = useMemo(() => users.map((user, index) => {
        const userId = String(user._id || user.id || '')
        const userTasks = tasks.filter(task => isMine(task, user))
        const health = getTaskHealth(userTasks)
        const zone = ZONES.findIndex(item => item.key === health.key)

        return {
            id: userId || String(index),
            user,
            health,
            zone,
            taskCount: userTasks.length,
        }
    }), [users, tasks])

    const counts = useMemo(() => ({
        critical: people.filter(person => person.zone === 0).length,
        watch: people.filter(person => person.zone === 1).length,
        healthy: people.filter(person => person.zone === 2).length,
        idle: people.filter(person => person.zone < 0).length,
    }), [people])

    const totalAssignedTasks = people.reduce((sum, person) => sum + person.taskCount, 0)

    useEffect(() => {
        setTrail(previous => {
            let changed = false
            const next = { ...previous }

            people.filter(person => person.zone >= 0).forEach(person => {
                if (next[person.id]?.to !== person.zone) {
                    next[person.id] = {
                        from: next[person.id]?.to ?? person.zone,
                        to: person.zone,
                    }
                    changed = true
                }
            })

            return changed ? next : previous
        })
    }, [people])

    useEffect(() => {
        try {
            localStorage.setItem(STORE, JSON.stringify(trail))
        } catch {
            // Storage unavailable.
        }
    }, [trail])

    const rows = people
        .filter(person => person.zone >= 0)
        .map((person, index) => ({
            ...person,
            from: trail[person.id]?.from ?? person.zone,
            y: index * ROW + ROW / 2,
        }))

    const height = Math.max(rows.length * ROW, 200)

    const grouped = [
        { ...ZONES[0], people: people.filter(person => person.zone === 0) },
        { ...ZONES[1], people: people.filter(person => person.zone === 1) },
        { ...ZONES[2], people: people.filter(person => person.zone === 2) },
        {
            key: 'idle',
            name: 'No Tasks',
            note: 'No assigned tasks',
            color: '#64748b',
            people: people.filter(person => person.zone < 0),
        },
    ]

    if (loading) return <p className="muted">Loading workforce performance…</p>
    if (error) return <p className="form-error">{error}</p>

    return (
        <div className="pz" style={{ display: 'block' }}>
            <div className="pz-col">
                <header className="pz-title">
                    <h2>Workforce Performance</h2>
                    <span className="pz-pill">{users.length} employees</span>
                </header>

                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                    gap: 14,
                    marginBottom: 22,
                }}>
                    <StatCard label="Total Employees" value={users.length} color="#3949ab" />
                    <StatCard label="Threat Zone" value={counts.critical} color="#dc2626" note="Critical / Blocked" />
                    <StatCard label="War Zone" value={counts.watch} color="#0284c7" note="Needs attention" />
                    <StatCard label="Safe Zone" value={counts.healthy} color="#059669" note="Healthy / Ready" />
                    <StatCard label="No Tasks" value={counts.idle} color="#64748b" note="No assigned tasks" />
                </div>

                <header className="pz-title">
                    <h2>Performance Zone Overview</h2>
                    <span className="pz-pill">{totalAssignedTasks} assigned tasks</span>
                    <span className="pz-legend">
                        {ZONES.map(zone => (
                            <span key={zone.key}>
                                <i style={{ background: zone.color }} />
                                {zone.name}
                            </span>
                        ))}
                    </span>
                </header>

                <section className="tb-card pz-card">
                    <div className="pz-graph">
                        <div className="pz-zones">
                            {ZONES.map((zone, index) => (
                                <div key={zone.key} className="pz-zone" style={{ '--zone': zone.color }}>
                                    <h3>
                                        {zone.name.toUpperCase()} ZONE
                                        <b>{counts[zone.key === 'critical' ? 'critical' : zone.key === 'watch' ? 'watch' : 'healthy']}</b>
                                    </h3>
                                    <p>{zone.note}</p>
                                </div>
                            ))}
                        </div>

                        <div className="pz-plot" style={{ height }}>
                            <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
                                {rows.filter(row => row.from !== row.zone).map(row => (
                                    <path
                                        key={`${row.id}-${row.from}-${row.zone}`}
                                        className="pz-trail"
                                        stroke={ZONES[row.zone].color}
                                        d={`M ${centre(row.from) - 9} ${row.y - 8} Q ${(centre(row.from) + centre(row.zone)) / 2} ${row.y + 10} ${centre(row.zone)} ${row.y}`}
                                    />
                                ))}
                            </svg>

                            {rows.map(row => (
                                <div key={row.id}>
                                    {row.from !== row.zone && (
                                        <i
                                            className="pz-dot"
                                            style={{
                                                background: ZONES[row.zone].color,
                                                left: `${centre(row.from) - 9}%`,
                                                top: row.y - 8,
                                            }}
                                        />
                                    )}

                                    <div
                                        className="pz-badge"
                                        title={row.health.detail}
                                        style={{
                                            '--zone': ZONES[row.zone].color,
                                            left: `${centre(row.zone)}%`,
                                            top: row.y,
                                        }}
                                    >
                                        <Avatar user={row.user} />
                                        <span>
                                            <strong>{row.user.name || row.user.fullName || 'Employee'}</strong>
                                            <small>
                                                {row.from !== row.zone
                                                    ? `${ZONES[row.from].name} → ${ZONES[row.zone].name}`
                                                    : ZONES[row.zone].name}
                                            </small>
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <footer className="pz-foot">
                        <span>Based on each employee's assigned tasks.</span>
                        <span>Live trail history</span>
                    </footer>
                </section>

                <header className="pz-title" style={{ marginTop: 26 }}>
                    <h2>Employee-wise Performance</h2>
                    <span className="pz-pill">{people.length} employees</span>
                </header>

                <div style={{ display: 'grid', gap: 16 }}>
                    {grouped.map(group => (
                        <section
                            key={group.key}
                            className="tb-card"
                            style={{ padding: 18, borderTop: `3px solid ${group.color}` }}
                        >
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 12,
                                marginBottom: 14,
                            }}>
                                <div>
                                    <h3 style={{ margin: 0, color: group.color }}>{group.name}</h3>
                                    <small className="muted">{group.note}</small>
                                </div>
                                <strong style={{ fontSize: 22, color: group.color }}>{group.people.length}</strong>
                            </div>

                            {group.people.length ? (
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                                    gap: 12,
                                }}>
                                    {group.people.map(person => (
                                        <div
                                            key={person.id}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 12,
                                                padding: 12,
                                                border: '1px solid var(--line, #e5e7eb)',
                                                borderRadius: 12,
                                                minWidth: 0,
                                            }}
                                        >
                                            <Avatar user={person.user} />
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {person.user.name || person.user.fullName || 'Employee'}
                                                </strong>
                                                <small className="muted">
                                                    {person.taskCount} tasks
                                                    {person.zone >= 0 ? ` · ${person.health.detail}` : ' · No tasks assigned'}
                                                </small>
                                            </div>
                                            <span style={{
                                                width: 9,
                                                height: 9,
                                                flexShrink: 0,
                                                borderRadius: '50%',
                                                background: group.color,
                                            }} />
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="muted">No employees in this zone.</p>
                            )}
                        </section>
                    ))}
                </div>
            </div>
        </div>
    )
}
