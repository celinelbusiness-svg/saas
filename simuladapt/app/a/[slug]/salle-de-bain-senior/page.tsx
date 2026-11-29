import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { loadSite, pageMeta, placeName, SERVICES, siteBase } from '@/lib/site'
import { zonesOf } from '@/lib/zones'
import { Breadcrumb, Cta, Faq } from '@/components/site'

type P = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await loadSite((await params).slug)
  if (!s) return {}
  const place = placeName(s)
  return pageMeta(s, '/salle-de-bain-senior', `Aménagement de salle de bain pour senior et PMR${place ? ` à ${place}` : ''} | ${s.company_name}`,
    `Douche à l’italienne, barres d’appui, siège de douche, WC surélevé, sol antidérapant : tous les aménagements de ${s.company_name} pour une salle de bain sûre${place ? ` à ${place}` : ''}.`)
}

export default async function Page({ params }: P) {
  const { slug } = await params
  const s = await loadSite(slug)
  if (!s) notFound()
  const base = await siteBase(slug)
  const place = placeName(s)
  const zones = zonesOf(s.zones)
  return (
    <main className="wrap site-main">
      <Breadcrumb s={s} base={base} items={[{ name: 'Salle de bain senior et PMR', path: '/salle-de-bain-senior' }]} />
      <h1>Aménagement de salle de bain pour senior et personne à mobilité réduite{place ? ` à ${place}` : ''}</h1>
      <p className="lead">Enjamber une baignoire, se relever des toilettes, marcher sur un sol mouillé : ces gestes deviennent risqués avec l’âge ou le handicap. Nous transformons votre salle de bain pour les rendre simples et sûrs.</p>
      <div className="features two">
        {SERVICES.map((x) => (
          <div className="card" key={x.title}><h2 style={{ fontSize: '1.1rem' }}>{x.title}</h2><p className="muted">{x.text}</p></div>
        ))}
      </div>

      <section>
        <h2>Remplacer la baignoire par une douche : le chantier le plus demandé</h2>
        <p>C’est l’aménagement qui change le plus le quotidien. Nous déposons la baignoire, reprenons la plomberie et l’étanchéité, posons un receveur extra-plat antidérapant, une paroi de verre sécurisé, un mitigeur thermostatique, puis les barres d’appui et le siège si vous le souhaitez. La faïence est reprise sur la zone concernée pour un résultat net.</p>
        <p>Le chantier dure le plus souvent 3 à 5 jours ouvrés. Nous protégeons votre logement et évacuons tous les gravats.</p>
      </section>

      <section>
        <h2>Des travaux éligibles à MaPrimeAdapt’</h2>
        <p>Tous ces aménagements font partie des travaux finançables par MaPrimeAdapt’, l’aide de l’Anah pour l’adaptation du logement : <b>50 % ou 70 % du montant hors taxes</b> selon vos revenus, dans la limite de 22 000 € de travaux.</p>
        <p><Link href={`${base}/aides-maprimeadapt`}>Comprendre MaPrimeAdapt’ et faire la simulation →</Link></p>
      </section>

      <Cta s={s} base={base} />

      {zones.length > 0 && (
        <section>
          <h2>Nos secteurs d’intervention</h2>
          <div className="chips">
            {zones.map((z) => <Link key={z.slug} className="chip" href={`${base}/salle-de-bain-senior/${z.slug}`}>{z.name}</Link>)}
          </div>
        </section>
      )}
      <Faq s={s} place={place} />
    </main>
  )
}
