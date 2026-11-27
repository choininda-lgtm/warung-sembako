'use strict';
// Membuat / mengganti password admin dengan hash bcrypt.
// Pakai: npm run set-admin -- <username> <password>
require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function main() {
  const [username, password] = process.argv.slice(2);
  if (!username || !password) {
    console.error('Pakai: npm run set-admin -- <username> <password>');
    process.exit(1);
  }
  if (username.length > 50) throw new Error('Username maksimal 50 karakter.');
  if (password.length < 8) throw new Error('Password minimal 8 karakter.');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'warung_db',
  });

  try {
    const hash = await bcrypt.hash(password, 12);
    const [rows] = await conn.query('SELECT id FROM admin WHERE username = ? LIMIT 1', [username]);
    if (rows.length) {
      await conn.query('UPDATE admin SET password = ? WHERE id = ?', [hash, rows[0].id]);
      console.log(`Password admin "${username}" berhasil diperbarui.`);
    } else {
      await conn.query('INSERT INTO admin (username, password) VALUES (?, ?)', [username, hash]);
      console.log(`Admin "${username}" berhasil dibuat.`);
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Gagal:', err.message);
  process.exit(1);
});
