import { useId } from 'react'
import { useWater, WATER_GOAL } from '../utils/water'
import '../styles/waterglasses.css'

// Tumbler outline, shared by the clip and the glass edge.
const CUP = 'M3 3 H21 L18.6 27 Q18.3 30 15.3 30 H8.7 Q5.700 30 5.400 27 Z'

export default function WaterGlasses() {
  const [count, setCount] = useWater()
  const id = useId()
  const done = count >= WATER_GOAL

  return (
    <div className={`wg ${done ? 'wg--done' : ''}`} role="group" aria-label="Water intake">
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <clipPath id={`${id}c`}><path d={CUP} /></clipPath>
          <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7dd3fc" />
            <stop offset="1" stopColor="#2563eb" />
          </linearGradient>
        </defs>
      </svg>

      {Array.from({ length: WATER_GOAL }, (_, i) => {
        const full = i < count
        return (
          <button key={i} type="button" className={`wg-glass ${full ? 'is-full' : ''}`}
            // Clicking the last filled glass empties it again.
            onClick={() => setCount(count === i + 1 ? i : i + 1)}
            aria-pressed={full} aria-label={`Glass ${i + 1} of ${WATER_GOAL}`}
            title={count === i + 1 ? 'Click to empty' : `Fill up to ${i + 1}`}>
            <svg viewBox="0 0 24 33" aria-hidden="true" style={{ '--wait': `${i * 40}ms` }}>
              <path className="wg-body" d={CUP} />
              <g clipPath={`url(#${id}c)`}>
                <g className="wg-water">
                  <path className="wg-wave" fill={`url(#${id}w)`} d="M-24 9 q6 -3 12 0 t12 0 t12 0 t12 0 t12 0 V44 H-24Z" />
                  <circle className="wg-bubble" cx="9" cy="25" r="1.2" />
                  <circle className="wg-bubble wg-bubble--late" cx="15" cy="27" r=".9" />
                </g>
              </g>
              <path className="wg-edge" d={CUP} />
              <path className="wg-shine" d="M7 7.500 L8.500 23" />
            </svg>
          </button>
        )
      })}

      {/* The colour sweeps across the text as the glasses fill. */}
      <span className="wg-count" aria-live="polite" style={{ '--fill': `${(Math.min(count, WATER_GOAL) / WATER_GOAL) * 100}%` }}>
        {count} of {WATER_GOAL} glasses{done ? ' ✓' : ''}
      </span>
    </div>
  )
}
