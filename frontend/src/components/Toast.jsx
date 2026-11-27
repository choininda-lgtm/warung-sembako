export default function Toast({ toast, onClose }) {
  if (!toast) return null
  return (
    <div className={`toast toast--${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
      <span>{toast.message}</span>
      <button type="button" aria-label="Tutup pesan" onClick={onClose}>✕</button>
    </div>
  )
}
