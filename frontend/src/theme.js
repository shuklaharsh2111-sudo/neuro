import { useSyncExternalStore } from 'react'

const KEY = 'neuro-theme'
const listeners = new Set()

function systemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function readTheme() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    /* storage blocked: fall back to the system setting */
  }
  return systemTheme()
}

let current = readTheme()

function apply(theme) {
  document.documentElement.setAttribute('data-theme', theme)
}

apply(current)

export function setTheme(theme) {
  current = theme
  apply(theme)
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn())
}

export const toggleTheme = () => setTheme(current === 'dark' ? 'light' : 'dark')

const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const useTheme = () => useSyncExternalStore(subscribe, () => current)
