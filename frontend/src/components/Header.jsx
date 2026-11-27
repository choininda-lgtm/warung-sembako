export default function Header({ searchTerm, onSearch, cartCount }) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <a className="brand" href="#katalog" aria-label="Warung Sembako, ke daftar produk">
          <span className="brand__icon" aria-hidden="true">🛒</span>
          <span>
            <span className="brand__name">Warung Sembako</span>
            <span className="brand__tagline">Lengkap, Halal & Terpercaya Setiap Hari</span>
          </span>
        </a>

        <div className="search">
          <label htmlFor="search" className="sr-only">Cari produk</label>
          <span className="search__icon" aria-hidden="true">🔍</span>
          <input
            id="search"
            type="search"
            placeholder="Cari beras, telur, minyak..."
            value={searchTerm}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>

        <a className="cart-link" href="#keranjang" aria-label={`Lihat keranjang, ${cartCount} barang`}>
          <span aria-hidden="true">🛒</span> Keranjang
          {cartCount > 0 && <span className="cart-link__badge">{cartCount}</span>}
        </a>
      </div>
    </header>
  )
}
