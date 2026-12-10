import EmptyState from '../components/EmptyState'
export default function FaqsSection({ entity, onChanged }) {
  const faqs = entity.faqs || []
  if (!faqs.length) {
    return (
      <EmptyState
        label="FAQs"
        noun="FAQ"
        table="faqs"
        reason="The FAQ block is missing from your public page until you add a question and answer."
        onChanged={onChanged}
      />
    )
  }

  return (
    <section className="panel">
      <h2>FAQs</h2>
      {faqs.map((f) => (
        <details key={f.id} className="faq-row">
          <summary>{f.question}</summary>
          <p>{f.answer}</p>
        </details>
      ))}
    </section>
  )
}
