import { sql } from './db'
import { appUrl, button, esc, layout, p, sendEmail } from './mail'
import { computeTotals, euros, type Line } from './money'
import { estimateAid } from './baremes'
import { buildSnapshot, logEvent, nextNumber, normalize } from './documents'
import { purgeRateLimits } from './rate-limit'
import { newToken } from './auth'
import { classifyAmoReply, stripQuoted } from './amo-reply'
import { ARTISAN_COLS, type Artisan, type Doc, type Dossier } from './types'

const who = (d: Pick<Dossier, 'first_name' | 'last_name'>) => `${d.first_name} ${d.last_name}`.trim()
const viaFooter = (a: Artisan) =>
  `Message envoyé par ${a.company_name} avec SimulAdapt. Pour répondre à ${a.company_name}, répondez simplement à cet e-mail.`

async function artisanById(id: string): Promise<Artisan | null> {
  const rows = await sql<Artisan[]>`select ${sql(ARTISAN_COLS as unknown as string[])} from artisans where id = ${id}`
  return rows[0] ?? null
}

// ───────────────────────── E-mails au client ─────────────────────────

async function mailClient(a: Artisan, d: Dossier, kind: string, subject: string, body: string) {
  if (!d.email) return false
  return sendEmail({
    artisanId: a.id, dossierId: d.id, kind, to: d.email, subject,
    html: layout(body, viaFooter(a)), fromName: a.company_name, replyTo: a.email,
  })
}

async function mailArtisan(a: Artisan, dossierId: string | null, kind: string, subject: string, body: string) {
  return sendEmail({
    artisanId: a.id, dossierId, kind, to: a.email, subject,
    html: layout(body, 'SimulAdapt — vos devis, factures et relances en pilote automatique.'),
  })
}

function quoteBody(a: Artisan, d: Dossier, doc: Doc, intro: string): string {
  const url = appUrl(`/d/${doc.public_token}`)
  let aid = ''
  if (doc.show_aid && d.sim_eligible && d.sim_rate) {
    const est = estimateAid(doc.total_ht, d.sim_rate)
    aid = p(`D'après votre simulation, MaPrimeAdapt' pourrait prendre en charge environ ${euros(est)} (estimation indicative, sous réserve de l'accord de l'Anah).`)
  }
  return (
    p(`Bonjour ${who(d)},`) + p(intro) +
    p(`Devis n° ${doc.number} — ${euros(doc.total_ttc)} TTC`) + aid +
    button(url, 'Voir et accepter mon devis') +
    p("Un clic suffit pour l'accepter en ligne, sans rien imprimer. Une question ? Répondez à cet e-mail ou appelez-nous" + (a.phone ? ` au ${a.phone}.` : '.')) +
    p(`Cordialement,\n${a.contact_name || a.company_name}\n${a.company_name}`)
  )
}

function invoiceBody(a: Artisan, d: Dossier, doc: Doc, intro: string): string {
  const due = doc.due_date ? new Date(doc.due_date).toLocaleDateString('fr-FR') : ''
  return (
    p(`Bonjour ${who(d)},`) + p(intro) +
    p(`Facture n° ${doc.number} — ${euros(doc.total_ttc)} TTC${due ? ` — à régler avant le ${due}` : ''}`) +
    button(appUrl(`/d/${doc.public_token}`), 'Voir ma facture') +
    (a.iban ? p(`Règlement par virement : IBAN ${a.iban}`) : '') +
    p(`Cordialement,\n${a.contact_name || a.company_name}\n${a.company_name}`)
  )
}

// ───────────────────────── E-mails à l'AMO ─────────────────────────
// L'AMO ne crée pas de compte et ne saisit rien : il clique sur un bouton dans l'e-mail.

function amoBody(a: Artisan, d: Dossier, intro: string, docs: Doc[]): string {
  const url = appUrl(`/amo/${d.amo_token}`)
  const list = docs
    .map((doc) => `<li style="margin-bottom:6px"><a href="${esc(appUrl(`/d/${doc.public_token}/pdf`))}">${esc(doc.type === 'devis' ? 'Devis' : 'Facture')} n° ${esc(doc.number)} — ${esc(euros(doc.total_ttc))} TTC (PDF)</a></li>`)
    .join('')
  return (
    p(`Bonjour${d.amo_name ? ` ${d.amo_name}` : ''},`) + p(intro) +
    p(`Bénéficiaire : ${who(d)}${d.city ? ` — ${d.postal_code} ${d.city}` : ''}`) +
    (list ? `<ul style="padding-left:20px;margin:0 0 14px">${list}</ul>` : '') +
    p('Pour nous tenir au courant, un seul clic suffit (aucun compte, rien à saisir) :') +
    button(url, "Indiquer où en est le dossier") +
    p(`Merci beaucoup pour votre accompagnement.\n${a.contact_name || a.company_name} — ${a.company_name}${a.phone ? ` — ${a.phone}` : ''}`)
  )
}

async function amoDocs(dossierId: string): Promise<Doc[]> {
  const rows = await sql<Doc[]>`
    select * from documents where dossier_id = ${dossierId} and number is not null
      and ((type = 'devis' and status in ('envoye','accepte')) or (type = 'facture' and status in ('envoye','paye')))
    order by created_at`
  return rows.map(normalize)
}

/** Transmet (ou retransmet) les pièces du dossier à l'AMO. */
export async function notifyAmo(a: Artisan, d: Dossier, reason: 'devis' | 'facture' | 'relance'): Promise<boolean> {
  if (!d.amo_email || d.no_aid) return false
  const docs = await amoDocs(d.id)
  if (docs.length === 0) return false
  const subject =
    reason === 'facture' ? `Facture — dossier MaPrimeAdapt' de ${who(d)}`
    : reason === 'relance' ? `Où en est le dossier MaPrimeAdapt' de ${who(d)} ?`
    : `Devis — dossier MaPrimeAdapt' de ${who(d)}`
  const intro =
    reason === 'facture' ? "Les travaux sont facturés. Vous trouverez ci-dessous la facture, utile pour la demande de paiement de l'aide."
    : reason === 'relance'
      ? d.amo_status === 'depose'
        ? "Avez-vous des nouvelles de l'Anah pour ce dossier ? Dès que l'accord est reçu, nous planifions les travaux."
        : "Nous revenons vers vous au sujet de ce dossier : a-t-il pu être déposé auprès de l'Anah ? Les pièces sont rappelées ci-dessous."
      : "Vous accompagnez ce bénéficiaire pour son dossier MaPrimeAdapt'. Voici notre devis pour l'adaptation de son logement, à joindre au dossier."
  const ok = await sendEmail({
    artisanId: a.id, dossierId: d.id, kind: `amo_${reason}`, to: d.amo_email, subject,
    html: layout(amoBody(a, d, intro, docs), viaFooter(a) + ' Vous pouvez arrêter ces messages depuis le lien ci-dessus.'),
    fromName: a.company_name,
    // Si la réception des réponses est branchée, la réponse de l'AMO revient dans le dossier ; sinon elle va à l'artisan.
    replyTo: process.env.INBOUND_DOMAIN ? `amo+${d.amo_token.toLowerCase()}@${process.env.INBOUND_DOMAIN}` : a.email,
  })
  await sql`
    update dossiers set amo_last_email_at = now(),
      amo_status = case when amo_status = 'aucun' then 'devis_transmis' else amo_status end,
      amo_reminder_count = ${reason === 'relance' ? sql`amo_reminder_count + 1` : sql`0`}
    where id = ${d.id}`
  await logEvent(a.id, d.id, 'amo', reason === 'relance' ? `Relance automatique envoyée à l'AMO (${d.amo_email})` : `Pièces transmises à l'AMO (${d.amo_email})`)
  return ok
}

// ───────────────────────── Devis ─────────────────────────

export async function sendQuote(a: Artisan, docId: string): Promise<'ok' | 'vide' | 'introuvable'> {
  const result = await sql.begin(async (tx: any) => {
    const [doc] = await tx`select * from documents where id = ${docId} and artisan_id = ${a.id} and type = 'devis' and status in ('brouillon','envoye') for update`
    if (!doc) return 'introuvable' as const
    if (!Array.isArray(doc.lines) || doc.lines.length === 0) return 'vide' as const
    const [d] = await tx`select * from dossiers where id = ${doc.dossier_id}`
    await tx`
      update documents set status = 'envoye', sent_at = now(), issue_date = current_date,
        valid_until = current_date + ${a.quote_validity_days}::int, snapshot = ${tx.json(buildSnapshot(a, d) as any)},
        reminder_count = 0, last_reminder_at = null
      where id = ${docId}`
    await tx`update dossiers set status = 'devis_envoye' where id = ${d.id} and status in ('nouveau','perdu')`
    return 'ok' as const
  })
  if (result !== 'ok') return result
  const [doc] = (await sql<Doc[]>`select * from documents where id = ${docId}`).map(normalize)
  const [d] = await sql<Dossier[]>`select * from dossiers where id = ${doc.dossier_id}`
  const sent = await mailClient(a, d, 'devis', `Votre devis ${a.company_name}`, quoteBody(a, d, doc, `Suite à notre échange, voici votre devis${doc.title ? ` pour : ${doc.title}` : ''}.`))
  await logEvent(a.id, d.id, 'devis', sent ? `Devis ${doc.number} envoyé à ${d.email}` : `Devis ${doc.number} validé (pas d'e-mail client : à remettre en main propre)`)
  await notifyAmo(a, d, 'devis')
  return 'ok'
}

export async function acceptQuote(token: string, name: string, ip: string): Promise<boolean> {
  const rows = await sql<Doc[]>`
    update documents set status = 'accepte', accepted_at = now(), accepted_name = ${name}, accepted_ip = ${ip}
    where public_token = ${token} and type = 'devis' and status = 'envoye' and (valid_until is null or valid_until >= current_date)
    returning *`
  if (!rows[0]) return false
  const doc = normalize(rows[0])
  const a = await artisanById(doc.artisan_id)
  const [d] = await sql<Dossier[]>`update dossiers set status = 'devis_accepte' where id = ${doc.dossier_id} returning *`
  if (!a) return true
  await logEvent(a.id, d.id, 'devis', `Devis ${doc.number} accepté en ligne par ${name}`)
  await mailArtisan(a, d.id, 'devis_accepte', `Devis accepté : ${who(d)} (${euros(doc.total_ttc)})`,
    p(`Bonne nouvelle ! ${who(d)} vient d'accepter le devis ${doc.number} (${euros(doc.total_ttc)} TTC).`) +
    (d.amo_email ? p("L'AMO du dossier est relancé automatiquement jusqu'à l'accord de l'Anah. Attendez le dépôt du dossier avant de commencer les travaux.") : p("Pensez à indiquer l'e-mail de l'AMO dans le dossier : il recevra les pièces et sera relancé automatiquement.")) +
    button(appUrl(`/app/dossiers/${d.id}`), 'Ouvrir le dossier'))
  await mailClient(a, d, 'devis_accepte_client', `Votre accord est bien enregistré — ${a.company_name}`,
    p(`Bonjour ${who(d)},`) + p(`Merci ! Votre accord sur le devis n° ${doc.number} est bien enregistré. Nous revenons vers vous très vite pour la suite.`) +
    button(appUrl(`/d/${doc.public_token}`), 'Revoir mon devis') + p(`Cordialement,\n${a.company_name}`))
  return true
}

export async function refuseQuote(token: string): Promise<boolean> {
  const rows = await sql<Doc[]>`
    update documents set status = 'refuse', refused_at = now()
    where public_token = ${token} and type = 'devis' and status = 'envoye' returning *`
  if (!rows[0]) return false
  const doc = rows[0]
  const a = await artisanById(doc.artisan_id)
  const [d] = await sql<Dossier[]>`select * from dossiers where id = ${doc.dossier_id}`
  if (a) {
    await logEvent(a.id, d.id, 'devis', `Devis ${doc.number} décliné par le client`)
    await mailArtisan(a, d.id, 'devis_refuse', `Devis décliné : ${who(d)}`,
      p(`${who(d)} a indiqué ne pas donner suite au devis ${doc.number}. Un appel peut parfois débloquer la situation.`) +
      button(appUrl(`/app/dossiers/${d.id}`), 'Ouvrir le dossier'))
  }
  return true
}

// ───────────────────────── Factures ─────────────────────────

export async function sendInvoice(a: Artisan, docId: string): Promise<'ok' | 'vide' | 'introuvable'> {
  const result = await sql.begin(async (tx: any) => {
    const [doc] = await tx`select * from documents where id = ${docId} and artisan_id = ${a.id} and type = 'facture' and status = 'brouillon' for update`
    if (!doc) return 'introuvable' as const
    if (!Array.isArray(doc.lines) || doc.lines.length === 0) return 'vide' as const
    const [d] = await tx`select * from dossiers where id = ${doc.dossier_id}`
    const [parent] = doc.parent_id ? await tx`select number from documents where id = ${doc.parent_id}` : [null]
    const number = await nextNumber(tx, a.id, 'facture')
    await tx`
      update documents set status = 'envoye', number = ${number}, sent_at = now(), issue_date = current_date,
        due_date = current_date + ${a.payment_terms_days}::int, snapshot = ${tx.json(buildSnapshot(a, d, parent?.number) as any)}
      where id = ${docId}`
    await tx`update dossiers set status = 'facture' where id = ${d.id} and status <> 'paye'`
    return 'ok' as const
  })
  if (result !== 'ok') return result
  const [doc] = (await sql<Doc[]>`select * from documents where id = ${docId}`).map(normalize)
  const [d] = await sql<Dossier[]>`select * from dossiers where id = ${doc.dossier_id}`
  const sent = await mailClient(a, d, 'facture', `Votre facture ${a.company_name}`, invoiceBody(a, d, doc, 'Veuillez trouver votre facture ci-dessous. Merci pour votre confiance.'))
  await logEvent(a.id, d.id, 'facture', sent ? `Facture ${doc.number} envoyée à ${d.email}` : `Facture ${doc.number} émise (pas d'e-mail client)`)
  if (doc.invoice_kind !== 'acompte') await notifyAmo(a, d, 'facture')
  return 'ok'
}

export async function markPaid(a: Artisan, docId: string): Promise<boolean> {
  const rows = await sql<Doc[]>`
    update documents set status = 'paye', paid_at = now()
    where id = ${docId} and artisan_id = ${a.id} and type = 'facture' and status = 'envoye' returning *`
  if (!rows[0]) return false
  const doc = rows[0]
  await logEvent(a.id, doc.dossier_id, 'facture', `Facture ${doc.number} marquée payée`)
  const [{ open }] = await sql<{ open: number }[]>`
    select count(*)::int as open from documents where dossier_id = ${doc.dossier_id} and type = 'facture' and status in ('brouillon','envoye')`
  if (open === 0 && doc.invoice_kind !== 'acompte') await sql`update dossiers set status = 'paye' where id = ${doc.dossier_id}`
  return true
}

/** Une facture émise ne se modifie pas et ne se supprime pas : on l'annule par un avoir. */
export async function cancelInvoice(a: Artisan, docId: string): Promise<boolean> {
  const avoirId = await sql.begin(async (tx: any) => {
    const [inv] = await tx`select * from documents where id = ${docId} and artisan_id = ${a.id} and type = 'facture' and status = 'envoye' for update`
    if (!inv) return null
    const [d] = await tx`select * from dossiers where id = ${inv.dossier_id}`
    const lines = (inv.lines as Line[]).map((l) => ({ ...l, qty: -l.qty }))
    const t = computeTotals(lines, a.vat_exempt)
    const number = await nextNumber(tx, a.id, 'avoir')
    const token = newToken()
    const [av] = await tx`
      insert into documents (artisan_id, dossier_id, type, number, status, title, lines, total_ht, total_tva, total_ttc, parent_id, public_token, snapshot, sent_at)
      values (${a.id}, ${inv.dossier_id}, 'avoir', ${number}, 'envoye', ${`Annulation de la facture ${inv.number}`}, ${tx.json(lines as any)},
        ${t.ht}, ${t.tva}, ${t.ttc}, ${inv.id}, ${token}, ${tx.json(buildSnapshot(a, d, inv.number) as any)}, now())
      returning id`
    await tx`update documents set status = 'annule' where id = ${inv.id}`
    await tx`update dossiers set status = 'devis_accepte' where id = ${inv.dossier_id} and status = 'facture'`
    return av.id as string
  })
  if (!avoirId) return false
  const [av] = (await sql<Doc[]>`select * from documents where id = ${avoirId}`).map(normalize)
  const [d] = await sql<Dossier[]>`select * from dossiers where id = ${av.dossier_id}`
  await logEvent(a.id, d.id, 'facture', `${av.title} par l'avoir ${av.number}`)
  await mailClient(a, d, 'avoir', `Annulation de facture — ${a.company_name}`,
    p(`Bonjour ${who(d)},`) + p(`${av.title} : vous trouverez ci-dessous l'avoir n° ${av.number} correspondant. Vous n'avez rien à régler pour cette facture.`) +
    button(appUrl(`/d/${av.public_token}`), "Voir l'avoir") + p(`Cordialement,\n${a.company_name}`))
  return true
}

// ───────────────────────── Retour de l'AMO (clic dans l'e-mail) ─────────────────────────

export type AmoAction = 'depose' | 'accord' | 'refus' | 'message' | 'stop'

export async function amoUpdate(token: string, action: AmoAction, message: string): Promise<boolean> {
  const [d] = await sql<Dossier[]>`select * from dossiers where amo_token = ${token}`
  if (!d) return false
  const a = await artisanById(d.artisan_id)
  if (!a) return false
  const msg = message.trim().slice(0, 1000)
  const note = msg ? p(`Message de l'AMO : « ${msg} »`) : ''
  const open = button(appUrl(`/app/dossiers/${d.id}`), 'Ouvrir le dossier')
  if (action === 'stop') {
    await sql`update dossiers set amo_paused = true where id = ${d.id}`
    await logEvent(a.id, d.id, 'amo', "L'AMO a demandé à ne plus recevoir de relances")
    await mailArtisan(a, d.id, 'amo_stop', `AMO : relances arrêtées (${who(d)})`, p(`L'AMO du dossier de ${who(d)} a demandé à ne plus recevoir de relances automatiques. Elles sont suspendues pour ce dossier.`) + note + open)
    return true
  }
  if (action === 'message') {
    if (!msg) return false
    await logEvent(a.id, d.id, 'amo', `Message de l'AMO : ${msg}`)
    await mailArtisan(a, d.id, 'amo_message', `Message de l'AMO — dossier ${who(d)}`, p(`L'AMO du dossier de ${who(d)} vous a laissé un message :`) + p(`« ${msg} »`) + open)
    return true
  }
  await sql`update dossiers set amo_status = ${action}, amo_status_at = now(), amo_reminder_count = 0, amo_last_email_at = now() where id = ${d.id}`
  const label = { depose: "Dossier déposé à l'Anah", accord: "Accord de l'Anah reçu", refus: "Dossier refusé par l'Anah" }[action]
  await logEvent(a.id, d.id, 'amo', `AMO : ${label}${msg ? ` — ${msg}` : ''}`)
  const next = {
    depose: "Le dossier est déposé : vous pouvez planifier le chantier avec votre client. Nous continuons à demander des nouvelles de l'accord à l'AMO.",
    accord: "L'aide est accordée. Vous pouvez réaliser les travaux puis créer la facture en un clic depuis le dossier.",
    refus: "L'aide a été refusée. Contactez votre client pour voir comment poursuivre le projet.",
  }[action]
  await mailArtisan(a, d.id, `amo_${action}`, `${label} — ${who(d)}`, p(`Mise à jour du dossier de ${who(d)} : ${label}.`) + p(next) + note + open)
  return true
}

/** L'AMO a répondu par e-mail au lieu de cliquer : on range sa réponse dans le dossier et on prévient l'artisan. */
export async function amoEmailReply(token: string, from: string, text: string): Promise<boolean> {
  const [d] = await sql<Dossier[]>`select * from dossiers where lower(amo_token) = ${token.toLowerCase()} and amo_email <> ''`
  if (!d) return false
  const a = await artisanById(d.artisan_id)
  if (!a) return false
  const msg = stripQuoted(text).slice(0, 3000) || '(message vide)'
  // Le statut se met à jour tout seul quand la réponse est sans ambiguïté (jamais de retour en arrière).
  const verdict = classifyAmoReply(text)
  const order = { aucun: 0, devis_transmis: 1, depose: 2, accord: 3, refus: 3 } as Record<string, number>
  if (verdict && d.amo_status !== verdict && (verdict === 'refus' || order[verdict] > (order[d.amo_status] ?? 0))) {
    await amoUpdate(d.amo_token, verdict, `(lu automatiquement dans son e-mail) ${msg}`.slice(0, 1000))
    return true
  }
  // Sinon : une réponse vaut signe de vie, la prochaine relance est repoussée, et l'artisan reçoit le message.
  await sql`update dossiers set amo_last_email_at = now() where id = ${d.id}`
  await logEvent(a.id, d.id, 'amo', `Réponse de l'AMO par e-mail : ${msg.slice(0, 600)}`)
  await mailArtisan(a, d.id, 'amo_reponse', `Réponse de l'AMO — dossier ${who(d)}`,
    p(`L'AMO du dossier de ${who(d)}${from ? ` (${from})` : ''} a répondu par e-mail :`) + p(msg) +
    p("Le statut du dossier n'a pas été modifié. Si besoin, changez-le d'un clic dans le dossier.") +
    button(appUrl(`/app/dossiers/${d.id}`), 'Ouvrir le dossier'))
  return true
}

// ───────────────────────── Robot quotidien ─────────────────────────

const QUOTE_DAYS = [3, 7, 14] // jours après l'envoi du devis
const INVOICE_DAYS = [1, 8, 15] // jours après l'échéance de la facture
const AMO_EVERY = { devis_transmis: 7, depose: 21 } as const
const AMO_MAX = 4

type Due = Doc & { old_count: number }

export async function runDaily() {
  const out = { devis: 0, factures: 0, amo: 0, recaps: 0 }

  // 1. Devis sans réponse
  const quotes = await sql<Due[]>`
    select d.*, d.reminder_count as old_count from documents d
    join artisans a on a.id = d.artisan_id join dossiers ds on ds.id = d.dossier_id
    where d.type = 'devis' and d.status = 'envoye' and a.active and a.reminders_client and not ds.archived and ds.email <> '' and ds.status <> 'perdu'
      and d.reminder_count < ${QUOTE_DAYS.length} and (d.valid_until is null or d.valid_until >= current_date)
      and d.sent_at::date + (${QUOTE_DAYS}::int[])[d.reminder_count + 1] <= current_date`
  for (const q of quotes) {
    // Verrou optimiste : si deux robots tournent en même temps, un seul envoie.
    const claimed = await sql`update documents set reminder_count = reminder_count + 1, last_reminder_at = now() where id = ${q.id} and reminder_count = ${q.old_count} and status = 'envoye' returning id`
    if (claimed.length === 0) continue
    const a = await artisanById(q.artisan_id)
    const [d] = await sql<Dossier[]>`select * from dossiers where id = ${q.dossier_id}`
    if (!a || !d) continue
    const doc = normalize(q)
    const last = q.old_count + 1 === QUOTE_DAYS.length
    await mailClient(a, d, 'relance_devis', `Votre devis ${a.company_name} vous attend`,
      quoteBody(a, d, doc, last ? "Votre devis arrive bientôt à expiration. Souhaitez-vous donner suite à votre projet ? Nous restons à votre disposition pour en parler." : 'Avez-vous eu le temps de regarder votre devis ? Nous restons à votre disposition pour toute question.'))
    await logEvent(a.id, d.id, 'relance', `Relance automatique n° ${q.old_count + 1} du devis ${q.number}`)
    out.devis++
  }

  // 2. Factures en retard
  const invoices = await sql<Due[]>`
    select d.*, d.reminder_count as old_count from documents d
    join artisans a on a.id = d.artisan_id join dossiers ds on ds.id = d.dossier_id
    where d.type = 'facture' and d.status = 'envoye' and a.active and a.reminders_client and not ds.archived and ds.email <> ''
      and d.reminder_count < ${INVOICE_DAYS.length} and d.due_date is not null
      and d.due_date + (${INVOICE_DAYS}::int[])[d.reminder_count + 1] <= current_date`
  for (const f of invoices) {
    const claimed = await sql`update documents set reminder_count = reminder_count + 1, last_reminder_at = now() where id = ${f.id} and reminder_count = ${f.old_count} and status = 'envoye' returning id`
    if (claimed.length === 0) continue
    const a = await artisanById(f.artisan_id)
    const [d] = await sql<Dossier[]>`select * from dossiers where id = ${f.dossier_id}`
    if (!a || !d) continue
    const n = f.old_count + 1
    const intro = n === 1 ? "Sauf erreur de notre part, votre facture n'est pas encore réglée. Peut-être un simple oubli ? Merci de procéder au règlement dès que possible."
      : n === 2 ? 'Nous revenons vers vous : votre facture reste impayée à ce jour. Merci de la régler rapidement, ou de nous contacter en cas de difficulté.'
      : 'Malgré nos précédents messages, votre facture reste impayée. Merci de la régler sans délai ou de nous contacter aujourd\'hui pour trouver une solution.'
    await mailClient(a, d, 'relance_facture', `Rappel : facture ${f.number} en attente de règlement`, invoiceBody(a, d, normalize(f), intro))
    await logEvent(a.id, d.id, 'relance', `Relance automatique n° ${n} de la facture ${f.number}`)
    if (n === INVOICE_DAYS.length)
      await mailArtisan(a, d.id, 'impaye', `Facture toujours impayée : ${who(d)}`,
        p(`La facture ${f.number} (${euros(Number(f.total_ttc))}) de ${who(d)} reste impayée après 3 relances automatiques. Un appel, puis si besoin une mise en demeure par courrier recommandé, sont les étapes suivantes.`) +
        button(appUrl(`/app/dossiers/${d.id}`), 'Ouvrir le dossier'))
    out.factures++
  }

  // 3. AMO : relances jusqu'au dépôt, puis jusqu'à l'accord
  const amos = await sql<Dossier[]>`
    select ds.* from dossiers ds join artisans a on a.id = ds.artisan_id
    where a.active and a.reminders_amo and not ds.archived and not ds.amo_paused and not ds.no_aid and ds.amo_email <> ''
      and ds.status not in ('perdu','paye') and ds.amo_reminder_count < ${AMO_MAX} and ds.amo_last_email_at is not null
      and ((ds.amo_status = 'devis_transmis' and ds.amo_last_email_at::date + ${AMO_EVERY.devis_transmis}::int <= current_date)
        or (ds.amo_status = 'depose' and ds.amo_last_email_at::date + ${AMO_EVERY.depose}::int <= current_date))`
  for (const d of amos) {
    const claimed = await sql`update dossiers set amo_last_email_at = now() where id = ${d.id} and amo_reminder_count = ${d.amo_reminder_count} and amo_last_email_at::date < current_date returning id`
    if (claimed.length === 0) continue
    const a = await artisanById(d.artisan_id)
    if (!a) continue
    if (await notifyAmo(a, d, 'relance')) out.amo++
  }

  // 4. Récapitulatif du lundi pour l'artisan (uniquement s'il y a quelque chose à faire)
  const monday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Europe/Paris' }).format(new Date()) === 'Mon'
  if (monday) {
    const rows = await sql<{ id: string; nouveaux: number; attente: number; a_facturer: number; impayes: number }[]>`
      select a.id,
        (select count(*)::int from dossiers d where d.artisan_id = a.id and not d.archived and d.status = 'nouveau') as nouveaux,
        (select count(*)::int from dossiers d where d.artisan_id = a.id and not d.archived and d.status = 'devis_envoye') as attente,
        (select count(*)::int from dossiers d where d.artisan_id = a.id and not d.archived and d.status = 'devis_accepte' and d.amo_status in ('accord','aucun')) as a_facturer,
        (select count(*)::int from documents f where f.artisan_id = a.id and f.type = 'facture' and f.status = 'envoye' and f.due_date < current_date) as impayes
      from artisans a where a.active and a.weekly_digest`
    for (const r of rows) {
      if (r.nouveaux + r.a_facturer + r.impayes === 0) continue
      const a = await artisanById(r.id)
      if (!a) continue
      const lines = [
        r.nouveaux && `${r.nouveaux} nouvelle(s) demande(s) à qui envoyer un devis`,
        r.a_facturer && `${r.a_facturer} devis accepté(s) à facturer une fois les travaux faits`,
        r.impayes && `${r.impayes} facture(s) en retard de paiement (relances automatiques en cours)`,
        r.attente && `${r.attente} devis en attente de réponse (relances automatiques en cours)`,
      ].filter(Boolean) as string[]
      await mailArtisan(a, null, 'recap', 'Votre semaine : ce qui vous attend',
        p(`Bonjour ${a.contact_name || ''},`.replace(' ,', ',')) + p('Voici votre point du lundi :') +
        `<ul style="padding-left:20px;margin:0 0 14px">${lines.map((l) => `<li style="margin-bottom:6px">${esc(l)}</li>`).join('')}</ul>` +
        button(appUrl('/app'), 'Ouvrir mon tableau de bord'))
      out.recaps++
    }
  }

  // 5. Ménage
  await sql`delete from sessions where expires_at < now()`
  await sql`delete from password_resets where expires_at < now() - interval '1 day'`
  await sql`delete from emails where created_at < now() - interval '1 year'`
  await purgeRateLimits()
  return out
}
