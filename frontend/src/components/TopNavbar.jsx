
import { useEffect, useState } from 'react'
import { Music2 } from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import '../styles/topnavbar.css'

const WATER_GOAL = 8
const WATER_KEY = 'neuro.waterReminder'

function getGreeting(date) {
  const hour = date.getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

function getTodayKey() {
  const date = new Date()
  return `neuro.waterReminder.${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

function playPourSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return

    const audio = new AudioContextClass()
    const duration = 0.7
    const buffer = audio.createBuffer(
      1,
      Math.floor(audio.sampleRate * duration),
      audio.sampleRate
    )

    const data = buffer.getChannelData(0)

    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1
    }

    const source = audio.createBufferSource()
    const filter = audio.createBiquadFilter()
    const volume = audio.createGain()

    source.buffer = buffer

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1900, audio.currentTime)
    filter.frequency.exponentialRampToValueAtTime(550, audio.currentTime + duration)

    volume.gain.setValueAtTime(0.001, audio.currentTime)
    volume.gain.linearRampToValueAtTime(0.12, audio.currentTime + 0.08)
    volume.gain.setValueAtTime(0.09, audio.currentTime + 0.35)
    volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration)

    source.connect(filter)
    filter.connect(volume)
    volume.connect(audio.destination)

    source.onended = () => audio.close()

    source.start()
    source.stop(audio.currentTime + duration)

    if (audio.state === 'suspended') {
      audio.resume().catch(() => { })
    }
  } catch (error) {
    console.warn('Water sound could not be played:', error)
  }
}

export default function TopNavbar({ user, actions = null }) {
  const [now, setNow] = useState(() => new Date())

  const [waterCount, setWaterCount] = useState(() => {
    const saved = localStorage.getItem(getTodayKey())

    if (saved !== null) {
      return Math.min(WATER_GOAL, Math.max(0, Number(saved) || 0))
    }

    const oldSaved = localStorage.getItem(WATER_KEY)
    return Math.min(WATER_GOAL, Math.max(0, Number(oldSaved) || 0))
  })

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    localStorage.setItem(getTodayKey(), String(waterCount))
  }, [waterCount])

  const name = user?.name || 'User'
  const firstName = name.split(' ')[0]

  const dayText = now.toLocaleDateString('en-IN', {
    weekday: 'long'
  })

  const dateText = now.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

  const timeText = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  })

  const playPourSound = () => {
    const audio = new Audio('/water.mp3')
    audio.volume = 0.7
    audio.play().catch(error => {
      console.warn('Water audio could not be played:', error)
    })
  }

  const handleGlassClick = index => {
    playPourSound()
    setWaterCount(index + 1)
  }

  return (
    <header className="top-navbar">
      <div className="top-navbar__left">
        <h1 className="top-navbar__greeting">
          {getGreeting(now)}, {firstName} 👋
        </h1>

        <div className="top-navbar__datetime">
          <span>{dayText}</span>
          <span className="top-navbar__separator">•</span>
          <span>{dateText}</span>
          <span className="top-navbar__separator">•</span>
          <span className="top-navbar__live-time">{timeText}</span>
        </div>
      </div>

      <div className="top-navbar__right">
        {actions}

        <div className="top-navbar__controls">
          <div className="top-navbar__icons">
            <ThemeToggle inline />

            <button
              type="button"
              className="top-navbar__icon-button"
              aria-label="Music"
              title="Music"
            >
              <Music2 size={18} />
            </button>
          </div>

          <div className="top-navbar__water">
            <div className="top-navbar__glasses">
              {Array.from({ length: WATER_GOAL }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  className={`top-navbar__glass ${index < waterCount ? 'is-filled' : ''}`}
                  onClick={() => handleGlassClick(index)}
                  aria-label={`Mark ${index + 1} glasses of water`}
                  title={`${index + 1} of ${WATER_GOAL} glasses`}
                >
                  <span className="top-navbar__glass-water" />
                </button>
              ))}
            </div>

            <span className="top-navbar__water-count">
              {waterCount}/{WATER_GOAL}
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
