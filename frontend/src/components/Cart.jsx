import { useState } from 'react'
import { formatRupiah } from '../lib/format'

export default function Cart({ lines, total, submitting, receipt, onAdd, onDecrease, onCheckout, onDismissReceipt }) {
  const [name, setName] = useState('')
  const [note, setNote] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    const ok = await onCheckout({ customerName: name.trim(), note: note.trim() })
    if (ok) {
      setName('')
      setNote('')
    }
  }

  return (
    <aside className="cart-column" id="keranjang" aria-label="Keranjang belanja">
      <div className="cart">
        <h2>🛒 Keranjang belanja</h2>

        {lines.length === 0 ? (
          <p className="cart__empty">Keranjang masih kosong. Pilih barang dari daftar produk.</p>
        ) : (
          <>
            <ul className="cart__items">
              {lines.map((line) => (
                <li key={line.key} className="cart__item">
                  <div>
                    <h4>{line.name}</h4>
                    <span>{formatRupiah(line.price)}</span>
                  </div>
                  <div className="qty">
                    <button type="button" aria-label={`Kurangi ${line.name}`} onClick={() => onDecrease(line.key)}>−</button>
                    <span aria-live="polite">{line.qty}</span>
                    <button type="button" aria-label={`Tambah ${line.name}`} onClick={() => onAdd(line.product, line.variant)}>+</button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="cart__total">
              <span>Total pembayaran</span>
              <strong>{formatRupiah(total)}</strong>
            </div>

            <form className="cart__form" onSubmit={handleSubmit}>
              <label htmlFor="customer-name">Nama pemesan</label>
              <input id="customer-name" type="text" maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />

              <label htmlFor="customer-note">Alamat / catatan pengiriman</label>
              <textarea id="customer-note" maxLength={300} rows={3} value={note} onChange={(e) => setNote(e.target.value)} required />

              <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
                {submitting ? 'Memproses pesanan...' : 'Pesan via WhatsApp'}
              </button>
            </form>
          </>
        )}
      </div>

      {receipt && (
        <div className="receipt" role="status">
          <div className="receipt__head">
            <h3>🧾 Pesanan #{receipt.orderId} tercatat</h3>
            <button type="button" className="receipt__close" aria-label="Tutup struk" onClick={onDismissReceipt}>✕</button>
          </div>
          <p><strong>Pemesan:</strong> {receipt.name}</p>
          <p><strong>Catatan:</strong> {receipt.note}</p>
          <ul>
            {receipt.items.map((it, i) => (
              <li key={i}>{it.name} ({it.qty}x)</li>
            ))}
          </ul>
          <p className="receipt__total">Total: {formatRupiah(receipt.total)}</p>
          <a className="btn btn--whatsapp btn--block" href={receipt.waUrl} target="_blank" rel="noopener noreferrer">
            Buka WhatsApp untuk kirim pesanan
          </a>
          <p className="receipt__hint">Pesanan baru sampai ke toko setelah pesan WhatsApp terkirim.</p>
        </div>
      )}
    </aside>
  )
}
