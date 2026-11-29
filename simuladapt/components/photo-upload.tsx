'use client'

import { useRef, useState } from 'react'

/** Réduit la photo dans le navigateur (1600 px max, JPEG) avant l'envoi : rapide même en 4G. */
export function PhotoUpload({ action }: { action: (f: FormData) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const caption = useRef<HTMLInputElement>(null)
  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.8))
      if (!blob) throw new Error('conversion')
      const data = new FormData()
      data.set('photo', new File([blob], 'photo.jpg', { type: 'image/jpeg' }))
      data.set('caption', caption.current?.value ?? '')
      action(data)
    } catch {
      setError('Cette image ne peut pas être lue. Essayez avec une autre photo.')
      setBusy(false)
    }
  }
  return (
    <div>
      <div className="field">
        <label htmlFor="caption">Légende (facultatif)<span className="hint">Ex. : Douche de plain-pied avec siège, Paris 17e</span></label>
        <input id="caption" ref={caption} type="text" maxLength={120} />
      </div>
      <label className="btn secondary" style={{ cursor: busy ? 'wait' : 'pointer' }}>
        {busy ? 'Envoi en cours…' : '+ Ajouter une photo'}
        <input type="file" accept="image/*" onChange={onPick} disabled={busy} style={{ position: 'absolute', left: -9999 }} />
      </label>
      {error && <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>{error}</p>}
    </div>
  )
}
