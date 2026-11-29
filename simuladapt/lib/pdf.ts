import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { computeTotals, euros, formatQty, formatRate, lineTotal } from './money'
import { estimateAid, PLAFOND_TRAVAUX_HT } from './baremes'
import type { Doc, Snapshot } from './types'

const W = 595.28
const H = 841.89
const M = 42
const TEAL = rgb(0.06, 0.46, 0.43)
const GREY = rgb(0.42, 0.45, 0.5)
const DARK = rgb(0.12, 0.16, 0.22)
const LIGHT = rgb(0.95, 0.96, 0.97)

/** Les polices standard PDF n'acceptent que le jeu WinAnsi : on remplace le reste. */
function clean(s: string): string {
  return s
    .replace(/[   ]/g, ' ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7e¡-ÿ€œŒ]/g, ' ')
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const out: string[] = []
  for (const para of clean(text.replace(/\r/g, '')).split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      let w = word
      // Mot plus long que la colonne : on le coupe.
      while (font.widthOfTextAtSize(w, size) > maxWidth && w.length > 1) {
        let n = w.length
        while (n > 1 && font.widthOfTextAtSize(w.slice(0, n), size) > maxWidth) n--
        if (line) out.push(line), (line = '')
        out.push(w.slice(0, n))
        w = w.slice(n)
      }
      const test = line ? `${line} ${w}` : w
      if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
        out.push(line)
        line = w
      } else line = test
    }
    out.push(line)
  }
  return out
}

const dateFr = (d: Date | string | null) => (d ? new Date(d).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' }) : '')

const TITLES = { devis: 'DEVIS', facture: 'FACTURE', avoir: 'AVOIR' } as const

export async function renderPdf(doc: Doc, snap: Snapshot): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const a = snap.artisan
  const c = snap.client
  const number = doc.number ?? 'BROUILLON'
  pdf.setTitle(clean(`${TITLES[doc.type]} ${number}`))
  pdf.setAuthor(clean(a.company_name))

  let page: PDFPage = pdf.addPage([W, H])
  let y = H - M

  const text = (s: string, x: number, yy: number, size = 9.5, f = font, color = DARK) =>
    page.drawText(clean(s), { x, y: yy, size, font: f, color })
  const right = (s: string, xRight: number, yy: number, size = 9.5, f = font, color = DARK) =>
    text(s, xRight - f.widthOfTextAtSize(clean(s), size), yy, size, f, color)
  const newPage = () => {
    page = pdf.addPage([W, H])
    y = H - M
  }
  const need = (h: number) => {
    if (y - h < M + 40) newPage()
  }

  // En-tête : entreprise à gauche, type de document à droite
  text(a.company_name, M, y - 6, 16, bold, TEAL)
  right(TITLES[doc.type], W - M, y - 6, 20, bold)
  y -= 26
  const left = [a.address, `${a.postal_code} ${a.city}`.trim(), a.phone && `Tél. ${a.phone}`, a.email, a.siret && `SIRET ${a.siret}`, a.legal_form, !a.vat_exempt && a.vat_number && `TVA ${a.vat_number}`].filter(Boolean) as string[]
  const rightCol = [
    `N° ${number}`,
    `Date : ${dateFr(doc.sent_at ?? doc.issue_date)}`,
    doc.type === 'devis' && doc.valid_until ? `Valable jusqu'au ${dateFr(doc.valid_until)}` : '',
    doc.type === 'facture' && doc.due_date ? `Échéance : ${dateFr(doc.due_date)}` : '',
    snap.parentNumber ? `${doc.type === 'avoir' ? 'Annule la facture' : 'Réf. devis'} ${snap.parentNumber}` : '',
  ].filter(Boolean)
  let ly = y
  for (const l of left) text(l, M, ly, 9, font, GREY), (ly -= 12)
  let ry = y
  for (const l of rightCol) right(l, W - M, ry, 10, ry === y ? bold : font), (ry -= 13)
  y = Math.min(ly, ry) - 14

  // Client
  const clientLines = [`${c.first_name} ${c.last_name}`.trim(), c.address, `${c.postal_code} ${c.city}`.trim()].filter(Boolean)
  const boxH = 22 + clientLines.length * 13
  page.drawRectangle({ x: W / 2, y: y - boxH, width: W / 2 - M, height: boxH, color: LIGHT })
  text('CLIENT', W / 2 + 10, y - 14, 8, bold, GREY)
  let cy = y - 28
  clientLines.forEach((l, i) => (text(l, W / 2 + 10, cy, 10.5, i === 0 ? bold : font), (cy -= 13)))
  y -= boxH + 16

  if (doc.title) {
    for (const l of wrap(`Objet : ${doc.title}`, bold, 10.5, W - 2 * M)) text(l, M, y, 10.5, bold), (y -= 14)
    y -= 6
  }

  // Tableau des lignes
  const cols = { label: M + 6, qty: 340, unit: 378, pu: 455, tva: 495, total: W - M - 6 }
  const header = () => {
    page.drawRectangle({ x: M, y: y - 18, width: W - 2 * M, height: 20, color: TEAL })
    const hy = y - 12
    const white = rgb(1, 1, 1)
    text('Désignation', cols.label, hy, 8.5, bold, white)
    right('Qté', cols.qty, hy, 8.5, bold, white)
    text('Unité', cols.qty + 6, hy, 8.5, bold, white)
    right('P.U. HT', cols.pu, hy, 8.5, bold, white)
    right('TVA', cols.tva, hy, 8.5, bold, white)
    right('Total HT', cols.total, hy, 8.5, bold, white)
    y -= 30
  }
  header()
  for (const l of doc.lines) {
    const labelLines = wrap(l.label, font, 9.5, cols.qty - 40 - cols.label)
    const h = labelLines.length * 12 + 8
    if (y - h < M + 40) newPage(), header()
    labelLines.forEach((s, i) => text(s, cols.label, y - i * 12))
    right(formatQty(l.qty), cols.qty, y)
    text(l.unit.slice(0, 9), cols.qty + 6, y)
    right(euros(l.unitPrice), cols.pu, y)
    right(a.vat_exempt ? '-' : formatRate(l.vatRate), cols.tva, y)
    right(euros(lineTotal(l)), cols.total, y)
    y -= h
    page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.5, color: LIGHT })
  }

  // Totaux
  const t = computeTotals(doc.lines, a.vat_exempt)
  need(40 + t.byRate.length * 14 + 30)
  y -= 6
  const tx = 360
  const row = (label: string, value: string, strong = false) => {
    text(label, tx, y, strong ? 11.5 : 9.5, strong ? bold : font)
    right(value, W - M - 6, y, strong ? 11.5 : 9.5, strong ? bold : font)
    y -= strong ? 18 : 14
  }
  row('Total HT', euros(t.ht))
  if (a.vat_exempt) row('TVA', 'non applicable')
  else for (const r of t.byRate) row(`TVA ${formatRate(r.rate)} sur ${euros(r.base)}`, euros(r.tva))
  y -= 2
  page.drawRectangle({ x: tx - 8, y: y - 6, width: W - M - tx + 8, height: 22, color: LIGHT })
  row(doc.type === 'avoir' ? 'Total TTC' : 'Total TTC à payer', euros(t.ttc), true)
  y -= 8

  const block = (title: string, body: string, color = DARK) => {
    const lines = wrap(body, font, 9, W - 2 * M)
    need(18 + lines.length * 11.5)
    if (title) text(title, M, y, 9.5, bold, color), (y -= 13)
    for (const l of lines) text(l, M, y, 9, font, GREY), (y -= 11.5)
    y -= 8
  }

  // Estimation de l'aide (information non contractuelle)
  if (doc.type === 'devis' && doc.show_aid && snap.aidRate > 0) {
    const aid = estimateAid(t.ht, snap.aidRate)
    block(
      "Estimation MaPrimeAdapt' (à titre indicatif)",
      `Aide estimée : ${euros(aid)} (${snap.aidRate} % du montant HT des travaux, plafonné à ${PLAFOND_TRAVAUX_HT.toLocaleString('fr-FR')} € HT). ` +
        `Reste à votre charge estimé : ${euros(Math.max(t.ttc - aid, 0))}. ` +
        "Cette estimation ne constitue pas un engagement : seule l'Anah décide de l'attribution et du montant de l'aide, après dépôt du dossier par votre assistant à maîtrise d'ouvrage (AMO). Ne commencez pas les travaux avant le dépôt du dossier.",
      TEAL,
    )
  }

  if (a.vat_exempt) block('', 'TVA non applicable, art. 293 B du CGI.')
  if (doc.type === 'devis') {
    block('Conditions', `Devis gratuit${doc.valid_until ? `, valable jusqu'au ${dateFr(doc.valid_until)}` : ''}. Paiement à ${a.payment_terms_days} jours à réception de la facture.`)
  }
  if (doc.type === 'facture') {
    block(
      'Règlement',
      `À régler avant le ${dateFr(doc.due_date)}.` +
        (a.iban ? ` Par virement — IBAN : ${a.iban}.` : '') +
        ' En cas de retard de paiement, des pénalités peuvent être appliquées conformément à la réglementation. Pas d\'escompte pour paiement anticipé.',
    )
  }
  if (a.insurance) block('Assurance professionnelle', a.insurance)
  if (a.legal_mentions) block('Mentions', a.legal_mentions)

  if (doc.type === 'devis') {
    need(80)
    if (doc.accepted_at) {
      page.drawRectangle({ x: M, y: y - 44, width: W - 2 * M, height: 48, borderColor: TEAL, borderWidth: 1 })
      text('Devis accepté en ligne', M + 10, y - 12, 10.5, bold, TEAL)
      text(
        `Bon pour accord — ${doc.accepted_name ?? ''}, le ${new Date(doc.accepted_at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })} (adresse IP ${doc.accepted_ip ?? 'inconnue'})`,
        M + 10,
        y - 28,
        9,
      )
    } else {
      page.drawRectangle({ x: W / 2, y: y - 66, width: W / 2 - M, height: 70, borderColor: GREY, borderWidth: 0.7 })
      text('Date, signature du client et mention', W / 2 + 8, y - 10, 8.5, font, GREY)
      text('« Bon pour accord »', W / 2 + 8, y - 22, 8.5, font, GREY)
    }
  }

  // Pied de page
  const pages = pdf.getPages()
  const foot = clean([a.company_name, a.legal_form, a.siret && `SIRET ${a.siret}`, `${a.postal_code} ${a.city}`.trim()].filter(Boolean).join(' - '))
  pages.forEach((pg, i) => {
    pg.drawText(foot.slice(0, 120), { x: M, y: 24, size: 7.5, font, color: GREY })
    const pn = `${number} - page ${i + 1}/${pages.length}`
    pg.drawText(clean(pn), { x: W - M - font.widthOfTextAtSize(clean(pn), 7.5), y: 24, size: 7.5, font, color: GREY })
  })

  return pdf.save()
}
