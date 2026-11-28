'use strict';
require('dotenv').config();

const crypto = require('crypto');
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');

const {
  PORT = 5000,
  DB_HOST = 'localhost',
  DB_PORT = 3306,
  DB_USER = 'root',
  DB_PASSWORD = '',
  DB_NAME = 'warung_db',
  DB_SSL = 'false',
  JWT_SECRET,
  CORS_ORIGINS = 'http://localhost:5173',
  STORE_NAME = 'Warung Sembako',
  TRUST_PROXY,
} = process.env;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('JWT_SECRET belum diatur atau kurang dari 32 karakter. Lihat .env.example.');
  process.exit(1);
}

const CATEGORIES = ['Sembako', 'Makanan Ringan', 'Minuman', 'Obat & Kesehatan'];
const TOKEN_TTL = '8h';

/* ---------- Database ---------- */

const pool = mysql.createPool({
  host: DB_HOST,
  port: Number(DB_PORT),
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  ssl: DB_SSL === 'true'
    ? { minVersion: 'TLSv1.2' }
    : undefined,
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
});

async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try { await conn.rollback(); } catch (_) { /* abaikan */ }
    throw err;
  } finally {
    conn.release();
  }
}

/* ---------- Helper & validasi ---------- */

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const bad = (message) => new HttpError(400, message);

const isBlank = (v) => v === undefined || v === null || v === '' || typeof v === 'boolean' || typeof v === 'object';

function parseId(v, label = 'ID') {
  const n = Number(v);
  if (isBlank(v) || !Number.isInteger(n) || n < 1) throw bad(`${label} tidak valid.`);
  return n;
}

function parseText(v, label, min, max) {
  if (typeof v !== 'string') throw bad(`${label} wajib diisi.`);
  const s = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  if (s.length < min || s.length > max) throw bad(`${label} harus ${min}-${max} karakter.`);
  return s;
}

function parseName(v) {
  return parseText(v, 'Nama produk', 1, 100).replace(/\s+/g, ' ');
}

function parsePrice(v) {
  const n = Number(v);
  if (isBlank(v) || !Number.isInteger(n) || n < 0 || n > 100000000) {
    throw bad('Harga harus bilangan bulat 0 sampai 100.000.000.');
  }
  return n;
}

function parseStock(v) {
  const n = Number(v);
  if (isBlank(v) || !Number.isFinite(n) || n < 0 || n > 1000000) throw bad('Stok harus angka 0 sampai 1.000.000.');
  return Math.round(n * 100) / 100;
}

function parseStockDelta(v) {
  const n = Number(v);
  if (isBlank(v) || !Number.isFinite(n) || Math.abs(n) > 1000000) throw bad('Perubahan stok tidak valid.');
  return Math.round(n * 100) / 100;
}

function parseCategory(v) {
  if (!CATEGORIES.includes(v)) throw bad('Kategori tidak valid.');
  return v;
}

function parseImage(v) {
  if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) return null;
  if (typeof v !== 'string' || v.length > 500) throw bad('URL gambar tidak valid.');
  const s = v.trim();
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const u = new URL(s);
    if (u.protocol === 'http:' || u.protocol === 'https:') return s;
  } catch (_) { /* jatuh ke error di bawah */ }
  throw bad('URL gambar harus diawali http:// atau https://');
}

const formatRupiah = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const formatQty = (n) => String(Math.round(n * 100) / 100);

function normalizePhone(value) {
  let d = String(value || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = `62${d.slice(1)}`;
  else if (d.startsWith('8')) d = `62${d}`;
  return d.length >= 9 && d.length <= 15 ? d : '';
}

const variantPrice = (product, v) =>
  v.fixed_price !== null && v.fixed_price !== undefined
    ? v.fixed_price
    : Math.round(product.price * (v.price_factor ?? 1));

function serializeProduct(p, variants = []) {
  return {
    id: p.id,
    name: p.name,
    price: p.price,
    stock: p.stock,
    category: p.category,
    image: p.has_image_data
      ? `/api/products/${p.id}/image`
      : p.image || null,
    hasVariants: variants.length > 0,
    variants: variants.length
      ? variants.map((v) => ({ id: v.id, label: v.label, price: variantPrice(p, v), unitCost: v.unit_cost }))
      : [{ id: null, label: '', price: p.price, unitCost: 1 }],
  };
}

/* ---------- App & middleware ---------- */

const app = express();
if (TRUST_PROXY) app.set('trust proxy', Number.isNaN(Number(TRUST_PROXY)) ? TRUST_PROXY : Number(TRUST_PROXY));

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: 'cross-origin',
    },
  })
);

app.use(
  cors({
    origin: CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '20kb' }));

const limiter = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message } });

app.use('/api', limiter(15 * 60 * 1000, 300, 'Terlalu banyak permintaan. Coba lagi nanti.'));
const loginLimiter = limiter(15 * 60 * 1000, 10, 'Terlalu banyak percobaan login. Coba lagi 15 menit lagi.');
const checkoutLimiter = limiter(10 * 60 * 1000, 20, 'Terlalu banyak pesanan dalam waktu singkat. Coba lagi nanti.');

function requireAdmin(req, res, next) {
  const [type, token] = (req.headers.authorization || '').split(' ');
  if (type !== 'Bearer' || !token) {
    return res.status(401).json({ success: false, message: 'Silakan login sebagai admin.' });
  }
  try {
    req.admin = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    return next();
  } catch (_) {
    return res.status(401).json({ success: false, message: 'Sesi berakhir. Silakan login ulang.' });
  }
}

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // Maksimal 2 MB
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(bad('Format foto harus JPG, PNG, atau WebP.'));
    }

    cb(null, true);
  },
});

function detectImageMime(buffer) {
  // JPG
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) return 'image/jpeg';

  // PNG
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) return 'image/png';

  // WebP
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) return 'image/webp';

  return null;
}

/* ---------- Rute: umum ---------- */

app.get('/api/health', async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
});

app.get('/api/products', async (req, res) => {
  const [products] = await pool.query(
  `SELECT id, name, price, stock, category, image,
   (image_data IS NOT NULL) AS has_image_data
   FROM products ORDER BY id DESC`
  );
  const [variants] = await pool.query(
    'SELECT id, product_id, label, price_factor, fixed_price, unit_cost FROM product_variants ORDER BY product_id, sort_order, id'
  );
  const byProduct = new Map();
  for (const v of variants) {
    if (!byProduct.has(v.product_id)) byProduct.set(v.product_id, []);
    byProduct.get(v.product_id).push(v);
  }
  res.set('Cache-Control', 'no-cache');
  res.json(products.map((p) => serializeProduct(p, byProduct.get(p.id))));
});

// Mengambil foto produk dari MariaDB
app.get('/api/products/:id/image', async (req, res) => {
  const id = parseId(req.params.id, 'ID produk');

  const [rows] = await pool.query(
    'SELECT image_data, image_mime FROM products WHERE id = ?',
    [id]
  );

  if (!rows.length || !rows[0].image_data) {
    return res.status(404).json({
      success: false,
      message: 'Foto produk tidak ditemukan.',
    });
  }

  res.set('Content-Type', rows[0].image_mime);
  res.set('Content-Disposition', 'inline');
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cache-Control', 'public, max-age=3600');

  res.send(rows[0].image_data);
});

// Mengunggah foto produk ke MariaDB
app.post(
  '/api/products/:id/image',
  requireAdmin,
  imageUpload.single('image'),
  async (req, res) => {
    const id = parseId(req.params.id, 'ID produk');

    if (!req.file) {
      throw bad('Pilih foto produk terlebih dahulu.');
    }

    const actualMime = detectImageMime(req.file.buffer);

    if (!actualMime || actualMime !== req.file.mimetype) {
      throw bad('Isi file bukan gambar JPG, PNG, atau WebP yang valid.');
    }

    const [rows] = await pool.query(
      'SELECT id FROM products WHERE id = ?',
      [id]
    );

    if (!rows.length) {
      throw new HttpError(404, 'Produk tidak ditemukan.');
    }

    await pool.query(
      `UPDATE products
       SET image_data = ?, image_mime = ?, image_name = ?, image = NULL
       WHERE id = ?`,
      [
        req.file.buffer,
        actualMime,
        req.file.originalname.slice(0, 255),
        id,
      ]
    );

    res.json({
      success: true,
      message: 'Foto produk berhasil disimpan.',
      image: `/api/products/${id}/image`,
    });
  }
);
/* ---------- Rute: admin ---------- */

const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);

app.post('/api/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password || username.length > 50 || password.length > 200) {
    throw bad('Username dan password wajib diisi.');
  }

  const [rows] = await pool.query('SELECT id, username, password FROM admin WHERE username = ? LIMIT 1', [username]);
  const admin = rows[0];
  const hasValidHash = admin && typeof admin.password === 'string' && admin.password.startsWith('$2');
  // Selalu jalankan bcrypt agar waktu respons tidak membocorkan keberadaan username.
  const matches = await bcrypt.compare(password, hasValidHash ? admin.password : DUMMY_HASH);

  if (!admin || !hasValidHash || !matches) {
    if (admin && !hasValidHash) console.warn('Password admin belum di-hash. Jalankan: npm run set-admin -- <username> <password>');
    throw new HttpError(401, 'Username atau password salah.');
  }

  const token = jwt.sign({ sub: admin.id, username: admin.username }, JWT_SECRET, { algorithm: 'HS256', expiresIn: TOKEN_TTL });
  res.json({ success: true, token });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  res.json({ success: true, username: req.admin.username });
});

app.post('/api/products', requireAdmin, async (req, res) => {
  const b = req.body || {};
  const data = {
    name: parseName(b.name),
    price: parsePrice(b.price),
    stock: parseStock(b.stock),
    category: parseCategory(b.category),
    image: parseImage(b.image),
  };
  const [result] = await pool.query(
    'INSERT INTO products (name, price, stock, category, image) VALUES (?, ?, ?, ?, ?)',
    [data.name, data.price, data.stock, data.category, data.image]
  );
  res.status(201).json(serializeProduct({ id: result.insertId, ...data }));
});

app.put('/api/products/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id, 'ID produk');
  const b = req.body || {};
  const sets = [];
  const values = [];

  // Hanya kolom dalam daftar ini yang boleh diubah (nama kolom tidak pernah berasal dari input).
  if ('name' in b) { sets.push('name = ?'); values.push(parseName(b.name)); }
  if ('price' in b) { sets.push('price = ?'); values.push(parsePrice(b.price)); }
  if ('category' in b) { sets.push('category = ?'); values.push(parseCategory(b.category)); }
  if ('image' in b) { sets.push('image = ?'); values.push(parseImage(b.image)); }
  if ('stock' in b && 'stockDelta' in b) throw bad('Kirim salah satu: stock atau stockDelta.');
  if ('stock' in b) { sets.push('stock = ?'); values.push(parseStock(b.stock)); }
  if ('stockDelta' in b) { sets.push('stock = GREATEST(0, stock + ?)'); values.push(parseStockDelta(b.stockDelta)); }

  if (!sets.length) throw bad('Tidak ada data yang diubah.');

  const [result] = await pool.query(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`, [...values, id]);
  if (result.affectedRows === 0) throw new HttpError(404, 'Produk tidak ditemukan.');
  res.json({ success: true, message: 'Produk berhasil diperbarui.' });
});

app.delete('/api/products/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id, 'ID produk');
  const deleted = await withTransaction(async (conn) => {
    await conn.query('DELETE FROM product_variants WHERE product_id = ?', [id]);
    const [result] = await conn.query('DELETE FROM products WHERE id = ?', [id]);
    return result.affectedRows;
  });
  if (!deleted) throw new HttpError(404, 'Produk tidak ditemukan.');
  res.json({ success: true, message: 'Produk berhasil dihapus.' });
});

/* ---------- Rute: checkout ---------- */

function parseCartItems(raw) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 50) throw bad('Keranjang kosong atau terlalu besar.');
  const merged = new Map();
  for (const item of raw) {
    if (!item || typeof item !== 'object') throw bad('Item keranjang tidak valid.');
    const productId = parseId(item.productId, 'ID produk');
    const variantId = item.variantId === null || item.variantId === undefined ? null : parseId(item.variantId, 'ID varian');
    const qty = Number(item.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw bad('Jumlah per item harus 1-99.');
    const key = `${productId}:${variantId}`;
    const prev = merged.get(key);
    merged.set(key, { productId, variantId, qty: (prev ? prev.qty : 0) + qty });
  }
  return [...merged.values()];
}

app.post('/api/checkout', checkoutLimiter, async (req, res) => {
  const b = req.body || {};
  const customerName = parseText(b.customerName, 'Nama', 1, 80).replace(/\s+/g, ' ');
  const note = parseText(b.note, 'Catatan pengiriman', 1, 300).replace(/\n{3,}/g, '\n\n');
  const items = parseCartItems(b.items);

  // Ambil nomor WA dulu supaya stok tidak terpotong kalau nomor belum diatur.
  const [settings] = await pool.query("SELECT setting_value FROM settings WHERE setting_key = 'whatsapp_number' LIMIT 1");
  const sellerWa = normalizePhone(settings[0] && settings[0].setting_value);
  if (!sellerWa) throw new HttpError(503, 'Pemesanan via WhatsApp belum bisa dipakai. Silakan hubungi toko langsung.');

  // Harga & stok dihitung dari database di dalam transaksi; data harga dari klien diabaikan.
  const order = await withTransaction(async (conn) => {
    const productIds = [...new Set(items.map((i) => i.productId))].sort((a, c) => a - c);
    const [products] = await conn.query('SELECT id, name, price, stock FROM products WHERE id IN (?) FOR UPDATE', [productIds]);
    const [variants] = await conn.query(
      'SELECT id, product_id, label, price_factor, fixed_price, unit_cost FROM product_variants WHERE product_id IN (?)',
      [productIds]
    );
    const productMap = new Map(products.map((p) => [p.id, p]));
    const stale = 'Ada produk yang sudah berubah atau tidak tersedia. Muat ulang halaman lalu coba lagi.';

    const lines = [];
    const needed = new Map();
    for (const item of items) {
      const product = productMap.get(item.productId);
      if (!product) throw new HttpError(409, stale);
      const productVariants = variants.filter((v) => v.product_id === product.id);

      let label = '';
      let price = product.price;
      let unitCost = 1;
      if (item.variantId === null) {
        if (productVariants.length) throw new HttpError(409, stale);
      } else {
        const variant = productVariants.find((v) => v.id === item.variantId);
        if (!variant) throw new HttpError(409, stale);
        label = variant.label;
        price = variantPrice(product, variant);
        unitCost = variant.unit_cost;
      }

      needed.set(product.id, (needed.get(product.id) || 0) + unitCost * item.qty);
      lines.push({
        productId: product.id,
        variantId: item.variantId,
        name: label ? `${product.name} (${label})` : product.name,
        price,
        qty: item.qty,
      });
    }

    for (const [productId, need] of needed) {
      const product = productMap.get(productId);
      const rounded = Math.round(need * 100) / 100;
      if (rounded > product.stock) {
        throw new HttpError(409, `Stok ${product.name} tidak cukup (tersisa ${formatQty(product.stock)}).`);
      }
      await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [rounded, productId]);
    }

    const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
    const [orderResult] = await conn.query('INSERT INTO orders (customer_name, note, total) VALUES (?, ?, ?)', [customerName, note, total]);
    await conn.query('INSERT INTO order_items (order_id, product_id, variant_id, name, price, qty) VALUES ?', [
      lines.map((l) => [orderResult.insertId, l.productId, l.variantId, l.name, l.price, l.qty]),
    ]);
    return { orderId: orderResult.insertId, lines, total };
  });

  let message = `Halo Kak, saya mau pesan dari ${STORE_NAME}:\n\n`;
  message += `*Pesanan #${order.orderId}*\n`;
  message += `*Nama:* ${customerName}\n`;
  message += `*Catatan pengiriman:* ${note}\n\n`;
  message += '*Detail belanjaan:*\n';
  order.lines.forEach((l, i) => {
    message += `${i + 1}. ${l.name} (${l.qty}x) - Rp ${formatRupiah(l.price * l.qty)}\n`;
  });
  message += `\n*Total: Rp ${formatRupiah(order.total)}*\n\nMohon segera disiapkan, terima kasih!`;

  res.json({
    success: true,
    orderId: order.orderId,
    total: order.total,
    items: order.lines.map((l) => ({ name: l.name, price: l.price, qty: l.qty })),
    waUrl: `https://api.whatsapp.com/send?phone=${sellerWa}&text=${encodeURIComponent(message)}`,
  });
});

/* ---------- Error handling ---------- */

app.use('/api', (req, res) =>
  res.status(404).json({
    success: false,
    message: 'Endpoint tidak ditemukan.',
  })
);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Error upload Multer
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;

    return res.status(status).json({
      success: false,
      message: err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran foto maksimal 2 MB.'
        : 'Upload foto tidak valid.',
    });
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({
      success: false,
      message: err.message,
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Format data tidak valid.',
    });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Data terlalu besar.',
    });
  }

  console.error(err);

  return res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan pada server.',
  });
});

app.listen(PORT, async () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);

  try {
    await pool.query('SELECT 1');
    console.log('Database terhubung.');
  } catch (err) {
    console.error('Koneksi database gagal:', err.message);
  }
});