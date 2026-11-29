import Link from 'next/link'
import { requireArtisan } from '@/lib/auth'
import { sql } from '@/lib/db'
import { siteUrl } from '@/lib/site'
import { euros } from '@/lib/money'
import { AMO_LABEL, STATUS_LABEL, type Dossier } from '@/lib/types'
import { CopyButton } from '@/components/copy'
import { Flash, dateFr } from '@/components/ui'
import { redirect } from 'next/navigation'

type Row = Dossier & { draft_id: string | null; draft_type: string | null; has_invoice: boolean; overdue: number; quote_ttc: string | null }

const BADGE: Record<string, string> = { nouveau: 'info', devis_envoye: 'warn', devis_accepte: 'brand', facture: 'warn', paye: 'ok', perdu: '' }

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ vue?: string; q?: string; ok?: string; e?: string }> }) {
  const a = await requireArtisan()
  if (!a.onboarded) redirect('/app/bienvenue')
  const { vue, q = '', ok, e } = await searchParams
  const archives = vue === 'archives'
  const search = q.trim().slice(0, 60)
  const rows = await sql<Row[]>`
    select d.*,
      (select id from documents x where x.dossier_id = d.id and x.status = 'brouillon' order by created_at desc limit 1) as draft_id,
      (select type from documents x where x.dossier_id = d.id and x.status = 'brouillon' order by created_at desc limit 1) as draft_type,
      exists(select 1 from documents x where x.dossier_id = d.id and x.type = 'facture' and x.status <> 'annule') as has_invoice,
      (select count(*)::int from documents x where x.dossier_id = d.id and x.type = 'facture' and x.status = 'envoye' and x.reminder_count >= 3) as overdue,
      (select total_ttc from documents x where x.dossier_id = d.id and x.type = 'devis' and x.status in ('envoye','accepte') order by created_at desc limit 1) as quote_ttc
    from dossiers d
    where d.artisan_id = ${a.id} and d.archived = ${archives}
      ${search ? sql`and (d.last_name ilike ${'%' + search.replace(/[%_\\]/g, '') + '%'} or d.first_name ilike ${'%' + search.replace(/[%_\\]/g, '') + '%'} or d.city ilike ${'%' + search.replace(/[%_\\]/g, '') + '%'})` : sql``}
    order by d.created_at desc limit 300`
  const [stats] = await sql<{ attente: string; a_encaisser: string; encaisse: string }[]>`
    select
      coalesce(sum(total_ttc) filter (where type = 'devis' and status = 'envoye'), 0) as attente,
      coalesce(sum(total_ttc) filter (where type = 'facture' and status = 'envoye'), 0) as a_encaisser,
      coalesce(sum(total_ttc) filter (where type = 'facture' and status = 'paye' and paid_at >= date_trunc('month', now())), 0) as encaisse
    from documents where artisan_id = ${a.id}`

  const name = (d: Dossier) => `${d.first_name} ${d.last_name}`.trim()
  const todos: { href: string; title: string; sub: string; tone?: string }[] = []
  if (!a.siret || !a.address) todos.push({ href: '/app/reglages', title: 'Complétez les informations de votre entreprise', sub: 'SIRET et adresse sont obligatoires sur vos devis.', tone: 'warn' })
  if (!archives && !search)
    for (const d of rows) {
      if (d.overdue > 0) todos.push({ href: `/app/dossiers/${d.id}`, title: `Appeler ${name(d)} : facture impayée`, sub: '3 relances automatiques sont déjà parties.', tone: 'danger' })
      else if (d.draft_id) todos.push({ href: `/app/documents/${d.draft_id}`, title: `Terminer ${d.draft_type === 'devis' ? 'le devis' : 'la facture'} de ${name(d)}`, sub: 'Brouillon en attente d’envoi.' })
      else if (d.status === 'nouveau') todos.push({ href: `/app/dossiers/${d.id}`, title: `Envoyer un devis à ${name(d)}`, sub: d.source === 'simulateur' ? `Demande reçue par le simulateur${d.sim_eligible ? ` · aide estimée à ${d.sim_rate} %` : ''}` : 'Nouveau dossier', tone: 'warn' })
      else if (d.status === 'devis_accepte' && !d.has_invoice && (d.amo_status === 'accord' || !d.amo_email)) todos.push({ href: `/app/dossiers/${d.id}`, title: `Facturer ${name(d)}`, sub: d.amo_status === 'accord' ? 'Accord de l’Anah reçu : la facture se crée en un clic une fois les travaux faits.' : 'Devis accepté.' })
    }
  const nouveaux = rows.filter((d) => d.status === 'nouveau').length
  const publicUrl = siteUrl(a)

  return (
    <>
      <Flash e={e} ok={ok} />
      <div className="row between" style={{ marginBottom: 14 }}>
        <h1 style={{ margin: 0 }}>Bonjour{a.contact_name ? ` ${a.contact_name.split(' ')[0]}` : ''} 👋</h1>
        <Link href="/app/dossiers/nouveau" className="btn">+ Nouveau dossier</Link>
      </div>

      {!archives && !search && (
        <>
          <section aria-labelledby="todo">
            <h2 id="todo">À faire</h2>
            {todos.length === 0 ? (
              <div className="alert ok">Rien à faire pour l’instant. Les relances tournent toutes seules. ☕</div>
            ) : (
              todos.slice(0, 12).map((t, i) => (
                <Link key={i} href={t.href} className={`todo ${t.tone ?? ''}`}>
                  <span className="grow">
                    <b>{t.title}</b>
                    <br />
                    <span className="muted small">{t.sub}</span>
                  </span>
                  <span className="go">Ouvrir →</span>
                </Link>
              ))
            )}
          </section>

          <div className="stats" style={{ marginTop: 18 }}>
            <div className="stat"><b>{nouveaux}</b><span>nouvelles demandes</span></div>
            <div className="stat"><b>{euros(Number(stats.attente))}</b><span>devis en attente de réponse</span></div>
            <div className="stat"><b>{euros(Number(stats.a_encaisser))}</b><span>factures à encaisser</span></div>
            <div className="stat"><b>{euros(Number(stats.encaisse))}</b><span>encaissé ce mois-ci</span></div>
          </div>

          <div className="card">
            <h2>Votre site et son simulateur d’aides</h2>
            <p className="muted small">Partagez ce lien (site, Google, Facebook, SMS). Chaque personne qui remplit le simulateur arrive ici, dans « À faire ».</p>
            <div className="row">
              <a href={publicUrl} target="_blank" className="grow" style={{ wordBreak: 'break-all' }}>{publicUrl}</a>
              <CopyButton text={publicUrl} />
            </div>
          </div>
        </>
      )}

      <section className="card" aria-labelledby="dossiers">
        <div className="row between">
          <h2 id="dossiers" style={{ margin: 0 }}>{archives ? 'Dossiers archivés' : 'Tous les dossiers'}</h2>
          <Link className="small" href={archives ? '/app' : '/app?vue=archives'}>{archives ? '← Dossiers en cours' : 'Voir les archives'}</Link>
        </div>
        <form className="row" style={{ margin: '12px 0' }}>
          {archives && <input type="hidden" name="vue" value="archives" />}
          <input className="grow" type="text" name="q" defaultValue={search} placeholder="Chercher un nom ou une ville" aria-label="Chercher un dossier" style={{ width: 'auto' }} />
          <button className="btn secondary">Chercher</button>
        </form>
        <div className="list">
          {rows.length === 0 && <p className="muted">Aucun dossier{search ? ' pour cette recherche' : ' pour l’instant'}.</p>}
          {rows.map((d) => (
            <Link key={d.id} href={`/app/dossiers/${d.id}`} className="item">
              <span className="grow">
                <b>{name(d)}</b> <span className="muted small">{d.city}</span>
                <br />
                <span className="muted small">
                  {dateFr(d.created_at)}
                  {d.quote_ttc ? ` · ${euros(Number(d.quote_ttc))}` : ''}
                  {d.amo_email ? ` · AMO : ${AMO_LABEL[d.amo_status] ?? ''}` : ''}
                </span>
              </span>
              <span className={`badge ${BADGE[d.status] ?? ''}`}>{STATUS_LABEL[d.status] ?? d.status}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  )
}
