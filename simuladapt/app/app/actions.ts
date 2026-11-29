'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { sql } from '@/lib/db'
import { isUuid, newToken, requireArtisan } from '@/lib/auth'
import { isEmail } from '@/lib/mail'
import { balanceLines, computeTotals, depositLines, parseEuros, VAT_RATES, type Line } from '@/lib/money'
import { getDoc, getDossier, logEvent, nextNumber, parseLines } from '@/lib/documents'
import { cancelInvoice, markPaid, notifyAmo, sendInvoice, sendQuote } from '@/lib/automations'
import type { Artisan, Doc } from '@/lib/types'
import { defaultZones, ZONES } from '@/lib/zones'
import { ensureKeywords } from '@/lib/rank'

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max)
const int = (f: FormData, k: string, min: number, max: number, def: number) => {
  const n = parseInt(String(f.get(k) ?? ''), 10)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def
}
const id = (f: FormData, k = 'id') => {
  const v = String(f.get(k) ?? '')
  if (!isUuid(v)) redirect('/app')
  return v
}

function profileComplete(a: Artisan) {
  return Boolean(a.siret && a.address && a.postal_code && a.city)
}

// ───────────── Entreprise et réglages ─────────────

export async function saveProfile(f: FormData) {
  const a = await requireArtisan()
  const amoEmail = str(f, 'default_amo_email').toLowerCase()
  const back = str(f, 'back') === 'bienvenue' ? '/app/bienvenue' : '/app/reglages'
  if (amoEmail && !isEmail(amoEmail)) redirect(`${back}?e=email`)
  const company = str(f, 'company_name', 100) || a.company_name
  await sql`
    update artisans set
      company_name = ${company}, contact_name = ${str(f, 'contact_name', 80)}, phone = ${str(f, 'phone', 30)},
      address = ${str(f, 'address')}, postal_code = ${str(f, 'postal_code', 10)}, city = ${str(f, 'city', 80)},
      siret = ${str(f, 'siret', 20).replace(/\s/g, '')}, legal_form = ${str(f, 'legal_form', 120)},
      vat_number = ${str(f, 'vat_number', 20)}, vat_exempt = ${f.get('vat_exempt') === 'on'},
      insurance = ${str(f, 'insurance', 400)}, iban = ${str(f, 'iban', 40)},
      default_amo_name = ${str(f, 'default_amo_name', 100)}, default_amo_email = ${amoEmail},
      onboarded = true
    where id = ${a.id}`
  // Première configuration : on propose d'office le secteur de l'artisan et ses voisins.
  if (a.zones.length === 0) {
    const zones = defaultZones(str(f, 'postal_code', 10))
    if (zones.length) {
      await sql`update artisans set zones = ${zones} where id = ${a.id}`
      await ensureKeywords(a.id, zones)
    }
  }
  if (back === '/app/bienvenue') redirect('/app')
  redirect('/app/reglages?ok=enregistre')
}

export async function saveSettings(f: FormData) {
  const a = await requireArtisan()
  await sql`
    update artisans set
      quote_validity_days = ${int(f, 'quote_validity_days', 7, 180, 30)}, payment_terms_days = ${int(f, 'payment_terms_days', 0, 60, 30)},
      legal_mentions = ${str(f, 'legal_mentions', 1500)},
      reminders_client = ${f.get('reminders_client') === 'on'}, reminders_amo = ${f.get('reminders_amo') === 'on'},
      weekly_digest = ${f.get('weekly_digest') === 'on'}
    where id = ${a.id}`
  redirect('/app/reglages?ok=enregistre')
}

export async function addCatalogItem(f: FormData) {
  const a = await requireArtisan()
  const label = str(f, 'label', 300)
  const price = parseEuros(str(f, 'price', 20))
  const vat = parseFloat(str(f, 'vat', 5))
  if (!label || price === null || price < 0 || !VAT_RATES.includes(vat)) redirect('/app/reglages?e=champs#prestations')
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from catalog_items where artisan_id = ${a.id}`
  if (n < 200)
    await sql`insert into catalog_items (artisan_id, label, unit, unit_price, vat_rate, position) values (${a.id}, ${label}, ${str(f, 'unit', 12) || 'u'}, ${price}, ${vat}, ${n})`
  redirect('/app/reglages?ok=enregistre#prestations')
}

export async function deleteCatalogItem(f: FormData) {
  const a = await requireArtisan()
  await sql`delete from catalog_items where id = ${id(f)} and artisan_id = ${a.id}`
  redirect('/app/reglages#prestations')
}

// ───────────── Dossiers ─────────────

export async function createDossier(f: FormData) {
  const a = await requireArtisan()
  const last = str(f, 'last_name', 80)
  const email = str(f, 'email').toLowerCase()
  const amoEmail = str(f, 'amo_email').toLowerCase()
  if (!last) redirect('/app/dossiers/nouveau?e=nom')
  if ((email && !isEmail(email)) || (amoEmail && !isEmail(amoEmail))) redirect('/app/dossiers/nouveau?e=email')
  const [row] = await sql<{ id: string }[]>`
    insert into dossiers (artisan_id, source, first_name, last_name, email, phone, address, postal_code, city, project, amo_name, amo_email, amo_token)
    values (${a.id}, 'manuel', ${str(f, 'first_name', 80)}, ${last}, ${email}, ${str(f, 'phone', 30)}, ${str(f, 'address')},
      ${str(f, 'postal_code', 10)}, ${str(f, 'city', 80)}, ${str(f, 'project', 1000)}, ${str(f, 'amo_name', 100)}, ${amoEmail}, ${newToken()})
    returning id`
  if (f.get('no_aid') === 'on') await sql`update dossiers set no_aid = true, amo_name = '', amo_email = '' where id = ${row.id}`
  await logEvent(a.id, row.id, 'dossier', 'Dossier créé')
  redirect(`/app/dossiers/${row.id}?ok=cree`)
}

export async function updateDossier(f: FormData) {
  const a = await requireArtisan()
  const did = id(f)
  const d = await getDossier(a.id, did)
  if (!d) redirect('/app')
  const email = str(f, 'email').toLowerCase()
  const amoEmail = str(f, 'amo_email').toLowerCase()
  if (!str(f, 'last_name', 80)) redirect(`/app/dossiers/${did}?e=nom`)
  if ((email && !isEmail(email)) || (amoEmail && !isEmail(amoEmail))) redirect(`/app/dossiers/${did}?e=email`)
  const amoChanged = amoEmail !== d.amo_email
  await sql`
    update dossiers set first_name = ${str(f, 'first_name', 80)}, last_name = ${str(f, 'last_name', 80)}, email = ${email},
      phone = ${str(f, 'phone', 30)}, address = ${str(f, 'address')}, postal_code = ${str(f, 'postal_code', 10)}, city = ${str(f, 'city', 80)},
      project = ${str(f, 'project', 1000)}, notes = ${str(f, 'notes', 2000)}, amo_name = ${str(f, 'amo_name', 100)}, amo_email = ${amoEmail},
      amo_status = ${amoChanged ? 'aucun' : d.amo_status}, amo_reminder_count = ${amoChanged ? 0 : d.amo_reminder_count},
      amo_paused = ${amoChanged ? false : d.amo_paused}, amo_token = ${amoChanged ? newToken() : d.amo_token}
    where id = ${did} and artisan_id = ${a.id}`
  // Nouvel AMO renseigné : il reçoit tout de suite les pièces déjà émises.
  if (amoChanged && amoEmail) {
    const fresh = await getDossier(a.id, did)
    if (fresh) await notifyAmo(a, fresh, 'devis')
  }
  redirect(`/app/dossiers/${did}?ok=enregistre`)
}

export async function dossierFlag(f: FormData) {
  const a = await requireArtisan()
  const did = id(f)
  const what = str(f, 'what', 20)
  if (what === 'archiver') await sql`update dossiers set archived = true where id = ${did} and artisan_id = ${a.id}`
  if (what === 'restaurer') await sql`update dossiers set archived = false where id = ${did} and artisan_id = ${a.id}`
  if (what === 'perdu') await sql`update dossiers set status = 'perdu' where id = ${did} and artisan_id = ${a.id} and status in ('nouveau','devis_envoye')`
  if (what === 'pause_amo') await sql`update dossiers set amo_paused = not amo_paused where id = ${did} and artisan_id = ${a.id}`
  if (what === 'sans_aide') {
    const r = await sql<{ no_aid: boolean }[]>`update dossiers set no_aid = not no_aid where id = ${did} and artisan_id = ${a.id} returning no_aid`
    if (r[0]) await logEvent(a.id, did, 'dossier', r[0].no_aid ? 'Dossier passé « sans aide » : plus de suivi AMO' : "Dossier repassé « avec aide MaPrimeAdapt' »")
  }
  if (what === 'amo_statut') {
    const st = str(f, 'statut', 20)
    if (['devis_transmis', 'depose', 'accord', 'refus'].includes(st)) {
      const r = await sql`update dossiers set amo_status = ${st}, amo_status_at = now(), amo_reminder_count = 0 where id = ${did} and artisan_id = ${a.id} returning id`
      if (r.length) await logEvent(a.id, did, 'amo', "Statut AMO corrigé par l'artisan")
    }
  }
  if (what === 'accord_amo') {
    const r = await sql`update dossiers set amo_status = 'accord', amo_status_at = now() where id = ${did} and artisan_id = ${a.id} returning id`
    if (r.length) await logEvent(a.id, did, 'amo', "Accord de l'Anah noté par l'artisan")
  }
  if (what === 'amo_defaut' && a.default_amo_email) {
    await sql`update dossiers set amo_name = ${a.default_amo_name}, amo_email = ${a.default_amo_email} where id = ${did} and artisan_id = ${a.id} and amo_email = ''`
    const fresh = await getDossier(a.id, did)
    if (fresh) await notifyAmo(a, fresh, 'devis')
  }
  if (what === 'archiver') redirect('/app')
  redirect(`/app/dossiers/${did}`)
}

export async function resendAmo(f: FormData) {
  const a = await requireArtisan()
  const d = await getDossier(a.id, id(f))
  if (!d) redirect('/app')
  const ok = await notifyAmo(a, d, 'devis')
  redirect(`/app/dossiers/${d.id}?${ok ? 'ok=amo' : 'e=introuvable'}`)
}

/** Suppression définitive (droit à l'effacement). Impossible si une facture a été émise : elle doit être conservée 10 ans. */
export async function deleteDossier(f: FormData) {
  const a = await requireArtisan()
  const did = id(f)
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from documents where dossier_id = ${did} and artisan_id = ${a.id} and type in ('facture','avoir') and number is not null`
  if (n > 0) redirect(`/app/dossiers/${did}?e=introuvable`)
  await sql`delete from dossiers where id = ${did} and artisan_id = ${a.id}`
  redirect('/app')
}

// ───────────── Devis et factures ─────────────

export async function createQuote(f: FormData) {
  const a = await requireArtisan()
  const d = await getDossier(a.id, id(f, 'dossier_id'))
  if (!d) redirect('/app')
  const docId = await sql.begin(async (tx: any) => {
    const number = await nextNumber(tx, a.id, 'devis')
    const [row] = await tx`
      insert into documents (artisan_id, dossier_id, type, number, title, show_aid, public_token)
      values (${a.id}, ${d.id}, 'devis', ${number}, ${d.project.slice(0, 200) || 'Adaptation de la salle de bain'}, ${Boolean(d.sim_eligible)}, ${newToken()})
      returning id`
    return row.id as string
  })
  redirect(`/app/documents/${docId}`)
}

export async function saveDocument(f: FormData) {
  const a = await requireArtisan()
  const docId = id(f)
  const doc = await getDoc(a.id, docId)
  if (!doc || doc.status !== 'brouillon') redirect(`/app/documents/${docId}?e=introuvable`)
  const lines = parseLines(String(f.get('lines') ?? '[]'))
  if (!lines) redirect(`/app/documents/${docId}?e=lignes`)
  const t = computeTotals(lines, a.vat_exempt)
  await sql`
    update documents set title = ${str(f, 'title', 200)}, lines = ${sql.json(lines as any)}, total_ht = ${t.ht}, total_tva = ${t.tva}, total_ttc = ${t.ttc},
      show_aid = ${f.get('show_aid') === 'on'}
    where id = ${docId} and artisan_id = ${a.id} and status = 'brouillon'`
  if (str(f, 'intent', 10) !== 'send') redirect(`/app/documents/${docId}?ok=enregistre`)
  if (lines.length === 0) redirect(`/app/documents/${docId}?e=vide`)
  if (!profileComplete(a)) redirect(`/app/documents/${docId}?e=profil`)
  const res = doc.type === 'devis' ? await sendQuote(a, docId) : await sendInvoice(a, docId)
  revalidatePath('/app')
  redirect(res === 'ok' ? `/app/dossiers/${doc.dossier_id}?ok=envoye` : `/app/documents/${docId}?e=${res}`)
}

/** Repasse un devis envoyé (non accepté) en brouillon pour le corriger. */
export async function reopenQuote(f: FormData) {
  const a = await requireArtisan()
  const docId = id(f)
  await sql`update documents set status = 'brouillon' where id = ${docId} and artisan_id = ${a.id} and type = 'devis' and status in ('envoye','refuse')`
  redirect(`/app/documents/${docId}`)
}

export async function resendDoc(f: FormData) {
  const a = await requireArtisan()
  const doc = await getDoc(a.id, id(f))
  if (!doc || doc.type !== 'devis' || doc.status !== 'envoye') redirect('/app')
  await sendQuote(a, doc.id)
  redirect(`/app/dossiers/${doc.dossier_id}?ok=envoye`)
}

/** Le client a signé le devis sur papier : l'artisan le note en un clic. */
export async function acceptManually(f: FormData) {
  const a = await requireArtisan()
  const docId = id(f)
  const rows = await sql<{ dossier_id: string; number: string }[]>`
    update documents set status = 'accepte', accepted_at = now(), accepted_name = 'Accord signé sur papier'
    where id = ${docId} and artisan_id = ${a.id} and type = 'devis' and status = 'envoye' returning dossier_id, number`
  if (!rows[0]) redirect('/app')
  await sql`update dossiers set status = 'devis_accepte' where id = ${rows[0].dossier_id} and artisan_id = ${a.id}`
  await logEvent(a.id, rows[0].dossier_id, 'devis', `Devis ${rows[0].number} accepté (signé sur papier)`)
  redirect(`/app/dossiers/${rows[0].dossier_id}?ok=enregistre`)
}

export async function deleteDraft(f: FormData) {
  const a = await requireArtisan()
  const doc = await getDoc(a.id, id(f))
  if (!doc) redirect('/app')
  // Seuls les brouillons se suppriment. Un devis garde son numéro (un trou est permis pour les devis, pas pour les factures : celles-ci ne sont numérotées qu'à l'émission).
  await sql`delete from documents where id = ${doc.id} and artisan_id = ${a.id} and status = 'brouillon'`
  redirect(`/app/dossiers/${doc.dossier_id}`)
}

export async function createInvoice(f: FormData) {
  const a = await requireArtisan()
  const quote = await getDoc(a.id, id(f, 'quote_id'))
  if (!quote || quote.type !== 'devis' || !['accepte', 'envoye'].includes(quote.status)) redirect('/app')
  const kind = str(f, 'kind', 10) === 'acompte' ? 'acompte' : 'finale'
  const deposits = (await sql<Doc[]>`
    select * from documents where parent_id = ${quote.id} and artisan_id = ${a.id} and type = 'facture' and invoice_kind = 'acompte' and status in ('envoye','paye')`) as Doc[]
  let lines: Line[]
  let invoiceKind: string
  if (kind === 'acompte') {
    // Dossier MaPrimeAdapt' : pas d'acompte avant l'accord de l'Anah.
    const d = await getDossier(a.id, quote.dossier_id)
    if (d && !d.no_aid && (d.sim_eligible || d.amo_email) && d.amo_status !== 'accord') redirect(`/app/dossiers/${quote.dossier_id}?e=acompte`)
    const percent = int(f, 'percent', 5, 90, 30)
    lines = depositLines(quote.lines, percent, quote.number ?? '')
    invoiceKind = 'acompte'
  } else {
    lines = balanceLines(quote.lines, deposits.map((d) => ({ number: d.number ?? '', lines: d.lines })))
    invoiceKind = deposits.length ? 'solde' : 'totale'
  }
  const t = computeTotals(lines, a.vat_exempt)
  const [row] = await sql<{ id: string }[]>`
    insert into documents (artisan_id, dossier_id, type, title, lines, total_ht, total_tva, total_ttc, parent_id, invoice_kind, public_token)
    values (${a.id}, ${quote.dossier_id}, 'facture', ${quote.title}, ${sql.json(lines as any)}, ${t.ht}, ${t.tva}, ${t.ttc}, ${quote.id}, ${invoiceKind}, ${newToken()})
    returning id`
  redirect(`/app/documents/${row.id}`)
}

export async function payInvoice(f: FormData) {
  const a = await requireArtisan()
  const doc = await getDoc(a.id, id(f))
  if (!doc) redirect('/app')
  const ok = await markPaid(a, doc.id)
  revalidatePath('/app')
  redirect(`/app/dossiers/${doc.dossier_id}?${ok ? 'ok=paye' : 'e=introuvable'}`)
}

export async function voidInvoice(f: FormData) {
  const a = await requireArtisan()
  const doc = await getDoc(a.id, id(f))
  if (!doc) redirect('/app')
  const ok = await cancelInvoice(a, doc.id)
  redirect(`/app/dossiers/${doc.dossier_id}?${ok ? 'ok=annule' : 'e=introuvable'}`)
}

// ───────────── Mon site ─────────────

export async function saveSite(f: FormData) {
  const a = await requireArtisan()
  const allowed = new Set(ZONES.map((z) => z.slug))
  const zones = f.getAll('zones').map(String).filter((z) => allowed.has(z)).slice(0, 12)
  // La zone principale (celle du titre du site) passe en premier.
  const main = str(f, 'main_zone', 40)
  const ordered = zones.includes(main) ? [main, ...zones.filter((z) => z !== main)] : zones
  const review = str(f, 'google_review_url', 300)
  await sql`
    update artisans set intro = ${str(f, 'intro', 600)}, service_area = ${str(f, 'service_area', 200)}, zones = ${ordered},
      years_experience = ${int(f, 'years_experience', 0, 80, 0)}, certifications = ${str(f, 'certifications', 200)},
      google_review_url = ${/^https:\/\/[^\s"'<>]+$/.test(review) ? review : ''}, hours = ${str(f, 'hours', 120)}
    where id = ${a.id}`
  await ensureKeywords(a.id, ordered)
  redirect('/app/site?ok=enregistre')
}

export async function addPhoto(f: FormData) {
  const a = await requireArtisan()
  const file = f.get('photo')
  if (!(file instanceof File) || file.size === 0 || file.size > 900_000) redirect('/app/site?e=photo#photos')
  const buf = Buffer.from(await file.arrayBuffer())
  // On n'accepte que de vrais JPEG (vérification des premiers octets, pas du nom du fichier).
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) redirect('/app/site?e=photo#photos')
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from photos where artisan_id = ${a.id}`
  if (n >= 12) redirect('/app/site?e=photos_max#photos')
  await sql`insert into photos (artisan_id, data, caption, position) values (${a.id}, ${buf}, ${str(f, 'caption', 120)}, ${n})`
  redirect('/app/site?ok=enregistre#photos')
}

export async function deletePhoto(f: FormData) {
  const a = await requireArtisan()
  await sql`delete from photos where id = ${id(f)} and artisan_id = ${a.id}`
  redirect('/app/site#photos')
}
