import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { euros } from '@/lib/money'
import { siteUrl } from '@/lib/site'
import { ConfirmButton } from '@/components/copy'
import { Flash, dateFr, dateTimeFr } from '@/components/ui'
import { addKeyword, deleteKeyword, runRanks, setActive, setDomain, setRate } from './actions'

export const metadata = { title: 'Pilotage', robots: { index: false } }

type A = {
  id: string; company_name: string; email: string; slug: string; site_domain: string | null; active: boolean; siret: string; phone: string
  zones: string[]; subscription_status: string; created_at: Date; commission_rate: string; brought: string; last_commission: string | null; leads30: number; stale: number; photos: number; last_lead: Date | null
}
type K = { id: string; keyword: string; last_position: number | null; last_checked_at: Date | null; company_name: string; previous: number | null }

export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  await requireAdmin()
  const { e } = await searchParams
  const artisans = await sql<A[]>`
    select a.id, a.company_name, a.email, a.slug, a.site_domain, a.active, a.siret, a.phone, a.zones, a.subscription_status, a.created_at, a.commission_rate,
      (select coalesce(sum(f.total_ht), 0) from documents f join dossiers d on d.id = f.dossier_id where f.artisan_id = a.id and f.type = 'facture' and f.status in ('envoye','paye') and d.source = 'simulateur' and f.sent_at > now() - interval '30 days') as brought,
      (select amount from commissions c where c.artisan_id = a.id order by month desc limit 1) as last_commission,
      (select count(*)::int from dossiers d where d.artisan_id = a.id and d.created_at > now() - interval '30 days') as leads30,
      (select count(*)::int from dossiers d where d.artisan_id = a.id and d.status = 'nouveau' and not d.archived and d.created_at < now() - interval '3 days') as stale,
      (select count(*)::int from photos ph where ph.artisan_id = a.id) as photos,
      (select max(created_at) from dossiers d where d.artisan_id = a.id) as last_lead
    from artisans a order by a.created_at desc limit 500`
  const [k] = await sql<{ leads: number; sim: number; sent: number; accepted: number; invoiced: string; paid: string }[]>`
    select
      (select count(*)::int from dossiers where created_at > now() - interval '30 days') as leads,
      (select count(*)::int from dossiers where created_at > now() - interval '30 days' and source = 'simulateur') as sim,
      (select count(*)::int from documents where type = 'devis' and sent_at > now() - interval '30 days') as sent,
      (select count(*)::int from documents where type = 'devis' and accepted_at > now() - interval '30 days') as accepted,
      (select coalesce(sum(total_ttc), 0) from documents where type = 'facture' and status in ('envoye','paye') and sent_at > now() - interval '30 days') as invoiced,
      (select coalesce(sum(total_ttc), 0) from documents where type = 'facture' and paid_at > now() - interval '30 days') as paid`
  const [cron] = await sql<{ ran_at: Date; error: string | null }[]>`select ran_at, error from cron_runs order by id desc limit 1`
  const mailErrors = await sql<{ n: number; error: string; last: Date }[]>`
    select count(*)::int as n, coalesce(error, '') as error, max(created_at) as last from emails where status = 'erreur' and created_at > now() - interval '7 days' group by error order by n desc limit 5`
  const keywords = await sql<K[]>`
    select k.id, k.keyword, k.last_position, k.last_checked_at, a.company_name,
      (select position from rank_checks r where r.keyword_id = k.id order by checked_at desc offset 1 limit 1) as previous
    from keywords k join artisans a on a.id = k.artisan_id order by a.company_name, k.keyword limit 300`

  const active = artisans.filter((a) => a.active)
  const subscribed = active.filter((a) => ['active', 'trialing'].includes(a.subscription_status)).length
  const issues: { tone: string; text: string }[] = []
  if (!cron) issues.push({ tone: 'danger', text: 'Le robot de relances n’a encore jamais tourné. Vérifiez la planification quotidienne.' })
  else if (cron.error) issues.push({ tone: 'danger', text: `Le dernier passage du robot a échoué (${dateTimeFr(cron.ran_at)}) : ${cron.error.slice(0, 160)}` })
  else if (Date.now() - new Date(cron.ran_at).getTime() > 36 * 3600_000) issues.push({ tone: 'danger', text: `Le robot de relances n’a pas tourné depuis le ${dateTimeFr(cron.ran_at)}.` })
  for (const m of mailErrors) issues.push({ tone: 'danger', text: `${m.n} e-mail(s) non parti(s) cette semaine : ${m.error.slice(0, 140) || 'erreur inconnue'}` })
  for (const a of active) {
    if (a.subscription_status === 'past_due') issues.push({ tone: 'danger', text: `${a.company_name} : paiement de l’abonnement en retard.` })
    if (a.stale > 0) issues.push({ tone: 'warn', text: `${a.company_name} : ${a.stale} demande(s) sans devis depuis plus de 3 jours.` })
    if (!a.siret || !a.phone) issues.push({ tone: 'warn', text: `${a.company_name} : fiche entreprise incomplète (${[!a.siret && 'SIRET', !a.phone && 'téléphone'].filter(Boolean).join(', ')}).` })
    if (a.zones.length === 0) issues.push({ tone: 'warn', text: `${a.company_name} : aucune zone d’intervention cochée — le site n’a pas de pages locales.` })
    if (a.photos === 0) issues.push({ tone: 'warn', text: `${a.company_name} : aucune photo de réalisation sur le site.` })
    if (!a.site_domain) issues.push({ tone: 'warn', text: `${a.company_name} : pas de nom de domaine propre.` })
  }
  for (const kw of keywords) {
    if (kw.last_checked_at && kw.last_position !== 1) issues.push({ tone: 'warn', text: `${kw.company_name} — « ${kw.keyword} » : ${kw.last_position ? `position ${kw.last_position}` : 'absent des 100 premiers résultats'} sur Google.` })
  }
  const rate = k.sent ? Math.round((k.accepted / k.sent) * 100) : 0

  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <span className="logo">SimulAdapt · Pilotage</span>
          <nav className="nav"><Link href="/app">Mon espace</Link></nav>
        </div>
      </header>
      <main className="wrap" style={{ maxWidth: 1040 }}>
        <Flash e={e} />
        <h1>Vue d’ensemble</h1>
        <p className="muted small">Chiffres des 30 derniers jours, tous artisans confondus.</p>
        <div className="stats">
          <div className="stat"><b>{active.length}</b><span>artisans actifs · {subscribed} abonnés</span></div>
          <div className="stat"><b>{k.leads}</b><span>demandes reçues · {k.sim} par le simulateur</span></div>
          <div className="stat"><b>{rate} %</b><span>devis acceptés ({k.accepted} sur {k.sent} envoyés)</span></div>
          <div className="stat"><b>{euros(Number(k.invoiced))}</b><span>facturé · {euros(Number(k.paid))} encaissé</span></div>
        </div>

        <section className="card" aria-labelledby="anomalies">
          <h2 id="anomalies">Anomalies {issues.length > 0 && <span className="badge danger">{issues.length}</span>}</h2>
          {issues.length === 0 ? <div className="alert ok" style={{ margin: 0 }}>Aucune anomalie. Tout tourne.</div> : (
            <ul className="timeline">
              {issues.map((i, n) => <li key={n} style={{ borderLeftColor: i.tone === 'danger' ? 'var(--danger)' : '#d97706' }}>{i.text}</li>)}
            </ul>
          )}
          <p className="muted small" style={{ marginTop: 10 }}>Dernier passage du robot : {cron ? dateTimeFr(cron.ran_at) : 'jamais'}.</p>
        </section>

        <section className="card" id="classement" aria-labelledby="h-classement">
          <div className="row between">
            <h2 id="h-classement" style={{ margin: 0 }}>Classement Google</h2>
            <form action={runRanks}><button className="btn secondary sm" disabled={!process.env.SERPAPI_KEY}>Vérifier maintenant</button></form>
          </div>
          {!process.env.SERPAPI_KEY && <div className="alert warn" style={{ marginTop: 10 }}>Le suivi automatique n’est pas encore branché : il manque la clé du service de mesure (SERPAPI_KEY). Sans elle, aucune position n’est relevée.</div>}
          <p className="muted small" style={{ marginTop: 8 }}>Position du site dans les résultats naturels de Google (hors annonces et hors carte), relevée chaque semaine. Une alerte part par e-mail dès qu’un mot-clé n’est pas n° 1.</p>
          <div className="scroll-x">
            <table className="data">
              <thead><tr><th>Artisan</th><th>Mot-clé</th><th>Position</th><th>Évolution</th><th>Relevé le</th><th></th></tr></thead>
              <tbody>
                {keywords.map((kw) => {
                  const diff = kw.previous && kw.last_position ? kw.previous - kw.last_position : 0
                  return (
                    <tr key={kw.id}>
                      <td>{kw.company_name}</td>
                      <td>{kw.keyword}</td>
                      <td>{!kw.last_checked_at ? <span className="badge">à relever</span> : kw.last_position === 1 ? <span className="badge ok">n° 1</span> : <span className="badge warn">{kw.last_position ? `n° ${kw.last_position}` : 'absent'}</span>}</td>
                      <td>{diff > 0 ? `▲ +${diff}` : diff < 0 ? `▼ ${diff}` : '—'}</td>
                      <td>{dateFr(kw.last_checked_at)}</td>
                      <td><form action={deleteKeyword}><input type="hidden" name="id" value={kw.id} /><button className="btn quiet sm">Retirer</button></form></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <form action={addKeyword} className="row" style={{ marginTop: 14 }}>
            <select name="artisan_id" aria-label="Artisan" style={{ width: 'auto', flex: '1 1 160px' }}>
              {active.map((a) => <option key={a.id} value={a.id}>{a.company_name}</option>)}
            </select>
            <input name="keyword" type="text" placeholder="Ex. : douche senior paris 17" aria-label="Mot-clé" maxLength={100} required style={{ width: 'auto', flex: '2 1 220px' }} />
            <button className="btn secondary">Suivre ce mot-clé</button>
          </form>
        </section>

        <section className="card" id="artisans" aria-labelledby="h-artisans">
          <h2 id="h-artisans">Artisans</h2>
          <div className="scroll-x">
            <table className="data">
              <thead><tr><th>Artisan</th><th>Site</th><th>Demandes (30 j)</th><th>Abonnement</th><th>CA apporté (30 j)</th><th>Commission</th><th>Nom de domaine</th><th></th></tr></thead>
              <tbody>
                {artisans.map((a) => (
                  <tr key={a.id} style={a.active ? undefined : { opacity: 0.55 }}>
                    <td><b>{a.company_name}</b><br /><span className="muted small">{a.email} · depuis le {dateFr(a.created_at)}</span></td>
                    <td><a href={siteUrl(a)} target="_blank">Voir</a></td>
                    <td>{a.leads30}{a.last_lead ? <><br /><span className="muted small">dernière : {dateFr(a.last_lead)}</span></> : null}</td>
                    <td><span className={`badge ${['active', 'trialing'].includes(a.subscription_status) ? 'ok' : a.subscription_status === 'past_due' ? 'danger' : ''}`}>{a.subscription_status}</span></td>
                    <td>{euros(Number(a.brought))}{a.last_commission !== null ? <><br /><span className="muted small">dernière commission : {euros(Number(a.last_commission))}</span></> : null}</td>
                    <td>
                      <form action={setRate} className="row" style={{ flexWrap: 'nowrap' }}>
                        <input type="hidden" name="id" value={a.id} />
                        <input name="rate" type="text" inputMode="decimal" defaultValue={Number(a.commission_rate) || ''} placeholder="0" aria-label={`Taux de commission de ${a.company_name} en pourcentage`} style={{ minHeight: 40, width: 62 }} />
                        <span>%</span>
                        <button className="btn quiet sm">OK</button>
                      </form>
                    </td>
                    <td>
                      <form action={setDomain} className="row" style={{ flexWrap: 'nowrap' }}>
                        <input type="hidden" name="id" value={a.id} />
                        <input name="domain" type="text" defaultValue={a.site_domain ?? ''} placeholder="exemple.fr" aria-label={`Nom de domaine de ${a.company_name}`} style={{ minHeight: 40, width: 170 }} />
                        <button className="btn quiet sm">OK</button>
                      </form>
                    </td>
                    <td>
                      <form action={setActive}>
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="active" value={a.active ? '0' : '1'} />
                        {a.active ? <ConfirmButton message={`Suspendre ${a.company_name} ? Son site et son espace seront coupés.`}>Suspendre</ConfirmButton> : <button className="btn secondary sm">Réactiver</button>}
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  )
}
