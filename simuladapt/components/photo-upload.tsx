'use client'

import { useRef, useState } from 'react'

/**
 * Retouche légère et honnête : on corrige l'exposition, le contraste et la dominante de couleur
 * d'une photo de téléphone. Rien n'est ajouté ni effacé dans l'image.
 */
function autoEnhance(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  const hist = new Uint32Array(256)
  const sum = [0, 0, 0]
  for (let i = 0; i < d.length; i += 16) {
    hist[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++
    sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]
  }
  const total = d.length / 16
  let lo = 0, hi = 255, acc = 0
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * 0.01) { lo = v; break } }
  acc = 0
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= total * 0.01) { hi = v; break } }
  lo = Math.min(lo, 45)
  hi = Math.max(hi, 205)
  const scale = 255 / Math.max(1, hi - lo)
  // Dominante de couleur : on rapproche doucement les trois canaux de leur moyenne (correction à 50 %).
  const mean = (sum[0] + sum[1] + sum[2]) / 3
  const gain = sum.map((s) => 1 + (mean / Math.max(1, s) - 1) * 0.5)
  const lut = [0, 1, 2].map((c) => {
    const t = new Uint8ClampedArray(256)
    for (let v = 0; v < 256; v++) {
      const x = Math.min(1, Math.max(0, ((v - lo) * scale * gain[c]) / 255))
      t[v] = Math.round(255 * Math.pow(x, 0.94)) // léger éclaircissement des tons moyens
    }
    return t
  })
  for (let i = 0; i < d.length; i += 4) {
    const r = lut[0][d[i]], g = lut[1][d[i + 1]], b = lut[2][d[i + 2]]
    const l = 0.299 * r + 0.587 * g + 0.114 * b
    d[i] = l + (r - l) * 1.08; d[i + 1] = l + (g - l) * 1.08; d[i + 2] = l + (b - l) * 1.08
  }
  ctx.putImageData(img, 0, 0)
}

/** Réduit la photo dans le navigateur (1600 px max, JPEG) avant l'envoi : rapide même en 4G. */
export function PhotoUpload({ action }: { action: (f: FormData) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const caption = useRef<HTMLInputElement>(null)
  const enhance = useRef<HTMLInputElement>(null)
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
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      if (enhance.current?.checked !== false) autoEnhance(ctx, canvas.width, canvas.height)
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
      <label className="check">
        <input type="checkbox" ref={enhance} defaultChecked />
        <span>Embellir automatiquement la photo (lumière, contraste, couleurs)</span>
      </label>
      <label className="btn secondary" style={{ cursor: busy ? 'wait' : 'pointer' }}>
        {busy ? 'Envoi en cours…' : '+ Ajouter une photo'}
        <input type="file" accept="image/*" onChange={onPick} disabled={busy} style={{ position: 'absolute', left: -9999 }} />
      </label>
      {error && <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>{error}</p>}
    </div>
  )
}
