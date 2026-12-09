import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import { Lock, Mail } from 'lucide-react'
import { homeFor } from '../utils/roles'
import '../styles/admin.css'
import '../styles/dark.generated.css'
import ThemeToggle from '../components/ThemeToggle'
import '../styles/theme.css'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(true)

  // Already signed in? Go straight to the right home page instead of showing the form.
  useEffect(() => {
    let cancelled = false
    axios
      .get('/api/auth/me', { withCredentials: true })
      .then(({ data }) => {
        if (!cancelled) navigate(homeFor(data.role), { replace: true })
      })
      .catch(() => {
        if (!cancelled) setChecking(false)
      })
    return () => {
      cancelled = true
    }
  }, [navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await axios.post(
        '/api/auth/login',
        { email, password },
        { withCredentials: true }
      )
      const from = location.state?.from
      navigate(from && from !== '/' ? from : homeFor(data.user.role), { replace: true })
    } catch (err) {
      setError(err.response?.data?.message || 'Could not sign in. Is the server running?')
    } finally {
      setLoading(false)
    }
  }

  if (checking) return <div className="admin-loading">Loading…</div>

  return (
    <div className="app-bg auth-page">
      <ThemeToggle />
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-card__brand">
          <div className="sidebar__brand-icon">N</div>
          <div>
            <h2>NEURO</h2>
            <span>Sign in to continue</span>
          </div>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}

        <label className="field">
          <span>Email</span>
          <div className="field__input">
            <Mail size={15} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoComplete="username"
              required
              autoFocus
            />
          </div>
        </label>

        <label className="field">
          <span>Password</span>
          <div className="field__input">
            <Lock size={15} />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>
        </label>

        <button type="submit" className="btn btn--primary btn--block" disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
