import { useEffect, useState } from 'react'
import { api, setToken } from '../api'
import { CATEGORIES } from '../lib/constants'
import { formatQty, formatRupiah } from '../lib/format'

const EMPTY_FORM = { name: '', price: '', stock: '', category: CATEGORIES[0].name, image: '' }


function ProductFields({ form, onChange, idPrefix, imageFile, onImageChange, currentImage }) {
  const set = (field) => (e) => onChange({ ...form, [field]: e.target.value })

  const [preview, setPreview] = useState(currentImage || '')

  useEffect(() => {
    if (!imageFile) {
      setPreview(currentImage || '')
      return
    }

    const objectUrl = URL.createObjectURL(imageFile)
    setPreview(objectUrl)

    return () => URL.revokeObjectURL(objectUrl)
  }, [imageFile, currentImage])

  const handleImageChange = (e) => {
    const file = e.target.files?.[0]

    if (!file) return

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

    if (!allowedTypes.includes(file.type)) {
      alert('Format foto harus JPG, PNG, atau WebP.')
      e.target.value = ''
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      alert('Ukuran foto maksimal 2 MB.')
      e.target.value = ''
      return
    }

    onImageChange(file)
  }

  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-name`}>Nama barang</label>
        <input id={`${idPrefix}-name`} type="text" maxLength={100} value={form.name} onChange={set('name')} required />
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-price`}>Harga dasar (Rp)</label>
        <input id={`${idPrefix}-price`} type="number" min="0" step="1" value={form.price} onChange={set('price')} required />
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-stock`}>Stok</label>
        <input id={`${idPrefix}-stock`} type="number" min="0" step="any" value={form.stock} onChange={set('stock')} required />
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-category`}>Kategori</label>
        <select id={`${idPrefix}-category`} value={form.category} onChange={set('category')}>
          {CATEGORIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
        </select>
      </div>

      <div className="field field--wide">
        <label htmlFor={`${idPrefix}-image`}>Foto produk (JPG, PNG, WebP — maks. 2 MB)</label>
        <input
          id={`${idPrefix}-image`}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageChange}
        />

        {preview && (
          <div style={{ marginTop: '12px' }}>
            <img
              src={preview}
              alt="Preview foto produk"
              style={{
                width: '140px',
                height: '140px',
                objectFit: 'cover',
                borderRadius: '10px',
              }}
            />
          </div>
        )}
      </div>
    </>
  )
}


export default function AdminPanel({ products, isAdmin, onLoggedIn, onLoggedOut, onClose, onChanged, notify }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)

  const [form, setForm] = useState(EMPTY_FORM)
  const [imageFile, setImageFile] = useState(null)

  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState(EMPTY_FORM)
  const [editImageFile, setEditImageFile] = useState(null)

  const [busy, setBusy] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoggingIn(true)
    try {
      const data = await api.login(username.trim(), password)
      setToken(data.token)
      setUsername('')
      setPassword('')
      onLoggedIn()
      notify('Login berhasil.')
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setLoggingIn(false)
    }
  }

  // Jalankan aksi admin, tampilkan hasilnya, lalu muat ulang daftar produk.
  const run = async (action, successMessage) => {
    setBusy(true)
    try {
      await action()
      if (successMessage) notify(successMessage)
      await onChanged()
      return true
    } catch (err) {
      notify(err.message, 'error')
      return false
    } finally {
      setBusy(false)
    }
  }

  const toPayload = (f) => ({
    name: f.name.trim(),
    price: Number(f.price),
    stock: Number(f.stock),
    category: f.category,
  })

  const handleAdd = async (e) => {
    e.preventDefault()

    const ok = await run(async () => {
      const created = await api.createProduct(toPayload(form))

      if (imageFile) {
        await api.uploadProductImage(created.id, imageFile)
      }
    }, 'Produk baru berhasil ditambahkan.')

    if (ok) {
      setForm(EMPTY_FORM)
      setImageFile(null)
    }
  }

  const startEdit = (p) => {
    setEditingId(p.id)
    setEditImageFile(null)

    setEditForm({
      name: p.name,
      price: String(p.price),
      stock: String(p.stock),
      category: p.category,
    })
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()

    const ok = await run(async () => {
     await api.updateProduct(editingId, toPayload(editForm))

      if (editImageFile) {
        await api.uploadProductImage(editingId, editImageFile)
      }
    }, 'Produk berhasil diperbarui.')

    if (ok) {
      setEditingId(null)
      setEditImageFile(null)
    }
  } 

  const handleDelete = (p) => {
    if (window.confirm(`Hapus "${p.name}"? Tindakan ini tidak bisa dibatalkan.`)) {
      run(() => api.deleteProduct(p.id), 'Produk dihapus.')
    }
  }

  const handleStock = (p, delta) => run(() => api.updateProduct(p.id, { stockDelta: delta }))

  return (
    <section className="admin" aria-label="Panel admin">
      {!isAdmin ? (
        <div className="admin__login">
          <h2>🔐 Login admin</h2>
          <form onSubmit={handleLogin}>
            <div className="field">
              <label htmlFor="admin-user">Username</label>
              <input id="admin-user" type="text" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="admin-pass">Password</label>
              <div className="password-wrap">
                <input
                  id="admin-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button type="button" aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setShowPassword((s) => !s)}>
                  {showPassword ? 'Sembunyikan' : 'Lihat'}
                </button>
              </div>
            </div>
            <button type="submit" className="btn btn--primary btn--block" disabled={loggingIn}>
              {loggingIn ? 'Memeriksa...' : 'Masuk dashboard'}
            </button>
            <button type="button" className="btn btn--ghost btn--block" onClick={onClose}>Kembali ke toko</button>
          </form>
        </div>
      ) : (
        <div>
          <div className="admin__bar">
            <h2>⚙️ Dashboard admin</h2>
            <div className="admin__bar-actions">
              <button type="button" className="btn btn--ghost" onClick={onClose}>Tutup</button>
              <button type="button" className="btn btn--danger" onClick={onLoggedOut}>Keluar</button>
            </div>
          </div>

          <form className="admin__add" onSubmit={handleAdd}>
            <ProductFields
              form={form}
              onChange={setForm}
              idPrefix="new"
              imageFile={imageFile}
              onImageChange={setImageFile}
            />
            <button type="submit" className="btn btn--primary field--wide" disabled={busy}>Simpan produk baru</button>
          </form>

          <div className="admin__list">
            {products.map((p) => (
              <div key={p.id} className="admin__item">
                {editingId === p.id ? (
                  <form onSubmit={handleSaveEdit} className="admin__edit">
                    <ProductFields
                      form={editForm}
                      onChange={setEditForm}
                      idPrefix={`edit-${p.id}`}
                      imageFile={editImageFile}
                      onImageChange={setEditImageFile}
                      currentImage={p.image}
                    />
                    <div className="admin__edit-actions field--wide">
                      <button type="submit" className="btn btn--primary" disabled={busy}>Simpan</button>
                      <button type="button" className="btn btn--ghost" onClick={() => { 
                                                                                        setEditingId(null)
                                                                                        setEditImageFile(null)
                                                                                      }}>Batal</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="admin__item-head">
                      <div>
                        <p className="admin__item-name">{p.name}</p>
                        <p className="admin__item-meta">
                          {formatRupiah(p.price)} · Stok: {formatQty(p.stock)}
                          {p.hasVariants && ` · ${p.variants.length} varian`}
                        </p>
                      </div>
                      <div className="admin__item-actions">
                        <button type="button" className="btn btn--small" aria-label={`Edit ${p.name}`} onClick={() => startEdit(p)}>Edit</button>
                        <button type="button" className="btn btn--small btn--danger" aria-label={`Hapus ${p.name}`} disabled={busy} onClick={() => handleDelete(p)}>Hapus</button>
                      </div>
                    </div>
                    <div className="admin__stock">
                      <span>Ubah stok</span>
                      <div>
                        <button type="button" className="btn btn--small btn--danger" aria-label={`Kurangi stok ${p.name}`} disabled={busy} onClick={() => handleStock(p, -1)}>−</button>
                        <button type="button" className="btn btn--small btn--primary" aria-label={`Tambah stok ${p.name}`} disabled={busy} onClick={() => handleStock(p, 1)}>+</button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ))}
            {products.length === 0 && <p className="admin__empty">Belum ada produk. Tambahkan lewat formulir di atas.</p>}
          </div>
        </div>
      )}
    </section>
  )
}
