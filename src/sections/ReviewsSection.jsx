import { useState } from 'react'
import { updateRow } from '../lib/writeEntityData'
import { useAuth } from '../lib/AuthContext'
import EmptyState from '../components/EmptyState'

// Reviews are the guests' words, not the owner's: they are read-only here.
// What an owner can do is answer. response_text, responder_name and
// responded_at are the columns for that; rating, body and approval stay
// locked server-side (OWNER_LOCKED in lib/businessTables.js).

const PAGE = 8

function Stars({ rating }) {
  const n = Math.max(0, Math.min(5, Math.round(rating || 0)))
  return <span className="stars" aria-label={`${n} out of 5`}>{'★'.repeat(n)}{'☆'.repeat(5 - n)}</span>
}

function Reply({ review, onChanged }) {
  const { businessName } = useAuth()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(review.response_text || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const clearing = !text.trim()
      await updateRow('entity_reviews', review.id, {
        response_text: clearing ? null : text.trim(),
        responder_name: clearing ? null : businessName || 'Owner',
        responded_at: clearing ? null : new Date().toISOString(),
      })
      setOpen(false)
      onChanged?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <div>
        {review.response_text && (
          <blockquote className="review-reply">
            <b>{review.responder_name || 'Owner'} replied:</b> {review.response_text}
          </blockquote>
        )}
        <button type="button" className="item-edit" onClick={() => setOpen(true)}>
          {review.response_text ? 'Edit reply' : 'Reply'}
        </button>
      </div>
    )
  }
  return (
    <form className="editor" onSubmit={save}>
      <label className="editor-field">
        <span>Your public reply</span>
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} autoFocus />
      </label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="editor-actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : 'Post reply'}</button>
        <button type="button" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
      </div>
    </form>
  )
}

export default function ReviewsSection({ entity, onChanged }) {
  const [showAll, setShowAll] = useState(false)
  const reviews = [...(entity.reviews || [])].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
  if (!reviews.length) {
    return (
      <EmptyState
        label="Reviews"
        noun="review"
        canAdd={false}
        reason="Reviews are written by your guests, so there is nothing for you to add. When one arrives you will see it here and can reply to it. Until then the Reviews block stays off your public page."
      />
    )
  }
  const shown = showAll ? reviews : reviews.slice(0, PAGE)

  return (
    <section className="panel">
      <h2>Reviews ({reviews.length})</h2>
      {shown.map((r) => (
        <div key={r.id} className="review-row">
          <Stars rating={r.rating} />
          {r.approved === false && <em className="off-tag"> awaiting approval</em>}
          {r.title && <strong> {r.title}</strong>}
          {r.body && <p>{r.body}</p>}
          <small>{r.reviewer_name || 'Guest'}{r.visit_date ? ` · ${r.visit_date}` : ''}</small>
          {onChanged && r.id && <Reply review={r} onChanged={onChanged} />}
        </div>
      ))}
      {reviews.length > PAGE && (
        <button type="button" className="auth-switch" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : `Show all ${reviews.length}`}
        </button>
      )}
    </section>
  )
}
