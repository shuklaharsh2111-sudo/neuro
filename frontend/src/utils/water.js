import { useCallback, useEffect, useState } from 'react'

// One water count, shared by the top bar and the dashboard widget.
const KEY = 'neuro.waterReminder'
const EVENT = 'neuro:water'
export const WATER_GOAL = 8
const MAX = 30

const read = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    return saved.date === new Date().toDateString() ? Math.max(0, Number(saved.count) || 0) : 0
  } catch {
    return 0
  }
}

let audio

// Water sound made in the browser, so there is no audio file to load.
function playWater(filling) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)()
    audio.resume()
    const now = audio.currentTime
    const drops = filling ? [0, 0.07, 0.13, 0.2, 0.26, 0.34] : [0, 0.11]
    drops.forEach((delay, i) => {
      const tone = audio.createOscillator()
      const volume = audio.createGain()
      const start = now + delay
      // Each bubble rises in pitch; the glass sounds higher as it fills.
      const base = filling ? 380 + i * 60 + Math.random() * 90 : 520 - i * 140
      tone.frequency.setValueAtTime(base, start)
      tone.frequency.exponentialRampToValueAtTime(base * 2.2, start + 0.07)
      volume.gain.setValueAtTime(0.0001, start)
      volume.gain.exponentialRampToValueAtTime(0.16, start + 0.01)
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.09)
      tone.connect(volume).connect(audio.destination)
      tone.start(start)
      tone.stop(start + 0.1)
    })
  } catch { /* no audio support */ }
}

export function useWater() {
  const [count, setCount] = useState(read)

  useEffect(() => {
    const sync = () => setCount(read())
    window.addEventListener(EVENT, sync)
    window.addEventListener('storage', sync) // other tabs
    const timer = setInterval(sync, 60000) // resets after midnight
    return () => {
      window.removeEventListener(EVENT, sync)
      window.removeEventListener('storage', sync)
      clearInterval(timer)
    }
  }, [])

  const setWater = useCallback((value) => {
    const next = Math.max(0, Math.min(MAX, value))
    const before = read()
    if (next === before) return
    playWater(next > before)
    try {
      localStorage.setItem(KEY, JSON.stringify({ date: new Date().toDateString(), count: next }))
    } catch { /* storage unavailable */ }
    setCount(next)
    window.dispatchEvent(new Event(EVENT))
  }, [])

  return [count, setWater]
}
