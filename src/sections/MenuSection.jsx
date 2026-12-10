import { money } from '../lib/format'
import ItemList from '../components/ItemList'
import EmptyState from '../components/EmptyState'

// menu_sections / drink_sections arrive as section rows with `items` nested
// (the public listing nests them; for a hidden listing Dashboard nests the
// owner's own menu_items / drink_items rows by section_id, see
// mergeEntitySources). Each item is editable in place.
const ITEM_TABLE = { menu_sections: 'menu_items', drink_sections: 'drink_items' }

export default function MenuSection({ entity, sectionsKey, title, onChanged }) {
  const sections = entity[sectionsKey] || []
  if (!sections.length) {
    const noun = title === 'Drinks' ? 'drink section' : 'menu section'
    return (
      <EmptyState
        label={title}
        noun={noun}
        table={sectionsKey}
        reason={`Add a group such as "Appetizers", then put dishes inside it. The ${title} block is missing from your public page until you do.`}
        onChanged={onChanged}
      />
    )
  }
  const table = ITEM_TABLE[sectionsKey]

  return (
    <section className="panel">
      <h2>{title}</h2>
      {sections.map((sec) => (
        <div key={sec.id} className={`menu-subsection${sec.is_active === false ? ' is-off' : ''}`}>
          <h3>
            {sec.section_name}
            {sec.is_active === false && <em className="off-tag"> hidden</em>}
          </h3>
          <ItemList
            table={table}
            fixed={sec.synthetic ? {} : { section_id: sec.id }}
            items={sec.items || []}
            onChanged={onChanged}
            noun={title === 'Drinks' ? 'drink' : 'dish'}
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
                  {item.has_market_price ? 'Market price' : money(item.price)}
                </div>
              </div>
            )}
          />
        </div>
      ))}
    </section>
  )
}
