import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, clearToken, getToken } from './api'
import { useCart } from './hooks/useCart'
import AdminPanel from './components/AdminPanel'
import Cart from './components/Cart'
import CategoryBar from './components/CategoryBar'
import Header from './components/Header'
import Hero from './components/Hero'
import ProductCard from './components/ProductCard'
import Toast from './components/Toast'

export default function App() {
  const [products, setProducts] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('Semua')

  const [hash, setHash] = useState(window.location.hash)
  const [isAdmin, setIsAdmin] = useState(() => Boolean(getToken()))
  const [toast, setToast] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState(null)

  const toastTimer = useRef(null)
  const cart = useCart(products, loaded)

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type })
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 4500)
  }, [])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const loadProducts = useCallback(async () => {
    try {
      setProducts(await api.getProducts())
      setLoaded(true)
      setLoadError('')
    } catch (err) {
      setLoadError(err.message)
    }
  }, [])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  // Panel admin hanya tampil di alamat /#admin (tidak ada tombol di halaman toko).
  useEffect(() => {
    const onHash = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const isAdminView = hash === '#admin'

  // Pastikan token yang tersimpan masih berlaku.
  useEffect(() => {
    if (!getToken()) return
    api.me().catch(() => {
      clearToken()
      setIsAdmin(false)
    })
  }, [])

  useEffect(() => {
    const onExpired = () => {
      setIsAdmin(false)
      notify('Sesi admin berakhir. Silakan login ulang.', 'error')
    }
    window.addEventListener('admin-session-expired', onExpired)
    return () => window.removeEventListener('admin-session-expired', onExpired)
  }, [notify])

  const closeAdmin = () => {
    window.location.hash = ''
  }

  const handleLogout = () => {
    clearToken()
    setIsAdmin(false)
    closeAdmin()
  }

  const handleAdd = (product, variant) => {
    const result = cart.add(product, variant)
    if (!result.ok) notify(result.message, 'error')
  }

  const handleCheckout = async ({ customerName, note }) => {
    if (submitting || cart.lines.length === 0) return false

    // Buka tab sekarang (masih dalam aksi klik) supaya tidak diblokir popup blocker setelah await.
    const waWindow = window.open('', '_blank')
    setSubmitting(true)

    try {
      const data = await api.checkout({
        customerName,
        note,
        items: cart.lines.map((l) => ({ productId: l.product.id, variantId: l.variant.id, qty: l.qty })),
      })

      setReceipt({
        orderId: data.orderId,
        name: customerName,
        note,
        items: data.items,
        total: data.total,
        waUrl: data.waUrl,
      })
      cart.clear()
      loadProducts()

      if (waWindow && !waWindow.closed) {
        waWindow.opener = null
        waWindow.location.href = data.waUrl
        notify('Pesanan tercatat. Kirim pesan di WhatsApp untuk menyelesaikan.')
      } else {
        notify('Pesanan tercatat. Tekan tombol "Buka WhatsApp" di struk untuk mengirim.')
      }
      return true
    } catch (err) {
      if (waWindow) waWindow.close()
      notify(err.message, 'error')
      if (err.status === 409) loadProducts() // stok/harga berubah, tampilkan data terbaru
      return false
    } finally {
      setSubmitting(false)
    }
  }

  const visibleProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return products.filter(
      (p) => (selectedCategory === 'Semua' || p.category === selectedCategory) && p.name.toLowerCase().includes(term),
    )
  }, [products, searchTerm, selectedCategory])

  return (
    <div className="app">
      <a className="skip-link" href="#katalog">Lewati ke daftar produk</a>

      <div className="topbar">🕒 Buka Setiap Hari · 07.00 – 22.00 WIB</div>
      <Header searchTerm={searchTerm} onSearch={setSearchTerm} cartCount={cart.count} />

      <main className="page">
        {isAdminView ? (
          <AdminPanel
            products={products}
            isAdmin={isAdmin}
            onLoggedIn={() => setIsAdmin(true)}
            onLoggedOut={handleLogout}
            onClose={closeAdmin}
            onChanged={loadProducts}
            notify={notify}
          />
        ) : (
          <>
            <Hero />
            <CategoryBar selected={selectedCategory} onSelect={setSelectedCategory} />
          </>
        )}

        <div className="layout" id="katalog">
          <section aria-labelledby="catalog-title">
            <div className="catalog__head">
              <h2 id="catalog-title">Produk kami</h2>
              {loaded && <span>{visibleProducts.length} produk</span>}
            </div>

            {!loaded && !loadError && <p className="state-message" role="status">Memuat produk...</p>}

            {loadError && !loaded && (
              <div className="state-message state-message--error" role="alert">
                <p>{loadError}</p>
                <button type="button" className="btn btn--primary" onClick={loadProducts}>Coba lagi</button>
              </div>
            )}

            {loaded && visibleProducts.length === 0 && (
              <p className="state-message">
                {products.length === 0
                  ? 'Belum ada produk yang dijual.'
                  : 'Tidak ada produk yang cocok. Coba kata kunci atau kategori lain.'}
              </p>
            )}

            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} onAdd={handleAdd} />
              ))}
            </div>
          </section>

          <Cart
            lines={cart.lines}
            total={cart.total}
            submitting={submitting}
            receipt={receipt}
            onAdd={handleAdd}
            onDecrease={cart.decrease}
            onCheckout={handleCheckout}
            onDismissReceipt={() => setReceipt(null)}
          />
        </div>
      </main>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  )
}
