import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import '../styles/waterwidget.css'

export default function WaterWidget({ count, goal, onChange }) {
  const level = Math.min(100, (count / goal) * 100)
  // low: 0-2 glasses, over: 4 or more past the goal
  const mood = count >= goal + 4 ? 'over' : count >= goal ? 'done' : count <= 2 ? 'low' : 'ok'
  const note = { low: 'Time to drink', ok: `${goal - count} to go`, done: 'Goal reached', over: 'Slow down' }[mood]

  // bumping these restarts the pour / sip animation; nothing plays on first load
  const [move, setMove] = useState({ n: 0, up: true })
  const change = (by) => {
    setMove((m) => ({ n: m.n + 1, up: by > 0 }))
    onChange(by)
  }

  return (
    <aside className={`ww ww--${mood}`} aria-label="Water reminder">
      <div className="ww-stage" style={{ '--level': level / 100 }} aria-hidden="true">
        {move.n > 0 && move.up && <span className="ww-pour" key={move.n} />}
        <div className={`ww-tilt ${move.n ? `ww-slosh${move.n % 2}` : ''}`}>
          <svg viewBox="0 0 40 52">
            <defs><clipPath id="ww-cup"><path d="M5 4 H35 L31 46 Q30.700 49 27 49 H13 Q9.300 49 9 46 Z" /></clipPath></defs>
            <g clipPath="url(#ww-cup)">
              <g className="ww-fill">
                <path className="ww-wave ww-wave--back" d="M-40 0 q10 -4 20 0 t20 0 t20 0 t20 0 V60 H-40Z" />
                <path className="ww-wave" d="M-40 1 q10 4 20 0 t20 0 t20 0 t20 0 V60 H-40Z" />
              </g>
            </g>
            <path className="ww-cup" d="M3 3 H37 M5 4 L9 46 Q9.300 49 13 49 H27 Q30.700 49 31 46 L35 4" />
            <path className="ww-gleam" d="M10 10 L12.500 38" />
          </svg>
          {mood === 'over' && <><i /><i /><i /><b /></>}
        </div>
      </div>
      <div className="ww-info" aria-live="polite">
        <strong><em key={count}>{count}</em> / {goal} glasses</strong>
        <span>{note}</span>
      </div>
      <button type="button" onClick={() => change(-1)} disabled={count === 0} aria-label="Remove one glass"><Minus size={15} /></button>
      <button type="button" onClick={() => change(1)} disabled={count >= 30} aria-label="Add one glass"><Plus size={15} /></button>
    </aside>
  )
}
