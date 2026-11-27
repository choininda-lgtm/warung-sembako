# Warung Sembako

Aplikasi website toko sembako yang dikembangkan untuk memudahkan pelanggan melihat produk dan melakukan pemesanan secara online.

## Overview

Warung Sembako merupakan proyek pengembangan aplikasi web dengan sistem frontend, backend, dan database yang terintegrasi. Aplikasi ini menyediakan katalog produk serta panel administrasi untuk pengelolaan data toko.

## Features

- **Product Catalog** — Menampilkan produk berdasarkan kategori.
- **Product Variants** — Mendukung pilihan varian produk.
- **Shopping Cart** — Mengelola daftar belanja sebelum pemesanan.
- **WhatsApp Ordering** — Memudahkan pelanggan melakukan pemesanan melalui WhatsApp.
- **Admin Dashboard** — Mengelola produk, harga, stok, dan informasi toko.
- **Authentication** — Melindungi akses pengelolaan produk melalui autentikasi admin.
- **Inventory Management** — Memperbarui stok berdasarkan transaksi pemesanan.

## Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript, CSS |
| Backend | Node.js, Express.js |
| Database | MySQL / MariaDB |
| Authentication | JSON Web Token (JWT) |
| Package Manager | npm |

## Project Structure

```text
warung-sembako/
├── backend/       # REST API dan server
├── database/      # Database schema
├── frontend/      # Aplikasi React
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Node.js
- npm
- MySQL atau MariaDB

### Installation

1. Clone repository:

   ```bash
   git clone https://github.com/choininda-lgtm/warung-sembako.git
   ```

2. Masuk ke direktori proyek dan instal dependensi backend serta frontend.

3. Siapkan konfigurasi environment berdasarkan file `.env.example` yang tersedia di masing-masing direktori.

4. Siapkan database menggunakan schema yang tersedia di folder `database`.

5. Jalankan backend dan frontend menggunakan perintah pengembangan yang tersedia pada masing-masing `package.json`.

## Project Status

Developed as a personal portfolio project.

---

**Developed by [choiriaaaa](https://github.com/choininda-lgtm)**
