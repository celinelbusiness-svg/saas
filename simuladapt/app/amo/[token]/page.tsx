import { notFound } from 'next/navigation'
import { sql } from '@/lib/db'
import { normalize } from '@/lib/documents'
import { euros } from '@/lib/money'
import { AMO_LABEL, type Doc, type Dossier } from '@/lib/types'
import { amoAction } from '@/app/public-actions'
import { SiteFooter, dateFr } from '@/components/ui'

export const metadata = { title: 'Suivi du dossier', robots: { index: false } }

const THANKS: Record<string, string> = {
  depose: 'Merci ! Le dépôt du dossier est noté. L’artisan est prévenu.',
  accord: 'Merci ! L’accord est noté. L’artisan est prévenu et peut planifier les travaux.',
  refus: 'C’est noté, l’artisan est prévenu.',
  message: 'Votre message a été transmis à l’artisan.',
  stop: 'C’est noté : vous ne recevrez plus de relances pour ce dossier.',
}

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { token } = await params
  const { e, ok } = await searchParams
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) notFound()
  const [d] = await sql<(Dossier & { company_name: string; a_phone: string; a_email: string })[]>`
    select d.*, a.company_name, a.phone as a_phone, a.email as a_email from dossiers d join artisans a on a.id = d.artisan_id
    where d.amo_token = ${token} and d.amo_email <> '' and a.active`
  if (!d) notFound()
  const docs = (await sql<Doc[]>`
    select * from documents where dossier_id = ${d.id} and number is not null
      and ((type = 'devis' and status in ('envoye','accepte')) or (type = 'facture' and status in ('envoye','paye')))
    order by created_at`).map(normalize)

  return (
    <>
      <main className="wrap narrow">
        <h1>Dossier MaPrimeAdapt’ de {`${d.first_name} ${d.last_name}`.trim()}</h1>
        <p className="muted">{[d.postal_code, d.city].filter(Boolean).join(' ')} · Artisan : <b>{d.company_name}</b>{d.a_phone ? ` · ${d.a_phone}` : ''}</p>
        {ok && THANKS[ok] && <div className="alert ok" role="status">{THANKS[ok]}</div>}
        {e === 'trop' && <div className="alert error" role="alert">Trop de tentatives, réessayez plus tard.</div>}
        {e === 'message' && <div className="alert error" role="alert">Écrivez votre message avant de l’envoyer.</div>}

        <div className="card">
          <h2>Pièces du dossier</h2>
          {docs.length === 0 && <p className="muted">Aucune pièce disponible pour l’instant.</p>}
          {docs.map((x) => (
            <p key={x.id}>
              <a href={`/d/${x.public_token}/pdf`} target="_blank">{x.type === 'devis' ? 'Devis' : 'Facture'} n° {x.number} — {euros(x.total_ttc)} TTC (PDF)</a>
              {x.status === 'accepte' ? <span className="badge ok" style={{ marginLeft: 8 }}>accepté par le client</span> : null}
            </p>
          ))}
          <p className="small muted">État actuel : <b>{AMO_LABEL[d.amo_status]}</b>{d.amo_status_at ? ` (le ${dateFr(d.amo_status_at)})` : ''}</p>
        </div>

        <form action={amoAction} className="card">
          <input type="hidden" name="token" value={token} />
          <h2>Où en est le dossier ?</h2>
          <p className="muted small">Un clic suffit. Aucun compte, rien d’autre à remplir.</p>
          <div className="stack">
            <button className="btn big" name="action" value="depose" disabled={['depose', 'accord'].includes(d.amo_status)}>Le dossier est déposé à l’Anah</button>
            <button className="btn big" name="action" value="accord" disabled={d.amo_status === 'accord'}>L’Anah a donné son accord</button>
            <button className="btn secondary block" name="action" value="refus">L’Anah a refusé le dossier</button>
          </div>
          <div className="field" style={{ marginTop: 18 }}>
            <label htmlFor="message">Un mot pour l’artisan ? <span className="hint">Facultatif — par exemple une pièce manquante. Il sera joint à votre réponse.</span></label>
            <textarea id="message" name="message" maxLength={1000} />
          </div>
          <button className="btn secondary" name="action" value="message">Envoyer seulement le message</button>
          <p style={{ marginTop: 16 }}>
            <button className="btn quiet sm" name="action" value="stop" disabled={d.amo_paused}>{d.amo_paused ? 'Relances arrêtées' : 'Ne plus recevoir de relances pour ce dossier'}</button>
          </p>
        </form>
      </main>
      <SiteFooter />
    </>
  )
}
