import PublicLinkPage from './pages/PublicLinkPage'
import { useState } from 'react'
import { AuthProvider, useAuth } from './lib/AuthContext'
import Login from './pages/Login'
import Claim from './pages/Claim'
import Dashboard from './pages/Dashboard'
import BusinessPicker from './pages/BusinessPicker'
import AcceptInvite from './pages/AcceptInvite'
import SignUp from './pages/SignUp'
import ResetPassword from './pages/ResetPassword'

function NoBusinessLinked() {
  const { signOut, user, refreshAccess } = useAuth()
  const [claiming, setClaiming] = useState(false)
  const [checking, setChecking] = useState(false)

  if (claiming) {
    return <Claim email={user?.email} signedIn onBack={() => setClaiming(false)} />
  }

  async function recheck() {
    setChecking(true)
    try { await refreshAccess() } finally { setChecking(false) }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <h1>No business linked yet</h1>
        <p className="claim-sub">
          You&apos;re signed in, but this login isn&apos;t connected to a business.
          Most of the time that means your listing is already on Gulf Coast
          Radar and just needs to be claimed.
        </p>
        {user?.email && <p className="claim-status">Signed in as {user.email}</p>}
        <button type="button" onClick={() => setClaiming(true)}>
          Find and claim my business
        </button>
        <button type="button" className="auth-switch" onClick={recheck} disabled={checking}>
          {checking ? 'Checking…' : 'I was just invited or approved - check again'}
        </button>
        <p className="claim-status">
          Got an invite text or email? Open that link on this device; it links
          the business to the login you create there.
        </p>
        <button type="button" className="auth-switch" onClick={signOut}>
          Sign out
        </button>
      </div>
    </div>
  )
}

function AccessError() {
  const { accessError, refreshAccess, signOut } = useAuth()
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <h1>Couldn&apos;t load your business</h1>
        <p className="claim-sub">{accessError}</p>
        <button type="button" onClick={refreshAccess}>Try again</button>
        <button type="button" className="auth-switch" onClick={signOut}>Sign out</button>
      </div>
    </div>
  )
}

function ImpersonationError() {
  const { impersonationError, exitImpersonation } = useAuth()
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <h1>Admin link</h1>
        <p className="claim-sub">{impersonationError}</p>
        <button type="button" className="auth-switch" onClick={exitImpersonation}>
          Back to sign in
        </button>
      </div>
    </div>
  )
}

/** ?token=… means the visitor followed an invite link (root or /accept). */
function inviteTokenFromUrl() {
  return new URLSearchParams(location.search).get('token')
}


/** Expired or reused recovery links come back as #error=access_denied&error_code=otp_expired. */
function recoveryErrorFromUrl() {
  const hash = new URLSearchParams((location.hash || '').replace(/^#/, ''))
  if (!hash.get('error')) return null
  return /expired|invalid/i.test(`${hash.get('error_code')} ${hash.get('error_description')}`)
    ? 'That reset link has expired or was already used. Request a new one from the sign-in screen.'
    : 'That link did not work. Try again from the sign-in screen.'
}

/** Recovery link from Supabase Auth: #access_token=…&type=recovery */
function recoveryAccessTokenFromUrl() {
  const hash = new URLSearchParams((location.hash || '').replace(/^#/, ''))
  if ((hash.get('type') || '').toLowerCase() !== 'recovery') return null
  return hash.get('access_token') || null
}

function Root() {
  const { loading, user, isAdmin, gcrSlug, impersonationError, viewingAsImpersonation, accessError } = useAuth()
  const [linkNotice] = useState(recoveryErrorFromUrl)
  const [claiming, setClaiming] = useState(false)
  const [signingUp, setSigningUp] = useState(false)
  const [inviteToken, setInviteToken] = useState(inviteTokenFromUrl)
  const [recoveryToken, setRecoveryToken] = useState(recoveryAccessTokenFromUrl)

  if (recoveryToken) {
    return (
      <ResetPassword
        accessToken={recoveryToken}
        onDone={() => {
          const url = new URL(location.href)
          url.hash = ''
          history.replaceState({}, '', url)
          setRecoveryToken(null)
        }}
      />
    )
  }

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner" />
      </div>
    )
  }

  if (impersonationError && !user) {
    return <ImpersonationError />
  }

  // An invite beats everything else, including an existing session: someone
  // may open a link on a machine already signed in as another business.
  // Admin Open-dashboard passes are handled in AuthContext before this tree
  // renders a session; invite links still win for owner onboarding.
  if (inviteToken && !viewingAsImpersonation) {
    return (
      <AcceptInvite
        token={inviteToken}
        onDone={() => {
          // Drop the token so a refresh doesn't replay a now-used invite.
          const url = new URL(location.href)
          url.searchParams.delete('token')
          history.replaceState({}, '', url)
          setInviteToken(null)
        }}
      />
    )
  }

  if (!user) {
    if (signingUp) {
      return (
        <SignUp
          onBack={() => setSigningUp(false)}
          onClaim={() => { setSigningUp(false); setClaiming(true) }}
        />
      )
    }
    return claiming ? (
      <Claim onBack={() => setClaiming(false)} />
    ) : (
      <Login notice={linkNotice} onClaim={() => setClaiming(true)} onSignUp={() => setSigningUp(true)} />
    )
  }

  if (accessError) return <AccessError />

  // Admin with no business selected picks one; deep links / impersonation land straight in.
  if (isAdmin && !gcrSlug) return <BusinessPicker />

  if (!gcrSlug) return <NoBusinessLinked />
  return <Dashboard />
}

export default function App() {
  // Guest link page for a slug — no owner session required.
  if (new URLSearchParams(location.search).get('page') === 'link') {
    return <PublicLinkPage />
  }
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  )
}
