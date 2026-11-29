import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { loadSite, pageMeta, SERVICES, siteBase } from '@/lib/site'
import { zone as findZone, zonesOf } from '@/lib/zones'
import { Breadcrumb, Cta, Faq } from '@/components/site'

type P = { params: Promise<{ slug: string; zone: string }> }

async function load(params: P['params']) {
  const { slug, zone } = await params
  const s = await loadSite(slug)
  // Seules les zones réellement desservies par l'artisan ont une page.
  const z = s && s.zones.includes(zone) ? findZone(zone) : undefined
  return { slug, s, z }
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { s, z } = await load(params)
  if (!s || !z) return {}
  return pageMeta(s, `/salle-de-bain-senior/${z.slug}`, `Salle de bain senior et PMR ${z.name} (${z.postal}) | ${s.company_name}`,
    `Adaptation de salle de bain ${z.inName}${z.quartiers.length ? ` (${z.quartiers.slice(0, 3).join(', ')}…)` : ''} : douche de plain-pied, barres d’appui, WC surélevé. Devis gratuit, aide MaPrimeAdapt’ jusqu’à 70 %.`)
}

export default async function Page({ params }: P) {
  const { slug, s, z } = await load(params)
  if (!s || !z) notFound()
  const base = await siteBase(slug)
  const near = zonesOf(z.near).filter((n) => s.zones.includes(n.slug))
  return (
    <main className="wrap site-main">
      <Breadcrumb s={s} base={base} items={[{ name: 'Salle de bain senior et PMR', path: '/salle-de-bain-senior' }, { name: z.name, path: `/salle-de-bain-senior/${z.slug}` }]} />
      <h1>Salle de bain senior et PMR {z.inName === `à ${z.name}` ? `à ${z.name}` : `à ${z.name}`}</h1>
      <p className="lead">
        {s.company_name} adapte les salles de bain des seniors et des personnes à mobilité réduite {z.inName}
        {z.quartiers.length > 0 && <> — {z.quartiers.join(', ')}</>} ({z.postal}). Visite et devis gratuits à domicile.
      </p>

      <section>
        <h2>Les salles de bain {z.inName} : ce que nous rencontrons</h2>
        <p>{z.habitat}</p>
        <p>{z.chantier}</p>
      </section>

      <section>
        <h2>Nos aménagements {z.inName}</h2>
        <ul className="ticks dark">
          {SERVICES.map((x) => <li key={x.title}><b>{x.title}</b> — {x.text}</li>)}
        </ul>
        <p><Link href={`${base}/salle-de-bain-senior`}>Le détail de nos aménagements →</Link></p>
      </section>

      <section>
        <h2>MaPrimeAdapt’ {z.inName} : jusqu’à 70 % de vos travaux</h2>
        <p>Les habitants {z.inName === `à ${z.name}` ? `de ${z.name}` : `du ${z.full}`} peuvent bénéficier de MaPrimeAdapt’, l’aide de l’Anah pour adapter son logement : 50 % ou 70 % du montant hors taxes des travaux selon les revenus du foyer{z.postal.startsWith('75') || z.postal.startsWith('92') || z.postal.startsWith('93') ? ' (les plafonds de ressources applicables sont ceux de l’Île-de-France, plus élevés qu’en province)' : ''}. Le dossier est monté par un assistant à maîtrise d’ouvrage (AMO), à qui nous transmettons directement notre devis.</p>
        <p><Link href={`${base}/aides-maprimeadapt`}>Vérifier mes droits avec le simulateur →</Link></p>
      </section>

      <Cta s={s} base={base} title={`Votre projet ${z.inName} : estimez votre aide`} />

      {near.length > 0 && (
        <section>
          <h2>Nous intervenons aussi à proximité</h2>
          <div className="chips">
            {near.map((n) => <Link key={n.slug} className="chip" href={`${base}/salle-de-bain-senior/${n.slug}`}>Salle de bain senior {n.name}</Link>)}
          </div>
        </section>
      )}
      <Faq s={s} place={z.name} />
    </main>
  )
}
