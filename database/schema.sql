-- Migrasi untuk warung_db. JALANKAN SETELAH BACKUP (phpMyAdmin > Export).
-- Aman dijalankan ulang (memakai IF NOT EXISTS / NOT EXISTS).
-- Asumsi: tabel products(id, name, price, stock, category, image), admin(id, username, password),
--         settings(setting_key, setting_value). Cocokkan dengan struktur aslimu.

USE warung_db;

-- 1. Stok boleh desimal (mis. 0.5 liter beras) dan hash bcrypt butuh 60 karakter.
ALTER TABLE products MODIFY stock DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE admin    MODIFY password VARCHAR(255) NOT NULL;

-- 2. Varian ukuran per produk (menggantikan logika "nama mengandung telur/beras" di frontend).
--    harga   = fixed_price jika diisi, selain itu products.price * price_factor
--    unit_cost = berapa satuan stok yang berkurang untuk 1 pembelian varian ini
CREATE TABLE IF NOT EXISTS product_variants (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  product_id   INT NOT NULL,
  label        VARCHAR(50) NOT NULL,
  price_factor DECIMAL(6,3) NULL,
  fixed_price  INT NULL,
  unit_cost    DECIMAL(10,2) NOT NULL DEFAULT 1,
  sort_order   INT NOT NULL DEFAULT 0,
  INDEX idx_variants_product (product_id)
);

-- 3. Catatan pesanan (dibuat bersamaan dengan pemotongan stok).
CREATE TABLE IF NOT EXISTS orders (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  customer_name VARCHAR(80) NOT NULL,
  note          VARCHAR(300) NOT NULL,
  total         BIGINT NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  order_id   INT NOT NULL,
  product_id INT NOT NULL,
  variant_id INT NULL,
  name       VARCHAR(160) NOT NULL,
  price      INT NOT NULL,
  qty        INT NOT NULL,
  INDEX idx_items_order (order_id)
);

-- 4. Varian awal sesuai logika lama di App.jsx. PERIKSA hasilnya.
--    Telur: stok dihitung dalam BUTIR (1 kg dianggap 16 butir), products.price = harga per kg.
INSERT INTO product_variants (product_id, label, price_factor, fixed_price, unit_cost, sort_order)
SELECT p.id, v.label, v.price_factor, v.fixed_price, v.unit_cost, v.sort_order
FROM products p
JOIN (
  SELECT '1 Butir' AS label, CAST(NULL AS DECIMAL(6,3)) AS price_factor, 2500 AS fixed_price, 1 AS unit_cost, 1 AS sort_order
  UNION ALL SELECT '2 Butir', NULL, 5000, 2, 2
  UNION ALL SELECT '1/4 kg', 0.25, NULL, 4, 3
  UNION ALL SELECT '1/2 kg', 0.5, NULL, 8, 4
  UNION ALL SELECT '1 kg', 1, NULL, 16, 5
) v
WHERE LOWER(p.name) LIKE '%telur%'
  AND NOT EXISTS (SELECT 1 FROM product_variants x WHERE x.product_id = p.id);

--    Beras: stok dihitung dalam LITER, products.price = harga per liter.
INSERT INTO product_variants (product_id, label, price_factor, fixed_price, unit_cost, sort_order)
SELECT p.id, v.label, v.price_factor, v.fixed_price, v.unit_cost, v.sort_order
FROM products p
JOIN (
  SELECT '1/2 Liter' AS label, CAST(0.5 AS DECIMAL(6,3)) AS price_factor, CAST(NULL AS SIGNED) AS fixed_price, 0.5 AS unit_cost, 1 AS sort_order
  UNION ALL SELECT '1 Liter', 1, NULL, 1, 2
) v
WHERE LOWER(p.name) LIKE '%beras%'
  AND NOT EXISTS (SELECT 1 FROM product_variants x WHERE x.product_id = p.id);

-- 5. Setelah ini, buat user DB khusus aplikasi (jangan pakai root) dan isi password admin dengan:
--    npm run set-admin -- <username> <password>
-- CREATE USER 'warung_app'@'localhost' IDENTIFIED BY 'ganti-dengan-password-kuat';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON warung_db.* TO 'warung_app'@'localhost';
