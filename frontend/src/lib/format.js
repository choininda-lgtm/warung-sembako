const rupiah = new Intl.NumberFormat('id-ID')

export const formatRupiah = (n) => `Rp ${rupiah.format(Math.round(Number(n) || 0))}`

export const formatQty = (n) => String(Math.round((Number(n) || 0) * 100) / 100)
