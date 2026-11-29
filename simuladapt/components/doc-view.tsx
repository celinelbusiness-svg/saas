import { computeTotals, euros, formatQty, formatRate, lineTotal } from '@/lib/money'
import type { Doc } from '@/lib/types'

/** Affichage en lecture seule des lignes et des totaux d'un document. */
export function DocView({ doc, vatExempt }: { doc: Doc; vatExempt: boolean }) {
  const t = computeTotals(doc.lines, vatExempt)
  return (
    <>
      <div className="scroll-x">
        <table className="doc-table">
          <thead>
            <tr><th>Désignation</th><th className="num">Qté</th><th className="num">P.U. HT</th><th className="num">TVA</th><th className="num">Total HT</th></tr>
          </thead>
          <tbody>
            {doc.lines.map((l, i) => (
              <tr key={i}>
                <td>{l.label}</td>
                <td className="num">{formatQty(l.qty)} {l.unit}</td>
                <td className="num">{euros(l.unitPrice)}</td>
                <td className="num">{vatExempt ? '—' : formatRate(l.vatRate)}</td>
                <td className="num">{euros(lineTotal(l))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="totals" style={{ marginTop: 14 }}>
        <div><span>Total HT</span><span>{euros(t.ht)}</span></div>
        {vatExempt ? <div><span>TVA</span><span>non applicable</span></div> : t.byRate.map((r) => <div key={r.rate}><span>TVA {formatRate(r.rate)}</span><span>{euros(r.tva)}</span></div>)}
        <div className="ttc"><span>Total TTC</span><span>{euros(t.ttc)}</span></div>
      </div>
    </>
  )
}
