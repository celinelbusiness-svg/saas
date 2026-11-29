import { sql } from './db'
import { appUrl, button, esc, layout, p, sendEmail } from './mail'
import { zonesOf } from './zones'

/** Mots-clés suivis par défaut pour un artisan : ceux de sa zone principale. */
export async function ensureKeywords(artisanId: string, zones: string[]) {
  const z = zonesOf(zones)[0]
  if (!z) return
  for (const k of [`salle de bain senior ${z.name}`, `douche senior ${z.name}`, `salle de bain pmr ${z.name}`])
    await sql`insert into keywords (artisan_id, keyword) values (${artisanId}, ${k.toLowerCase()}) on conflict do nothing`
}

type Kw = { id: string; keyword: string; artisan_id: string; company_name: string; slug: string; site_domain: string | null; last_position: number | null }

/**
 * Position du site dans les résultats Google (hors annonces et hors carte), via SerpApi.
 * Renvoie null si le site n'apparaît pas dans les 100 premiers résultats.
 */
async function googlePosition(keyword: string, match: (url: URL) => boolean): Promise<{ position: number | null; url: string }> {
  const qs = new URLSearchParams({ engine: 'google', q: keyword, location: 'Paris, Ile-de-France, France', google_domain: 'google.fr', gl: 'fr', hl: 'fr', num: '100', api_key: process.env.SERPAPI_KEY! })
  const res = await fetch(`https://serpapi.com/search.json?${qs}`, { signal: AbortSignal.timeout(30_000) })
  if (!res.ok) throw new Error(`SerpApi ${res.status}`)
  const json = await res.json()
  for (const r of json.organic_results ?? []) {
    try {
      if (match(new URL(r.link))) return { position: Number(r.position) || null, url: String(r.link).slice(0, 300) }
    } catch {}
  }
  return { position: null, url: '' }
}

/** Vérifie les mots-clés qui n'ont pas été contrôlés depuis 6 jours (30 au maximum par passage, pour maîtriser le coût). */
export async function checkRanks(force = false): Promise<{ checked: number; notFirst: number; skipped?: string }> {
  if (!process.env.SERPAPI_KEY) return { checked: 0, notFirst: 0, skipped: 'SERPAPI_KEY non configurée' }
  const platform = new URL(appUrl()).hostname
  const kws = await sql<Kw[]>`
    select k.id, k.keyword, k.artisan_id, k.last_position, a.company_name, a.slug, a.site_domain
    from keywords k join artisans a on a.id = k.artisan_id
    where a.active ${force ? sql`` : sql`and (k.last_checked_at is null or k.last_checked_at < now() - interval '6 days')`}
    order by k.last_checked_at nulls first limit 30`
  const alerts: string[] = []
  let checked = 0
  for (const k of kws) {
    try {
      const host = (h: string) => h.replace(/^www\./, '')
      const r = await googlePosition(k.keyword, (u) => (k.site_domain ? host(u.hostname) === k.site_domain : host(u.hostname) === host(platform) && u.pathname.startsWith(`/a/${k.slug}`)))
      await sql`insert into rank_checks (keyword_id, position, url) values (${k.id}, ${r.position}, ${r.url})`
      await sql`update keywords set last_position = ${r.position}, last_checked_at = now() where id = ${k.id}`
      checked++
      if (r.position !== 1) alerts.push(`${k.company_name} — « ${k.keyword} » : ${r.position ? `position ${r.position}` : 'absent des 100 premiers'}${k.last_position ? ` (avant : ${k.last_position})` : ''}`)
    } catch (e) {
      alerts.push(`${k.company_name} — « ${k.keyword} » : vérification impossible (${String(e).slice(0, 80)})`)
    }
  }
  if (alerts.length) {
    for (const to of (process.env.ADMIN_EMAILS ?? '').split(',').map((x) => x.trim()).filter(Boolean))
      await sendEmail({
        kind: 'alerte_classement', to, subject: `Référencement : ${alerts.length} mot(s)-clé(s) pas en 1re position`,
        html: layout(p('Voici les mots-clés qui ne sont pas en première position sur Google :') + `<ul style="padding-left:20px">${alerts.map((a) => `<li style="margin-bottom:6px">${esc(a)}</li>`).join('')}</ul>` + button(appUrl('/admin'), 'Ouvrir le suivi'), 'SimulAdapt — alerte de référencement'),
      })
  }
  return { checked, notFirst: alerts.length }
}
