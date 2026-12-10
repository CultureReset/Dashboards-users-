import { useState } from 'react'
import { useAuth } from '../lib/AuthContext'
import { forgotPassword, requestPhoneCode } from '../lib/gcrApi'

// Two ways in. Email (or business ID) + password goes through
// POST /api/business-auth/password; "Use my phone number" texts a code through
// POST /api/business-auth/signin and trades it at /signin-verify. The phone
// path only finds accounts recorded in business_signups (created by phone
// sign-up); anyone else gets a clear message pointing at email or Claim.
// A business ID is the entity slug: phone-only invite accounts are filed under
// <slug>@biz.gulfcoastradar.com and sign in with the slug as the identifier.

export default function Login({ onClaim, onSignUp, notice }) {
  const { signIn, signInWithPhone } = useAuth()
  const [view, setView] = useState('signin') // 'signin' | 'phone' | 'code' | 'forgot' | 'forgot-sent'
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(notice || '')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { error: signInError } = await signIn(email.trim(), password)
      if (signInError) throw signInError
    } catch (err) {
      setError(
        /invalid login|did not work/i.test(err.message)
          ? 'That email, business ID or password is not right.'
          : err.message
      )
    } finally {
      setBusy(false)
    }
  }

  async function handlePhone(e) {
    e.preventDefault()
    setError('')
    if (phone.replace(/\D/g, '').length < 10) return setError('Enter your 10-digit phone number.')
    setBusy(true)
    try {
      await requestPhoneCode(phone.trim())
      setCode('')
      setView('code')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleCode(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { error: codeError } = await signInWithPhone(phone.trim(), code.trim())
      if (codeError) throw codeError
    } catch (err) {
      setError(
        err.status === 404
          ? 'No account is set up on that number. Sign in with your email instead, or claim your business below.'
          : err.message
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleForgot(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const addr = email.trim().toLowerCase()
      if (!addr.includes('@')) throw new Error('Enter the email address on your account.')
      await forgotPassword(addr)
      setView('forgot-sent')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (view === 'phone' || view === 'code') {
    const back = (
      <button type="button" className="auth-switch" onClick={() => { setView('signin'); setError(''); setCode('') }}>
        ← Use email and password
      </button>
    )
    if (view === 'phone') {
      return (
        <div className="auth-screen">
          <form className="auth-card" onSubmit={handlePhone}>
            <h1>Sign in with your phone</h1>
            <p className="claim-sub">We&apos;ll text you a 6-digit code. Works for accounts created with this number.</p>
            <label>
              Mobile number
              <input
                type="tel"
                value={phone}
                onChange={(e) => { setPhone(e.target.value); setError('') }}
                placeholder="(251) 555-0100"
                autoComplete="tel"
                inputMode="tel"
                required
                autoFocus
              />
            </label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Text me a code'}</button>
            {back}
            {onClaim && (
              <button type="button" className="auth-switch" onClick={onClaim}>
                Not sure how you sign in? Claim your business
              </button>
            )}
          </form>
        </div>
      )
    }
    return (
      <div className="auth-screen">
        <form className="auth-card" onSubmit={handleCode}>
          <h1>Enter your code</h1>
          <p className="claim-sub">Sent to {phone}. It stays valid for 10 minutes.</p>
          <label>
            6-digit code
            <input
              type="text"
              value={code}
              onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
              autoFocus
            />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Sign in'}</button>
          <button type="button" className="auth-switch" disabled={busy} onClick={() => { setView('phone'); setError('') }}>
            Wrong number or no code? Start over
          </button>
          {back}
          {onClaim && (
            <button type="button" className="auth-switch" onClick={onClaim}>
              Claim your business
            </button>
          )}
        </form>
      </div>
    )
  }

  if (view === 'forgot-sent') {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <h1>Check your email</h1>
          <p className="claim-sub">
            If an account exists for {email.trim().toLowerCase()}, a reset link
            is on its way. The link opens this dashboard so you can choose a new
            password.
          </p>
          <button type="button" className="auth-switch" onClick={() => { setView('signin'); setError('') }}>
            ← Back to sign in
          </button>
        </div>
      </div>
    )
  }

  if (view === 'forgot') {
    return (
      <div className="auth-screen">
        <form className="auth-card" onSubmit={handleForgot}>
          <h1>Forgot password</h1>
          <p className="claim-sub">
            Enter the email on your business account and we&apos;ll send a reset
            link. Signing in with a business ID or phone and no email? Claim your
            business and we&apos;ll set you up again.
          </p>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError('') }}
              placeholder="you@business.com"
              autoComplete="email"
              required
              autoFocus
            />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
          <button type="button" className="auth-switch" onClick={() => { setView('signin'); setError('') }}>
            ← Back to sign in
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>Sign in</h1>
        <p className="claim-sub">Use the email (or business ID) and password for your business account.</p>
        <label>
          Email or business ID
          <input
            type="text"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError('') }}
            placeholder="you@business.com"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
            autoComplete="username"
            required
            autoFocus
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError('') }}
            autoComplete="current-password"
            required
          />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <button type="button" className="auth-switch" onClick={() => { setView('phone'); setError('') }}>
          Use my phone number
        </button>
        <button
          type="button"
          className="auth-switch"
          onClick={() => { setView('forgot'); setError(''); setPassword('') }}
        >
          Forgot password?
        </button>
        {onClaim && (
          <button type="button" className="auth-switch" onClick={onClaim}>
            Already on Gulf Coast Radar? Claim your business
          </button>
        )}
        {onSignUp && (
          <button type="button" className="auth-switch" onClick={onSignUp}>
            New business? Add it in a couple of minutes
          </button>
        )}
      </form>
    </div>
  )
}
