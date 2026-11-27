import { useCallback, useEffect, useMemo } from 'react'
import { usePersistentState } from './usePersistentState'

const EPS = 1e-9
const lineKey = (productId, variantId) => `${productId}:${variantId ?? 'base'}`

/**
 * Keranjang hanya menyimpan { "produk:varian": qty }. Nama, harga, dan stok selalu
 * dibaca dari data produk terbaru, jadi tidak ada harga basi atau produk yang sudah dihapus.
 */
export function useCart(products, loaded) {
  const [qtys, setQtys] = usePersistentState('warung_cart_v1', {})

  const lines = useMemo(() => {
    const byId = new Map(products.map((p) => [String(p.id), p]))
    const result = []
    for (const [key, qty] of Object.entries(qtys)) {
      const [pid, vid] = key.split(':')
      const product = byId.get(pid)
      const variant = product?.variants.find((v) => String(v.id ?? 'base') === vid)
      if (!product || !variant || !Number.isInteger(qty) || qty < 1) continue
      result.push({
        key,
        product,
        variant,
        qty,
        price: variant.price,
        name: variant.label ? `${product.name} (${variant.label})` : product.name,
      })
    }
    return result
  }, [products, qtys])

  // Buang item yang sudah tidak ada di katalog (hanya setelah produk berhasil dimuat).
  useEffect(() => {
    if (!loaded) return
    const valid = new Set(lines.map((l) => l.key))
    if (Object.keys(qtys).some((k) => !valid.has(k))) {
      setQtys((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => valid.has(k))))
    }
  }, [loaded, lines, qtys, setQtys])

  const add = useCallback(
    (product, variant) => {
      // Stok dihitung per produk, gabungan semua varian ukuran di keranjang.
      const used = lines
        .filter((l) => l.product.id === product.id)
        .reduce((sum, l) => sum + l.variant.unitCost * l.qty, 0)
      if (used + variant.unitCost > product.stock + EPS) {
        return { ok: false, message: `Stok ${product.name} tidak cukup untuk ditambah lagi.` }
      }
      const key = lineKey(product.id, variant.id)
      setQtys((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }))
      return { ok: true }
    },
    [lines, setQtys],
  )

  const decrease = useCallback(
    (key) =>
      setQtys((prev) => {
        const next = { ...prev }
        const qty = (prev[key] || 0) - 1
        if (qty > 0) next[key] = qty
        else delete next[key]
        return next
      }),
    [setQtys],
  )

  const clear = useCallback(() => setQtys({}), [setQtys])

  const total = useMemo(() => lines.reduce((s, l) => s + l.price * l.qty, 0), [lines])
  const count = useMemo(() => lines.reduce((s, l) => s + l.qty, 0), [lines])

  return { lines, total, count, add, decrease, clear }
}
