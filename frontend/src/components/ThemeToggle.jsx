import { Moon, Sun } from 'lucide-react'
import { toggleTheme, useTheme } from '../theme'
import '../styles/theme.css'

// Round light/dark switch pinned to the top-right corner of every page.
export default function ThemeToggle() {
  const theme = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggleTheme}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
