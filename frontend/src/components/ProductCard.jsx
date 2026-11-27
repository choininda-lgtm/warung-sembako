import { useState } from 'react'
import { getAssetUrl } from '../api'
import { formatQty, formatRupiah } from '../lib/format'

export default function ProductCard({ product, onAdd }) {
  const [variantIdx, setVariantIdx] = useState(0)
  const [imageFailed, setImageFailed] = useState(false)

  const variant = product.variants[variantIdx] ?? product.variants[0]
  const minCost = Math.min(...product.variants.map((v) => v.unitCost))
  const soldOut = product.stock < minCost
  const selectId = `size-${product.id}`

  return (
    <article className={`product-card${soldOut ? ' product-card--soldout' : ''}`}>
      <div className="product-card__media">
        {product.image && !imageFailed ? (
          <img src={getAssetUrl(product.image)} alt={product.name} loading="lazy" onError={() => setImageFailed(true)} />
        ) : (
          <div className="product-card__placeholder" role="img" aria-label={`Foto ${product.name} belum tersedia`}>🛍️</div>
        )}
        <span className="product-card__tag">{product.category}</span>
      </div>

      <div className="product-card__body">
        <div>
          <h3>{product.name}</h3>
          <p className={`product-card__stock${soldOut ? ' is-out' : ''}`}>
            {soldOut ? 'Stok habis' : `Stok: ${formatQty(product.stock)}`}
          </p>

          {product.hasVariants && (
            <>
              <label className="sr-only" htmlFor={selectId}>Pilih ukuran {product.name}</label>
              <select
                id={selectId}
                className="product-card__select"
                value={variantIdx}
                onChange={(e) => setVariantIdx(Number(e.target.value))}
              >
                {product.variants.map((v, i) => (
                  <option key={v.id} value={i}>{v.label}</option>
                ))}
              </select>
            </>
          )}
        </div>

        <div>
          <p className="product-card__price">{formatRupiah(variant.price)}</p>
          <button type="button" className="btn btn--primary btn--block" disabled={soldOut} onClick={() => onAdd(product, variant)}>
            {soldOut ? 'Habis' : '+ Tambah ke keranjang'}
          </button>
        </div>
      </div>
    </article>
  )
}
