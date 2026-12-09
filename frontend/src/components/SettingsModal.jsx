import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import axios from 'axios'
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Trash2,
  User,
  X,
} from 'lucide-react'
import '../styles/accountmodals.css'

const api = { withCredentials: true }
const MAX_MB = 5
const errMsg = (err, fallback) => err.response?.data?.message || fallback

const initialsOf = (name = '') =>
  name.trim().split(/\s+/).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'U'

function strengthOf(pw) {
  const rules = [
    { ok: pw.length >= 8, text: 'At least 8 characters' },
    { ok: /[A-Za-z]/.test(pw) && /\d/.test(pw), text: 'A letter and a number' },
    { ok: /[A-Z]/.test(pw) && /[a-z]/.test(pw), text: 'Upper and lower case' },
    { ok: /[^A-Za-z0-9]/.test(pw), text: 'A symbol (e.g. ! @ #)' },
  ]
  const score = pw ? rules.filter((r) => r.ok).length : 0
  const label = ['', 'Weak', 'Fair', 'Good', 'Strong'][score] || ''
  return { rules, score, label }
}

function PasswordField({ id, label, value, onChange, autoComplete, error, disabled }) {
  const [show, setShow] = useState(false)
  return (
    <div className={`acm-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="acm-input">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
        />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} tabIndex={-1}>
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {error && <small className="acm-err">{error}</small>}
    </div>
  )
}

// Account settings for the signed-in person: profile picture + password.
export default function SettingsModal({ me, onClose, onAvatarChange }) {
  const [tab, setTab] = useState('profile')
  const [avatar, setAvatar] = useState(me?.avatar || '')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoMsg, setPhotoMsg] = useState({ type: '', text: '' })
  const fileRef = useRef(null)

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' })
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !photoBusy && !pwBusy && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose, photoBusy, pwBusy])

  const name = me?.name || 'Your account'
  const strength = useMemo(() => strengthOf(next), [next])

  /* ----- photo ----- */
  const pickPhoto = async (file) => {
    if (!file) return
    setPhotoMsg({ type: '', text: '' })
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return setPhotoMsg({ type: 'error', text: 'Please choose a JPG, PNG or WEBP image.' })
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      return setPhotoMsg({ type: 'error', text: `Picture must be ${MAX_MB} MB or smaller.` })
    }
    setPhotoBusy(true)
    try {
      const body = new FormData()
      body.append('file', file)
      const { data } = await axios.post('/api/auth/avatar', body, api)
      setAvatar(data.avatar)
      onAvatarChange?.(data.avatar)
      setPhotoMsg({ type: 'ok', text: 'Profile picture updated.' })
    } catch (err) {
      setPhotoMsg({ type: 'error', text: errMsg(err, 'Could not upload the picture.') })
    } finally {
      setPhotoBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const removePhoto = async () => {
    setPhotoBusy(true)
    setPhotoMsg({ type: '', text: '' })
    try {
      await axios.delete('/api/auth/avatar', api)
      setAvatar('')
      onAvatarChange?.('')
      setPhotoMsg({ type: 'ok', text: 'Profile picture removed.' })
    } catch (err) {
      setPhotoMsg({ type: 'error', text: errMsg(err, 'Could not remove the picture.') })
    } finally {
      setPhotoBusy(false)
    }
  }

  /* ----- password ----- */
  const errors = {
    current: submitted && !current ? 'Enter your current password' : '',
    next:
      submitted && !next
        ? 'Enter a new password'
        : submitted && (next.length < 8 || !strength.rules[1].ok)
        ? 'Use at least 8 characters with a letter and a number'
        : submitted && next && next === current
        ? 'New password must be different from the current one'
        : '',
    confirm: submitted && confirm !== next ? 'Passwords do not match' : '',
  }

  const submitPassword = async (e) => {
    e.preventDefault()
    setSubmitted(true)
    setPwMsg({ type: '', text: '' })
    if (!current || !next || next.length < 8 || !strength.rules[1].ok || next === current || confirm !== next) return

    setPwBusy(true)
    try {
      await axios.post('/api/auth/change-password', { currentPassword: current, newPassword: next }, api)
      setCurrent('')
      setNext('')
      setConfirm('')
      setSubmitted(false)
      setPwMsg({ type: 'ok', text: 'Password updated. Use it the next time you sign in.' })
    } catch (err) {
      setPwMsg({ type: 'error', text: errMsg(err, 'Could not change the password.') })
    } finally {
      setPwBusy(false)
    }
  }

  return createPortal(
    <div className="acm-overlay" onClick={onClose}>
      <div className="acm-card acm-card--lg" role="dialog" aria-modal="true" aria-label="Account settings" onClick={(e) => e.stopPropagation()}>
        <header className="acm-head">
          <h2>Settings</h2>
          <button type="button" className="acm-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>

        <div className="acm-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'profile'} className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>
            <User size={15} /> Profile
          </button>
          <button type="button" role="tab" aria-selected={tab === 'password'} className={tab === 'password' ? 'active' : ''} onClick={() => setTab('password')}>
            <KeyRound size={15} /> Password
          </button>
        </div>

        <div className="acm-body">
          {tab === 'profile' && (
            <div className="acm-panel">
              <div className="acm-avatar-row">
                <div className="acm-avatar">
                  {avatar ? <img src={avatar} alt={name} /> : <span>{initialsOf(name)}</span>}
                  {photoBusy && <div className="acm-avatar-busy"><i /></div>}
                </div>
                <div className="acm-avatar-actions">
                  <strong>{name}</strong>
                  <small>{me?.email}</small>
                  <div className="acm-row">
                    <input ref={fileRef} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => pickPhoto(e.target.files?.[0])} />
                    <button type="button" className="acm-btn acm-btn--primary acm-btn--sm" onClick={() => fileRef.current?.click()} disabled={photoBusy}>
                      <Camera size={14} /> {avatar ? 'Change photo' : 'Upload photo'}
                    </button>
                    {avatar && (
                      <button type="button" className="acm-btn acm-btn--sm" onClick={removePhoto} disabled={photoBusy}>
                        <Trash2 size={14} /> Remove
                      </button>
                    )}
                  </div>
                  <small>JPG, PNG or WEBP · up to {MAX_MB} MB</small>
                </div>
              </div>

              {photoMsg.text && (
                <p className={`acm-note ${photoMsg.type === 'ok' ? 'ok' : 'error'}`} role={photoMsg.type === 'ok' ? 'status' : 'alert'}>
                  {photoMsg.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />} {photoMsg.text}
                </p>
              )}

              <dl className="acm-details">
                <div><dt>Name</dt><dd>{name}</dd></div>
                <div><dt>Email</dt><dd>{me?.email || '—'}</dd></div>
                {me?.designation && <div><dt>Designation</dt><dd>{me.designation}</dd></div>}
              </dl>
              <small className="acm-hint">To change your name or email, ask an administrator.</small>
            </div>
          )}

          {tab === 'password' && (
            <form className="acm-panel" onSubmit={submitPassword} noValidate>
              {pwMsg.text && (
                <p className={`acm-note ${pwMsg.type === 'ok' ? 'ok' : 'error'}`} role={pwMsg.type === 'ok' ? 'status' : 'alert'}>
                  {pwMsg.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />} {pwMsg.text}
                </p>
              )}

              <PasswordField id="acm-cur" label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" error={errors.current} disabled={pwBusy} />
              <PasswordField id="acm-new" label="New password" value={next} onChange={setNext} autoComplete="new-password" error={errors.next} disabled={pwBusy} />

              {next && (
                <div className="acm-strength" aria-live="polite">
                  <div className={`acm-bar s${strength.score}`}><i /><i /><i /><i /></div>
                  <span>{strength.label}</span>
                  <ul>
                    {strength.rules.map((r) => (
                      <li key={r.text} className={r.ok ? 'ok' : ''}>{r.ok ? <Check size={12} /> : <i />} {r.text}</li>
                    ))}
                  </ul>
                </div>
              )}

              <PasswordField id="acm-conf" label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" error={errors.confirm} disabled={pwBusy} />

              <div className="acm-actions acm-actions--end">
                <button type="button" className="acm-btn" onClick={onClose} disabled={pwBusy}>Close</button>
                <button type="submit" className="acm-btn acm-btn--primary" disabled={pwBusy}>
                  {pwBusy ? 'Updating…' : 'Update password'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
