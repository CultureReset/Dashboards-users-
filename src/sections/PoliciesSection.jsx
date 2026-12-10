import EmptyState from '../components/EmptyState'
export default function PoliciesSection({ entity, onChanged }) {
  const policies = entity.policies || []
  if (!policies.length) {
    return (
      <EmptyState
        label="Policies"
        noun="policy"
        table="entity_policies"
        reason="Cancellation, pets, parking and similar rules. The Policies block is missing from your public page until you add one."
        onChanged={onChanged}
      />
    )
  }

  return (
    <section className="panel">
      <h2>Policies</h2>
      {policies.map((p) => (
        <details key={p.id} className="faq-row">
          <summary>{p.title || p.type || p.policy_type}</summary>
          <p>{p.body || p.content}</p>
        </details>
      ))}
    </section>
  )
}
