'use client'

import { useMemo, useRef, useState } from 'react'
import { computeTotals, euros, formatRate, parseEuros, VAT_RATES, type Line } from '@/lib/money'

type Row = { key: number; label: string; qty: string; unit: string; price: string; vatRate: number }
export type CatalogItem = { id: string; label: string; unit: string; unit_price: number; vat_rate: number }

const toPrice = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')

export function DocEditor({ initial, catalog, vatExempt }: { initial: Line[]; catalog: CatalogItem[]; vatExempt: boolean }) {
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((l, i) => ({ key: i + 1, label: l.label, qty: String(l.qty).replace('.', ','), unit: l.unit, price: toPrice(l.unitPrice), vatRate: l.vatRate })),
  )
  const set = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const seq = useRef(initial.length + 1)
  const add = (r: Omit<Row, 'key'>) => {
    const key = seq.current++
    setRows((rs) => [...rs, { ...r, key }])
  }

  const { lines, invalid } = useMemo(() => {
    const lines: Line[] = []
    const invalid = new Set<number>()
    for (const r of rows) {
      const qty = parseFloat(r.qty.replace(',', '.'))
      const price = parseEuros(r.price)
      if (!r.label.trim() || !Number.isFinite(qty) || price === null) invalid.add(r.key)
      else lines.push({ label: r.label.trim(), qty, unit: r.unit.trim() || 'u', unitPrice: price, vatRate: r.vatRate })
    }
    return { lines, invalid }
  }, [rows])
  const t = computeTotals(lines, vatExempt)

  return (
    <>
      <input type="hidden" name="lines" value={invalid.size ? 'invalide' : JSON.stringify(lines)} />
      {catalog.length > 0 && (
        <div className="card">
          <h2>Ajouter une prestation</h2>
          <p className="muted small">Touchez une prestation pour l’ajouter. Vous pouvez ensuite changer la quantité et le prix.</p>
          <div className="chips">
            {catalog.map((c) => (
              <button type="button" key={c.id} className="chip" onClick={() => add({ label: c.label, qty: '1', unit: c.unit, price: toPrice(c.unit_price), vatRate: c.vat_rate })}>
                + {c.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h2>Lignes du document</h2>
        {rows.length === 0 && <p className="muted">Aucune ligne. Ajoutez une prestation ci-dessus ou une ligne libre.</p>}
        {rows.map((r, i) => (
          <div key={r.key} className="line" style={invalid.has(r.key) ? { borderColor: 'var(--danger)' } : undefined}>
            <label htmlFor={`l${r.key}`}>Désignation (ligne {i + 1})</label>
            <textarea id={`l${r.key}`} value={r.label} maxLength={500} rows={2} style={{ minHeight: 56 }} onChange={(e) => set(r.key, { label: e.target.value })} />
            <div className="cols">
              <div>
                <label htmlFor={`q${r.key}`}>Quantité</label>
                <input id={`q${r.key}`} type="text" inputMode="decimal" value={r.qty} onChange={(e) => set(r.key, { qty: e.target.value })} />
              </div>
              <div>
                <label htmlFor={`u${r.key}`}>Unité</label>
                <input id={`u${r.key}`} type="text" value={r.unit} maxLength={12} onChange={(e) => set(r.key, { unit: e.target.value })} />
              </div>
              <div>
                <label htmlFor={`p${r.key}`}>Prix unitaire HT (€)</label>
                <input id={`p${r.key}`} type="text" inputMode="decimal" value={r.price} onChange={(e) => set(r.key, { price: e.target.value })} />
              </div>
              <div>
                <label htmlFor={`v${r.key}`}>TVA</label>
                <select id={`v${r.key}`} value={r.vatRate} disabled={vatExempt} onChange={(e) => set(r.key, { vatRate: parseFloat(e.target.value) })}>
                  {VAT_RATES.map((v) => <option key={v} value={v}>{formatRate(v)}</option>)}
                </select>
              </div>
              <button type="button" className="btn quiet sm" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label={`Supprimer la ligne ${i + 1}`}>
                Supprimer
              </button>
            </div>
            {invalid.has(r.key) && <p className="small" style={{ color: 'var(--danger)', margin: '8px 0 0' }}>Ligne incomplète : vérifiez la désignation, la quantité et le prix.</p>}
          </div>
        ))}
        <button type="button" className="btn secondary" onClick={() => add({ label: '', qty: '1', unit: 'u', price: '0,00', vatRate: 10 })}>
          + Ligne libre
        </button>

        <div className="totals" style={{ marginTop: 16 }} aria-live="polite">
          <div><span>Total HT</span><span>{euros(t.ht)}</span></div>
          {vatExempt ? (
            <div><span>TVA</span><span>non applicable</span></div>
          ) : (
            t.byRate.map((r) => <div key={r.rate}><span>TVA {formatRate(r.rate)}</span><span>{euros(r.tva)}</span></div>)
          )}
          <div className="ttc"><span>Total TTC</span><span>{euros(t.ttc)}</span></div>
        </div>
      </div>
    </>
  )
}
