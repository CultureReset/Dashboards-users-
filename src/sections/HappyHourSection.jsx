import { fmtTime, money } from '../lib/format'
import ItemList from '../components/ItemList'
import EmptyState from '../components/EmptyState'

export default function HappyHourSection({ entity, onChanged }) {
  const sections = entity.happy_hour_sections || []
  const hasTimeLine = !!entity.hh_start
  if (!sections.length && !hasTimeLine) {
    return (
      <EmptyState
        label="Happy Hour"
        noun="happy hour section"
        table="happy_hour_sections"
        reason="Add a group of deals. Set the days and times under Profile. The Happy Hour block is missing from your public page until then."
        onChanged={onChanged}
      />
    )
  }

  return (
    <section className="panel">
      <h2>Happy Hour</h2>
      {hasTimeLine && (
        <p className="happy-hour-time">
          {entity.hh_days ? `${entity.hh_days} · ` : ''}
          {fmtTime(entity.hh_start)} – {fmtTime(entity.hh_end)}
          {entity.hh_description ? ` — ${entity.hh_description}` : ''}
          <br />
          <small>Change the days and times under Profile.</small>
        </p>
      )}
      {sections.map((sec) => (
        <div key={sec.id} className="menu-subsection">
          <h3>
            {sec.section_name}
            {(sec.start_time || sec.end_time) && (
              <small> · {fmtTime(sec.start_time)} – {fmtTime(sec.end_time)}</small>
            )}
          </h3>
          <ItemList
            table="happy_hour_items"
            fixed={sec.synthetic ? {} : { section_id: sec.id }}
            items={sec.items || []}
            onChanged={onChanged}
            noun="deal"
            renderItem={(item) => (
              <div className={`menu-item${item.is_available === false ? ' is-off' : ''}`}>
                <div>
                  <div className="menu-item-name">
                    {item.item_name}
                    {item.is_available === false && <em className="off-tag"> unavailable</em>}
                  </div>
                  {item.description && <div className="menu-item-desc">{item.description}</div>}
                </div>
                <div className="menu-item-price">
                  {item.original_price && <span className="strike">{money(item.original_price)}</span>}
                  {money(item.price)}
                </div>
              </div>
            )}
          />
        </div>
      ))}
    </section>
  )
}
