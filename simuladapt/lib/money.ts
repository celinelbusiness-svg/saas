// Montants en centimes (entiers) pour éviter toute erreur d'arrondi.

export type Line = {
  label: string
  qty: number
  unit: string
  unitPrice: number // centimes HT
  vatRate: number // 0, 5.5, 10 ou 20
}

export type Totals = {
  ht: number
  tva: number
  ttc: number
  byRate: { rate: number; base: number; tva: number }[]
}

export const VAT_RATES = [0, 5.5, 10, 20]

export function lineTotal(l: Line): number {
  return Math.round(l.qty * l.unitPrice)
}

export function computeTotals(lines: Line[], vatExempt = false): Totals {
  const bases = new Map<number, number>()
  for (const l of lines) {
    const rate = vatExempt ? 0 : l.vatRate
    bases.set(rate, (bases.get(rate) ?? 0) + lineTotal(l))
  }
  const byRate = [...bases.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rate, base]) => ({ rate, base, tva: Math.round((base * rate) / 100) }))
  const ht = byRate.reduce((s, r) => s + r.base, 0)
  const tva = byRate.reduce((s, r) => s + r.tva, 0)
  return { ht, tva, ttc: ht + tva, byRate }
}

/** 123456 -> "1 234,56 €" (espaces simples, compatibles PDF). */
export function euros(cents: number): string {
  const neg = cents < 0
  const abs = Math.abs(Math.round(cents))
  const int = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const dec = (abs % 100).toString().padStart(2, '0')
  return `${neg ? '-' : ''}${int},${dec} €`
}

/** "1 234,50" ou "1234.5" -> 123450 centimes. Renvoie null si invalide. */
export function parseEuros(input: string): number | null {
  const s = input.replace(/[\s  €]/g, '').replace(',', '.')
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null
  return Math.round(parseFloat(s) * 100)
}

export function formatRate(rate: number): string {
  return `${rate.toString().replace('.', ',')} %`
}

export function formatQty(q: number): string {
  return (Math.round(q * 100) / 100).toString().replace('.', ',')
}

/** Facture d'acompte : une ligne par taux de TVA du devis. */
export function depositLines(quoteLines: Line[], percent: number, quoteNumber: string): Line[] {
  const t = computeTotals(quoteLines)
  return t.byRate
    .filter((r) => r.base !== 0)
    .map((r) => ({
      label: `Acompte de ${percent} % sur devis ${quoteNumber}` + (t.byRate.length > 1 ? ` (part à TVA ${formatRate(r.rate)})` : ''),
      qty: 1,
      unit: 'forfait',
      unitPrice: Math.round((r.base * percent) / 100),
      vatRate: r.rate,
    }))
}

/** Facture de solde : lignes du devis, moins les acomptes déjà facturés. */
export function balanceLines(quoteLines: Line[], deposits: { number: string; lines: Line[] }[]): Line[] {
  const out = [...quoteLines]
  for (const d of deposits) {
    for (const l of d.lines) {
      out.push({ label: `Déduction de l'acompte facturé (facture ${d.number})`, qty: -1, unit: 'forfait', unitPrice: lineTotal(l), vatRate: l.vatRate })
    }
  }
  return out
}
