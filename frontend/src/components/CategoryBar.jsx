import { ALL_CATEGORY, CATEGORIES } from '../lib/constants'

export default function CategoryBar({ selected, onSelect }) {
  return (
    <section className="categories" aria-labelledby="cat-title">
      <h3 id="cat-title">Kategori pilihan</h3>
      <div className="categories__list">
        {[ALL_CATEGORY, ...CATEGORIES].map((cat) => (
          <button
            key={cat.name}
            type="button"
            className="cat-btn"
            aria-pressed={selected === cat.name}
            onClick={() => onSelect(cat.name)}
          >
            <span className="cat-btn__icon" aria-hidden="true">{cat.icon}</span>
            {cat.name}
          </button>
        ))}
      </div>
    </section>
  )
}
