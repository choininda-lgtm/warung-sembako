import heroImage from '../assets/warung.jpg'

export default function Hero() {
  return (
    <section className="hero" style={{ '--hero-image': `url(${heroImage})` }} aria-labelledby="hero-title">
      <div className="hero__content">
        <span className="hero__badge">Pesan mudah via WhatsApp</span>
        <h2 id="hero-title">Lengkap untuk Kebutuhan Setiap Hari</h2>
        <p>Temukan kebutuhan pokok dan perlengkapan rumah tangga. Pilih barang, kirim pesanan, kami siapkan.</p>
        <a className="btn btn--primary hero__cta" href="#katalog">Belanja sekarang</a>
      </div>
    </section>
  )
}
