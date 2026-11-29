import { notFound } from 'next/navigation'
import { sql } from '@/lib/db'
import { normalize } from '@/lib/documents'
import { estimateAid, PLAFOND_TRAVAUX_HT } from '@/lib/baremes'
import { euros } from '@/lib/money'
import type { Doc } from '@/lib/types'
import { acceptQuoteAction, refuseQuoteAction } from '@/app/public-actions'
import { DocView } from '@/components/doc-view'
import { ConfirmButton } from '@/components/copy'
import { Flash, SiteFooter, dateFr } from '@/components/ui'

export const metadata = { title: 'Votre document', robots: { index: false } }
const TITLE = { devis: 'Devis', facture: 'Facture', avoir: 'Avoir' } as const

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { token } = await params
  const { e, ok } = await searchParams
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) notFound()
  const rows = await sql<Doc[]>`select * from documents where public_token = ${token} and status <> 'brouillon' and snapshot is not null`
  if (!rows[0]) notFound()
  const doc = normalize(rows[0])
  if (!doc.viewed_at) await sql`update documents set viewed_at = now() where id = ${doc.id} and viewed_at is null`
  const s = doc.snapshot!
  const a = s.artisan
  const expired = doc.type === 'devis' && doc.status === 'envoye' && doc.valid_until !== null && new Date(doc.valid_until) < new Date(new Date().toDateString())
  const aid = doc.type === 'devis' && doc.show_aid && s.aidRate > 0 ? estimateAid(doc.total_ht, s.aidRate) : 0

  return (
    <>
      <main className="wrap" style={{ maxWidth: 760 }}>
        <Flash e={e} />
        {ok === 'accepte' && <div className="alert ok" role="status">Merci ! Votre accord est bien enregistré. {a.company_name} revient vers vous très vite.</div>}
        <div className="card">
          <div className="row between">
            <div>
              <b style={{ fontSize: '1.2rem', color: 'var(--brand-dark)' }}>{a.company_name}</b>
              <br />
              <span className="muted small">{[a.address, `${a.postal_code} ${a.city}`.trim(), a.phone].filter(Boolean).join(' · ')}</span>
            </div>
            <div style={{ textAlign: 'right' }}>
              <b>{TITLE[doc.type]} n° {doc.number}</b>
              <br />
              <span className="muted small">du {dateFr(doc.sent_at)}</span>
            </div>
          </div>
          <p style={{ marginTop: 14 }}>Pour : <b>{`${s.client.first_name} ${s.client.last_name}`.trim()}</b></p>
          {doc.title && <p><b>{doc.title}</b></p>}
          <DocView doc={doc} vatExempt={a.vat_exempt} />
          {aid > 0 && (
            <div className="alert info" style={{ marginTop: 16 }}>
              <b>Estimation MaPrimeAdapt’ : {euros(aid)}</b> ({s.aidRate} % du montant HT, plafonné à {PLAFOND_TRAVAUX_HT.toLocaleString('fr-FR')} € HT).
              Reste à votre charge estimé : <b>{euros(Math.max(doc.total_ttc - aid, 0))}</b>.
              <br />
              <span className="small">Estimation indicative : seule l’Anah décide de l’aide. Ne commencez pas les travaux avant le dépôt du dossier.</span>
            </div>
          )}
          {doc.type === 'facture' && doc.status === 'envoye' && (
            <div className="alert warn" style={{ marginTop: 16 }}>À régler avant le <b>{dateFr(doc.due_date)}</b>.{a.iban ? <> Virement : IBAN <b>{a.iban}</b></> : null}</div>
          )}
          {doc.status === 'paye' && <div className="alert ok" style={{ marginTop: 16 }}>Facture réglée. Merci !</div>}
          {doc.status === 'annule' && <div className="alert warn" style={{ marginTop: 16 }}>Cette facture a été annulée.</div>}
          <p style={{ marginTop: 16 }}><a className="btn secondary" href={`/d/${token}/pdf`} target="_blank">Télécharger en PDF</a></p>
        </div>

        {doc.type === 'devis' && doc.status === 'accepte' && (
          <div className="alert ok">Devis accepté le {dateFr(doc.accepted_at)} par {doc.accepted_name}.</div>
        )}
        {doc.type === 'devis' && doc.status === 'refuse' && <div className="alert warn">Vous avez indiqué ne pas donner suite à ce devis. Vous avez changé d’avis ? Contactez {a.company_name}{a.phone ? ` au ${a.phone}` : ''}.</div>}
        {expired && <div className="alert warn">Ce devis a expiré le {dateFr(doc.valid_until)}. Contactez {a.company_name} pour le mettre à jour.</div>}
        {doc.type === 'devis' && doc.status === 'envoye' && !expired && (
          <div className="card noprint">
            <h2>Accepter ce devis</h2>
            <p className="muted small">Valable jusqu’au {dateFr(doc.valid_until)}. Aucun paiement n’est demandé maintenant.</p>
            <form action={acceptQuoteAction}>
              <input type="hidden" name="token" value={token} />
              <div className="field">
                <label htmlFor="name">Votre prénom et nom</label>
                <input id="name" name="name" type="text" required minLength={2} maxLength={100} autoComplete="name" />
              </div>
              <label className="check">
                <input type="checkbox" name="agree" required />
                <span>Bon pour accord : j’accepte ce devis d’un montant de <b>{euros(doc.total_ttc)} TTC</b>.</span>
              </label>
              <button className="btn big">J’accepte le devis</button>
            </form>
            <details style={{ marginTop: 14 }}>
              <summary className="muted small">Je ne souhaite pas donner suite</summary>
              <form action={refuseQuoteAction} style={{ marginTop: 8 }}>
                <input type="hidden" name="token" value={token} />
                <ConfirmButton className="btn quiet sm" message="Confirmer que vous ne donnez pas suite à ce devis ?">Décliner le devis</ConfirmButton>
              </form>
            </details>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  )
}
