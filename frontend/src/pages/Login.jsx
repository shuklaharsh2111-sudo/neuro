import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Megaphone,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { homeFor } from '../utils/roles'
import '../styles/admin.css'
import '../styles/dark.generated.css'
import ThemeToggle from '../components/ThemeToggle'
import '../styles/theme.css'
import '../styles/login.css'

const REMEMBER_KEY = 'neuro-remember-email'
const MAX_ATTEMPTS = 5
const LOCK_SECONDS = 30
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const readRemembered = () => {
  try { return localStorage.getItem(REMEMBER_KEY) || '' } catch { return '' }
}

// Returns an error message, or '' when the value is fine.
const checkEmail = (v) => {
  const value = v.trim()
  if (!value) return 'Enter your email address'
  if (!EMAIL_RE.test(value)) return 'Enter a valid email, e.g. name@company.com'
  return ''
}
const checkPassword = (v) => (v ? '' : 'Enter your password')

// How strong "typed so far" looks is not useful on sign-in, so we only help
// with the common slips: wrong format, empty fields, caps lock, lockouts.
export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()

  const remembered = useMemo(readRemembered, [])
  const [email, setEmail] = useState(remembered)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(Boolean(remembered))
  const [showPassword, setShowPassword] = useState(false)
  const [capsOn, setCapsOn] = useState(false)
  const [touched, setTouched] = useState({ email: false, password: false })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(true)
  const [shake, setShake] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [lockLeft, setLockLeft] = useState(0)
  const [showHelp, setShowHelp] = useState(false)

  const emailRef = useRef(null)
  const passwordRef = useRef(null)

  const sessionNote = location.state?.from && location.state.from !== '/'
    ? 'Please sign in to continue.'
    : ''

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
    return () => { cancelled = true }
  }, [navigate])

  // Focus the first empty field once the form is on screen.
  useEffect(() => {
    if (checking) return
    ;(email ? passwordRef : emailRef).current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checking])

  // Countdown while the form is temporarily locked.
  useEffect(() => {
    if (lockLeft <= 0) return undefined
    const t = setTimeout(() => setLockLeft((n) => n - 1), 1000)
    return () => clearTimeout(t)
  }, [lockLeft])

  const emailError = touched.email ? checkEmail(email) : ''
  const passwordError = touched.password ? checkPassword(password) : ''
  const locked = lockLeft > 0

  const fail = (message) => {
    setError(message)
    setShake(true)
    setTimeout(() => setShake(false), 500)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (loading || locked) return

    setTouched({ email: true, password: true })
    const eErr = checkEmail(email)
    const pErr = checkPassword(password)
    if (eErr || pErr) {
      setError('')
      setShake(true)
      setTimeout(() => setShake(false), 500)
      ;(eErr ? emailRef : passwordRef).current?.focus()
      return
    }

    setError('')
    setLoading(true)
    try {
      const { data } = await axios.post(
        '/api/auth/login',
        { email: email.trim(), password },
        { withCredentials: true }
      )
      try {
        if (remember) localStorage.setItem(REMEMBER_KEY, email.trim())
        else localStorage.removeItem(REMEMBER_KEY)
      } catch { /* storage blocked: ignore */ }

      const from = location.state?.from
      navigate(from && from !== '/' ? from : homeFor(data.user.role), { replace: true })
    } catch (err) {
      const status = err.response?.status
      const message = err.response?.data?.message

      if (status === 429) {
        const wait = Number(err.response?.data?.retryAfter) || LOCK_SECONDS
        setLockLeft(wait)
        fail(message || 'Too many attempts. Please wait before trying again.')
      } else if (status === 401) {
        const used = attempts + 1
        setAttempts(used)
        setPassword('')
        passwordRef.current?.focus()
        if (used >= MAX_ATTEMPTS) {
          setAttempts(0)
          setLockLeft(LOCK_SECONDS)
          fail(`Too many failed attempts. Try again in ${LOCK_SECONDS} seconds.`)
        } else {
          const left = MAX_ATTEMPTS - used
          fail(`${message || 'Invalid email or password'}${left <= 2 ? ` · ${left} attempt${left === 1 ? '' : 's'} left` : ''}`)
        }
      } else if (!err.response) {
        fail('Cannot reach the server. Check your connection and try again.')
      } else {
        fail(message || 'Could not sign in. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const onPasswordKey = (e) => setCapsOn(e.getModifierState?.('CapsLock') || false)

  if (checking) return <div className="admin-loading">Loading…</div>

  const features = [
    { icon: CalendarCheck, title: 'Attendance', text: 'Track sign-ins and working hours automatically.' },
    { icon: Users, title: 'People', text: 'Employees, onboarding and recruitment in one place.' },
    { icon: Megaphone, title: 'Announcements', text: 'Company news with attachments, delivered instantly.' },
  ]

  return (
    <div className="lg-page">
      <ThemeToggle />

      <aside className="lg-hero" aria-hidden="true">
        <div className="lg-hero-glow lg-hero-glow--a" />
        <div className="lg-hero-glow lg-hero-glow--b" />

        <div className="lg-hero-inner">
          <div className="lg-logo">
            <span>N</span>
            <strong>NEURO</strong>
          </div>

          <h1>Run your team,<br />not your spreadsheets.</h1>
          <p>One workspace for attendance, people, tasks and company updates.</p>

          <ul className="lg-features">
            {features.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span><Icon size={18} /></span>
                <div>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <footer className="lg-hero-foot">
          <ShieldCheck size={14} /> Secure sign-in · Sessions expire automatically
        </footer>
      </aside>

      <main className="lg-main">
        <form className={`lg-card${shake ? ' lg-shake' : ''}`} onSubmit={handleSubmit} noValidate>
          <div className="lg-card-logo">
            <span>N</span>
            <strong>NEURO</strong>
          </div>

          <header className="lg-card-head">
            <h2>Welcome back</h2>
            <p>Sign in to your workspace</p>
          </header>

          {sessionNote && !error && (
            <p className="lg-note" role="status"><CheckCircle2 size={15} /> {sessionNote}</p>
          )}

          {error && (
            <p className="lg-alert" role="alert"><AlertCircle size={16} /> <span>{error}</span></p>
          )}

          <div className={`lg-field${emailError ? ' has-error' : ''}`}>
            <label htmlFor="lg-email">Official Email / Email</label>
            <div className="lg-input">
              <Mail size={16} />
              <input
                ref={emailRef}
                id="lg-email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (error) setError('') }}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                placeholder="Enter your official email or email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? 'lg-email-err' : undefined}
                disabled={loading}
              />
              {email && !loading && (
                <button type="button" className="lg-clear" onClick={() => { setEmail(''); emailRef.current?.focus() }} aria-label="Clear email">
                  <X size={14} />
                </button>
              )}
            </div>
            {emailError && <small id="lg-email-err" className="lg-err">{emailError}</small>}
          </div>

          <div className={`lg-field${passwordError ? ' has-error' : ''}`}>
            <div className="lg-label-row">
              <label htmlFor="lg-password">Password</label>
              <button type="button" className="lg-link" onClick={() => setShowHelp(true)}>Forgot password?</button>
            </div>
            <div className="lg-input">
              <Lock size={16} />
              <input
                ref={passwordRef}
                id="lg-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => { setPassword(e.target.value); if (error) setError('') }}
                onBlur={() => { setTouched((t) => ({ ...t, password: true })); setCapsOn(false) }}
                onKeyUp={onPasswordKey}
                onKeyDown={onPasswordKey}
                placeholder="Enter your password"
                autoComplete="current-password"
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? 'lg-password-err' : undefined}
                disabled={loading}
              />
              <button
                type="button"
                className="lg-clear"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {passwordError && <small id="lg-password-err" className="lg-err">{passwordError}</small>}
            {capsOn && !passwordError && <small className="lg-warn">Caps Lock is on</small>}
          </div>

          <label className="lg-check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>Remember my email on this device</span>
          </label>

          <button type="submit" className="lg-submit" disabled={loading || locked}>
            {loading ? (
              <><span className="lg-spin" aria-hidden="true" /> Signing in…</>
            ) : locked ? (
              <>Try again in {lockLeft}s</>
            ) : (
              <>Sign in <ArrowRight size={16} /></>
            )}
          </button>

          <p className="lg-foot">Trouble signing in? Ask your administrator to reset your access.</p>
        </form>
      </main>

      {showHelp && (
        <div className="lg-overlay" onClick={() => setShowHelp(false)}>
          <div className="lg-help" role="dialog" aria-modal="true" aria-label="Reset password" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="lg-help-close" onClick={() => setShowHelp(false)} aria-label="Close"><X size={16} /></button>
            <span className="lg-help-icon"><Lock size={20} /></span>
            <h3>Forgot your password?</h3>
            <p>
              For security, passwords are reset by an administrator. Ask your admin or HR team to
              set a new password for <strong>{email.trim() || 'your account'}</strong>, then sign in with it.
            </p>
            <button type="button" className="lg-submit" onClick={() => setShowHelp(false)}>Got it</button>
          </div>
        </div>
      )}
    </div>
  )
}
