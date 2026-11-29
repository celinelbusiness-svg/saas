import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isUuid, requireArtisan } from '@/lib/auth'
import { sql } from '@/lib/db'
import { getDossier, normalize } from '@/lib/documents'
import { euros } from '@/lib/money'
import { CATEGORY_LABEL, type Category } from '@/lib/baremes'
import { AMO_LABEL, DOC_STATUS_LABEL, STATUS_LABEL, type Doc } from '@/lib/types'
import { ConfirmButton } from '@/components/copy'
import { Field, Flash, dateFr, dateTimeFr } from '@/components/ui'
import {
  acceptManually, createInvoice, createQuote, deleteDossier, dossierFlag, payInvoice, reopenQuote, resendAmo, resendDoc, updateDossier, voidInvoice,
} from '../../actions'

const STEPS = ['nouveau', 'devis_envoye', 'devis_accepte', 'facture', 'paye']
const TYPE_LABEL = { devis: 'Devis', facture: 'Facture', avoir: 'Avoir' } as const
const DOC_BADGE: Record<string, string> = { brouillon: '', envoye: 'warn', accepte: 'ok', refuse: 'danger', paye: 'ok', annule: '' }

function Hidden({ id }: { id: string }) {
  return <input type="hidden" name="id" value={id} />
}

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const a = await requireArtisan()
  const { id } = await params
  const { e, ok } = await searchParams
  if (!isUuid(id)) notFound()
  const d = await getDossier(a.id, id)
  if (!d) notFound()
  const docs = (await sql<Doc[]>`select * from documents where dossier_id = ${d.id} and artisan_id = ${a.id} order by created_at`).map(normalize)
  const events = await sql<{ id: number; message: string; created_at: Date }[]>`
    select id, message, created_at from events where dossier_id = ${d.id} and artisan_id = ${a.id} order by created_at desc limit 40`

  const quote = [...docs].reverse().find((x) => x.type === 'devis' && x.status !== 'refuse') ?? docs.find((x) => x.type === 'devis')
  const draft = docs.find((x) => x.status === 'brouillon')
  const openInvoice = docs.find((x) => x.type === 'facture' && x.status === 'envoye')
  const hasFinal = docs.some((x) => x.type === 'facture' && x.invoice_kind !== 'acompte' && ['envoye', 'paye', 'brouillon'].includes(x.status))
  const hasEmitted = docs.some((x) => x.type !== 'devis' && x.number)
  const step = STEPS.indexOf(d.status)
  const name = `${d.first_name} ${d.last_name}`.trim()

  return (
    <>
      <p className="noprint"><Link href="/app">← Tous les dossiers</Link></p>
      <Flash e={e} ok={ok} />
      <div className="row between">
        <h1 style={{ margin: 0 }}>{name}</h1>
        <span className="badge brand">{STATUS_LABEL[d.status] ?? d.status}</span>
      </div>
      <p className="muted small">
        {[d.city, d.phone && <a key="t" href={`tel:${d.phone.replace(/[^\d+]/g, '')}`}>{d.phone}</a>, d.email].filter(Boolean).map((x, i) => <span key={i}>{i > 0 && ' · '}{x}</span>)}
      </p>
      <div className="steps" aria-hidden="true">{STEPS.map((s, i) => <span key={s} className={i <= step ? 'on' : ''} />)}</div>
      <p className="muted small">Demande → Devis envoyé → Devis accepté → Facturé → Payé</p>

      {/* Prochaine étape : un seul gros bouton */}
      <section className="card" aria-labelledby="next" style={{ borderColor: 'var(--brand)', borderWidth: 2 }}>
        <h2 id="next">Prochaine étape</h2>
        {d.archived ? (
          <form action={dossierFlag}><Hidden id={d.id} /><input type="hidden" name="what" value="restaurer" /><p>Ce dossier est archivé.</p><button className="btn secondary">Le remettre dans les dossiers en cours</button></form>
        ) : draft ? (
          <Link className="btn big" href={`/app/documents/${draft.id}`}>Terminer et envoyer {draft.type === 'devis' ? 'le devis' : 'la facture'}</Link>
        ) : !quote ? (
          <form action={createQuote}><input type="hidden" name="dossier_id" value={d.id} /><button className="btn big">Créer le devis</button></form>
        ) : quote.status === 'envoye' ? (
          <>
            <p>Devis <b>{quote.number}</b> envoyé le {dateFr(quote.sent_at)}. {d.email ? (a.reminders_client ? `Le client est relancé automatiquement (${quote.reminder_count}/3 relances parties).` : 'Les relances automatiques sont désactivées dans vos réglages.') : 'Pas d’e-mail client : remettez-lui le PDF en main propre.'}</p>
            <div className="row">
              <form action={acceptManually}><Hidden id={quote.id} /><button className="btn">Le client a signé sur papier</button></form>
              <form action={resendDoc}><Hidden id={quote.id} /><button className="btn secondary">Renvoyer le devis</button></form>
              <form action={reopenQuote}><Hidden id={quote.id} /><button className="btn quiet">Modifier le devis</button></form>
            </div>
          </>
        ) : quote.status === 'accepte' && openInvoice ? (
          <>
            <p>Facture <b>{openInvoice.number}</b> ({euros(openInvoice.total_ttc)}) envoyée, échéance le {dateFr(openInvoice.due_date)}. Les relances partent seules en cas de retard.</p>
            <form action={payInvoice}><Hidden id={openInvoice.id} /><button className="btn big">J’ai été payé ✓</button></form>
          </>
        ) : quote.status === 'accepte' && !hasFinal ? (
          <>
            {d.amo_email && !d.no_aid && d.amo_status !== 'accord' && (
              <div className="alert info">En attente de l’AMO ({AMO_LABEL[d.amo_status]}). Ne démarrez pas les travaux avant le dépôt du dossier à l’Anah.</div>
            )}
            <form action={createInvoice}>
              <input type="hidden" name="quote_id" value={quote.id} />
              <input type="hidden" name="kind" value="finale" />
              <button className="btn big">Travaux terminés : créer la facture</button>
            </form>
            {!d.no_aid && (d.sim_eligible || d.amo_email) && d.amo_status !== 'accord' ? (
              <p className="muted small" style={{ marginTop: 10 }}>Dossier MaPrimeAdapt’ : l’acompte sera possible dès l’accord de l’Anah.</p>
            ) : (
              <details style={{ marginTop: 10 }}>
                <summary>Facturer un acompte</summary>
                <form action={createInvoice} className="row" style={{ marginTop: 8 }}>
                  <input type="hidden" name="quote_id" value={quote.id} />
                  <input type="hidden" name="kind" value="acompte" />
                  <label htmlFor="percent" style={{ margin: 0 }}>Pourcentage</label>
                  <input id="percent" name="percent" type="number" min={5} max={90} defaultValue={30} style={{ width: 100 }} />
                  <button className="btn secondary">Créer la facture d’acompte</button>
                </form>
              </details>
            )}
          </>
        ) : quote.status === 'refuse' ? (
          <form action={reopenQuote}><Hidden id={quote.id} /><p>Le client a décliné le devis.</p><button className="btn secondary">Modifier et renvoyer le devis</button></form>
        ) : d.status === 'paye' ? (
          <div className="alert ok" style={{ margin: 0 }}>Dossier terminé et payé. Bravo !</div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>Rien à faire pour l’instant.</p>
        )}
      </section>

      <section className="card" aria-labelledby="docs">
        <h2 id="docs">Devis et factures</h2>
        {docs.length === 0 && <p className="muted">Aucun document pour l’instant.</p>}
        {docs.map((x) => (
          <div key={x.id} className="row" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
            <span className="grow">
              <b>{TYPE_LABEL[x.type]} {x.number ?? '(brouillon)'}</b>{x.invoice_kind === 'acompte' ? ' · acompte' : ''}
              <br />
              <span className="muted small">{euros(x.total_ttc)} TTC{x.accepted_at ? ` · accepté le ${dateFr(x.accepted_at)}` : ''}{x.paid_at ? ` · payée le ${dateFr(x.paid_at)}` : ''}{x.viewed_at && x.status === 'envoye' ? ' · consulté par le client' : ''}</span>
            </span>
            <span className={`badge ${DOC_BADGE[x.status] ?? ''}`}>{DOC_STATUS_LABEL[x.status] ?? x.status}</span>
            <Link className="btn quiet sm" href={`/app/documents/${x.id}`}>Ouvrir</Link>
            {x.type === 'facture' && x.status === 'envoye' && (
              <form action={voidInvoice}><Hidden id={x.id} /><ConfirmButton message="Annuler cette facture ? Un avoir sera créé et envoyé au client.">Annuler</ConfirmButton></form>
            )}
          </div>
        ))}
        {quote && quote.status !== 'brouillon' && (
          <form action={createQuote} style={{ marginTop: 12 }}><input type="hidden" name="dossier_id" value={d.id} /><button className="btn quiet sm">+ Autre devis</button></form>
        )}
      </section>

      {d.no_aid ? (
        <section className="card">
          <div className="row between">
            <span><b>Chantier sans aide</b><br /><span className="muted small">Pas d’AMO, pas de dossier Anah : devis, facture et relances client uniquement.</span></span>
            <form action={dossierFlag}><Hidden id={d.id} /><input type="hidden" name="what" value="sans_aide" /><button className="btn quiet sm">Passer en dossier avec aide</button></form>
          </div>
        </section>
      ) : (
        <>
      <section className="card" aria-labelledby="amo">
        <div className="row between">
          <h2 id="amo" style={{ margin: 0 }}>AMO (dossier MaPrimeAdapt’)</h2>
          {d.amo_email && <span className={`badge ${d.amo_status === 'accord' ? 'ok' : d.amo_status === 'refus' ? 'danger' : 'info'}`}>{AMO_LABEL[d.amo_status]}</span>}
        </div>
        {d.amo_email ? (
          <>
            <p style={{ marginTop: 10 }}>{d.amo_name || 'AMO'} — {d.amo_email}</p>
            <p className="muted small">
              L’AMO reçoit le devis et la facture par e-mail et répond d’un clic, sans compte.{' '}
              {d.amo_paused ? 'Relances automatiques en pause.' : ['devis_transmis', 'depose'].includes(d.amo_status) && a.reminders_amo ? `Relances automatiques actives (${d.amo_reminder_count}/4).` : ''}
              {d.amo_last_email_at ? ` Dernier e-mail le ${dateFr(d.amo_last_email_at)}.` : ''}
            </p>
            <div className="row">
              <form action={resendAmo}><Hidden id={d.id} /><button className="btn secondary sm">Renvoyer les pièces à l’AMO</button></form>
              <form action={dossierFlag}><Hidden id={d.id} /><input type="hidden" name="what" value="pause_amo" /><button className="btn quiet sm">{d.amo_paused ? 'Reprendre les relances' : 'Mettre les relances en pause'}</button></form>
              
            </div>
            <form action={dossierFlag} className="row" style={{ marginTop: 12 }}>
              <Hidden id={d.id} /><input type="hidden" name="what" value="amo_statut" />
              <label htmlFor="statut" style={{ margin: 0 }} className="small">Corriger l’étape :</label>
              <select id="statut" name="statut" defaultValue={d.amo_status} style={{ width: 'auto', minHeight: 40 }}>
                <option value="devis_transmis">Devis transmis</option><option value="depose">Dossier déposé</option><option value="accord">Accord de l’Anah</option><option value="refus">Refus de l’Anah</option>
              </select>
              <button className="btn quiet sm">OK</button>
            </form>
          </>
        ) : (
<>
          <p className="muted" style={{ marginTop: 10 }}>Indiquez l’e-mail de l’AMO ci-dessous : il recevra le devis et sera relancé automatiquement. Pas d’AMO ? Le client peut en trouver un via France Rénov’ (0 808 800 700).</p>
          {a.default_amo_email && (
            <form action={dossierFlag}><Hidden id={d.id} /><input type="hidden" name="what" value="amo_defaut" /><button className="btn secondary sm">Utiliser mon AMO habituel ({a.default_amo_name || a.default_amo_email})</button></form>
          )}
          </>
        )}
      </section>

          <form action={dossierFlag} style={{ margin: '-8px 0 16px' }}><Hidden id={d.id} /><input type="hidden" name="what" value="sans_aide" /><button className="btn quiet sm">Ce chantier est sans aide</button></form>
        </>
      )}

      {d.source === 'simulateur' && (
        <section className="card" aria-labelledby="sim">
          <h2 id="sim">Résultat du simulateur</h2>
          {d.sim_eligible ? (
            <p><span className="badge ok">Éligible a priori</span> Aide estimée : <b>{d.sim_rate} %</b> des travaux HT ({CATEGORY_LABEL[d.sim_category as Category] ?? ''}).</p>
          ) : (
            <p><span className="badge warn">Probablement non éligible</span> {CATEGORY_LABEL[d.sim_category as Category] ?? ''}</p>
          )}
          <p className="muted small">Foyer de {d.sim_household} personne(s) · {d.sim_occupancy === 'proprietaire' ? 'propriétaire occupant' : d.sim_occupancy === 'locataire_prive' ? 'locataire du parc privé' : 'autre situation'} · tranche d’âge : {d.sim_age_bracket}. Estimation indicative, à confirmer par l’AMO.</p>
        </section>
      )}

      <section className="card">
        <details open={!d.email && !d.amo_email}>
          <summary>Modifier le client, l’AMO ou les notes</summary>
          <form action={updateDossier} style={{ marginTop: 12 }}>
            <Hidden id={d.id} />
            <div className="grid2">
              <Field label="Prénom" name="first_name" defaultValue={d.first_name} maxLength={80} />
              <Field label="Nom" name="last_name" defaultValue={d.last_name} required maxLength={80} />
              <Field label="E-mail du client" name="email" type="email" defaultValue={d.email} />
              <Field label="Téléphone" name="phone" type="tel" defaultValue={d.phone} maxLength={30} />
            </div>
            <Field label="Adresse du chantier" name="address" defaultValue={d.address} />
            <div className="grid2">
              <Field label="Code postal" name="postal_code" defaultValue={d.postal_code} maxLength={10} />
              <Field label="Ville" name="city" defaultValue={d.city} maxLength={80} />
              <Field label="Nom de l’AMO" name="amo_name" defaultValue={d.amo_name} maxLength={100} />
              <Field label="E-mail de l’AMO" hint="Il recevra aussitôt les pièces déjà envoyées" name="amo_email" type="email" defaultValue={d.amo_email} />
            </div>
            <Field label="Projet" name="project" defaultValue={d.project} maxLength={1000} />
            <div className="field">
              <label htmlFor="notes">Notes personnelles<span className="hint">Visibles par vous seul</span></label>
              <textarea id="notes" name="notes" defaultValue={d.notes} maxLength={2000} />
            </div>
            <button className="btn">Enregistrer</button>
          </form>
        </details>
      </section>

      <section className="card" aria-labelledby="hist">
        <h2 id="hist">Historique</h2>
        <ul className="timeline">
          {events.map((ev) => <li key={ev.id}><time>{dateTimeFr(ev.created_at)}</time>{ev.message}</li>)}
          <li><time>{dateTimeFr(d.created_at)}</time>{d.source === 'simulateur' ? 'Demande reçue par le simulateur' : 'Dossier créé'}</li>
        </ul>
      </section>

      <div className="row noprint" style={{ marginBottom: 30 }}>
        {!d.archived && <form action={dossierFlag}><Hidden id={d.id} /><input type="hidden" name="what" value="archiver" /><button className="btn quiet sm">Archiver</button></form>}
        {['nouveau', 'devis_envoye'].includes(d.status) && <form action={dossierFlag}><Hidden id={d.id} /><input type="hidden" name="what" value="perdu" /><button className="btn quiet sm">Classer sans suite (arrête les relances)</button></form>}
        {!hasEmitted && <form action={deleteDossier}><Hidden id={d.id} /><ConfirmButton message="Supprimer définitivement ce dossier et ses devis ?">Supprimer</ConfirmButton></form>}
      </div>
    </>
  )
}
