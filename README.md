# Warung Sembako (versi perbaikan)

Struktur:

```
backend/    API Express + MySQL (server.js, scripts/set-admin.js)
database/   schema.sql (migrasi: varian, pesanan, kolom stok desimal)
frontend/   React + Vite
```

## Cara menjalankan (lokal, XAMPP)

1. **Backup database** lewat phpMyAdmin (Export), lalu jalankan `database/schema.sql` di tab SQL.
   Periksa tabel `product_variants` hasilnya (varian awal telur dan beras dibuat dari nama produk).
2. **Backend**
   ```bash
   cd backend
   cp .env.example .env        # isi JWT_SECRET (petunjuk ada di file), DB_*, CORS_ORIGINS
   npm install
   npm run set-admin -- admin PasswordKuatKamu   # menyimpan password sebagai hash bcrypt
   npm start
   ```
3. **Frontend**
   ```bash
   cd frontend
   cp .env.example .env        # VITE_API_URL=http://localhost:5000
   npm install
   npm run dev
   ```
4. Panel admin: buka `http://localhost:5173/#admin` (tidak ada tombol admin di halaman toko).

## Yang berubah

- Login admin sekarang menghasilkan token JWT; tambah/ubah/hapus produk wajib token.
- Harga dan stok dihitung server dari database. Checkout berjalan dalam satu transaksi dan mencatat pesanan.
- Varian ukuran (telur, beras) disimpan di tabel `product_variants`, bukan lagi ditebak dari nama produk.
- Keranjang tersimpan di localStorage, mengikuti stok dan harga terbaru.
- Tidak ada lagi `alert()`, `localhost` yang di-hardcode, atau error database mentah ke klien.

## Sebelum deploy

- Ganti user DB `root` dengan user khusus (contoh perintahnya di akhir `schema.sql`).
- Isi `CORS_ORIGINS` dengan domain asli, pakai HTTPS, dan isi `TRUST_PROXY` bila di belakang proxy.
- Build frontend: `npm run build`, lalu sajikan folder `dist`. Jika API di domain yang sama (`/api`), kosongkan `VITE_API_URL`.
- Ganti `src/assets/warung.jpg` dengan fotomu sendiri (lihat catatan hak cipta di chat).

## File lama yang bisa dihapus

`package_1.json`, `package-lock_1.json`, `hero.png`, `react.svg`, `vite.svg`, `icons.svg`, `favicon.svg`
(favicon sekarang emoji inline), dan `App.css`/`index.css` lama (sudah diganti).
