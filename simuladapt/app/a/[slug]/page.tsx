import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { loadSite, pageMeta, placeName, SERVICES, siteBase, telHref } from '@/lib/site'
import { zonesOf } from '@/lib/zones'
import { Cta, Faq } from '@/components/site'

type P = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await loadSite((await params).slug)
  if (!s) return {}
  const place = placeName(s)
  return pageMeta(s, '', `Salle de bain senior et PMR${place ? ` à ${place}` : ''} | ${s.company_name}`,
    `${s.company_name} adapte votre salle de bain${place ? ` à ${place}` : ''} : douche de plain-pied, barres d’appui, WC surélevé. Devis gratuit et simulation MaPrimeAdapt’ (jusqu’à 70 % d’aide).`)
}

export default async function Page({ params }: P) {
  const { slug } = await params
  const s = await loadSite(slug)
  if (!s) notFound()
  const base = await siteBase(slug)
  const place = placeName(s)
  const zones = zonesOf(s.zones)
  const badges = s.certifications.split(',').map((c) => c.trim()).filter(Boolean)
  return (
    <>
      <section className="hero">
        <div className={`wrap ${s.photos[0] ? 'hero-grid' : ''}`}>
         <div>
          <h1>Salle de bain senior et PMR{place ? ` à ${place}` : ''}</h1>
          <p>{s.intro || 'Douche de plain-pied, barres d’appui, WC surélevé : nous adaptons votre salle de bain pour que vous restiez chez vous, en sécurité et en toute autonomie.'}</p>
          <div className="row">
            <Link className="btn" href={`${base}/aides-maprimeadapt#simulateur`}>Simuler mon aide MaPrimeAdapt’</Link>
            {s.phone && <a className="btn ghost" href={telHref(s.phone)}>Appeler le {s.phone}</a>}
          </div>
          <ul className="ticks">
            <li>Jusqu’à 70 % des travaux financés par MaPrimeAdapt’</li>
            <li>Devis gratuit, sans engagement</li>
            {s.years_experience > 0 && <li>{s.years_experience} ans d’expérience</li>}
            {badges.map((b) => <li key={b}>{b}</li>)}
          </ul>
         </div>
         {s.photos[0] && <img className="hero-photo" src={`/img/${s.photos[0].id}`} alt={s.photos[0].caption || `Salle de bain adaptée réalisée par ${s.company_name}`} width={640} height={480} fetchPriority="high" />}
        </div>
      </section>
      <main className="wrap site-main">
        <section aria-labelledby="prestations">
          <h2 id="prestations">Une salle de bain sûre, pensée pour durer</h2>
          <p className="lead">La salle de bain est la pièce où surviennent le plus de chutes à domicile. Quelques aménagements bien choisis suffisent à la rendre sûre, sans lui donner un aspect médical.</p>
          <div className="features">
            {SERVICES.slice(0, 3).map((x) => (
              <div className="card" key={x.title}><h3>{x.title}</h3><p className="muted">{x.text}</p></div>
            ))}
          </div>
          <p><Link href={`${base}/salle-de-bain-senior`}>Voir tous nos aménagements pour seniors et personnes à mobilité réduite →</Link></p>
        </section>

        <section aria-labelledby="etapes">
          <h2 id="etapes">Comment ça se passe ?</h2>
          <ol className="steps-list">
            <li><b>Vous faites la simulation.</b> En 2 minutes, vous savez si vous avez droit à MaPrimeAdapt’ et à quel taux.</li>
            <li><b>Nous venons chez vous.</b> Visite gratuite, prise de mesures et conseils, puis devis détaillé.</li>
            <li><b>Votre dossier d’aide est monté.</b> Un assistant à maîtrise d’ouvrage (AMO) dépose la demande auprès de l’Anah ; nous lui transmettons directement les pièces.</li>
            <li><b>Nous réalisons les travaux.</b> En 3 à 5 jours le plus souvent, une fois l’accord reçu.</li>
          </ol>
        </section>

        {s.photos.length > 0 && (
          <section aria-labelledby="realisations">
            <h2 id="realisations">Nos réalisations</h2>
            <div className="gallery">
              {s.photos.map((ph) => (
                <figure key={ph.id}>
                  <img src={`/img/${ph.id}`} alt={ph.caption || `Salle de bain adaptée réalisée par ${s.company_name}`} loading="lazy" width={800} height={600} />
                  {ph.caption && <figcaption>{ph.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </section>
        )}

        <Cta s={s} base={base} />

        {zones.length > 0 && (
          <section aria-labelledby="zones">
            <h2 id="zones">Nous intervenons près de chez vous</h2>
            <p className="lead">{s.service_area || `${s.company_name} se déplace gratuitement pour le devis dans les secteurs suivants :`}</p>
            <div className="chips">
              {zones.map((z) => <Link key={z.slug} className="chip" href={`${base}/salle-de-bain-senior/${z.slug}`}>Salle de bain senior {z.name}</Link>)}
            </div>
          </section>
        )}

        {s.google_review_url && (
          <section className="card" style={{ textAlign: 'center' }}>
            <h2>Ce que disent nos clients</h2>
            <p className="muted">Consultez les avis laissés par nos clients sur notre fiche Google.</p>
            <a className="btn secondary" href={s.google_review_url} target="_blank" rel="noopener noreferrer">Voir nos avis Google</a>
          </section>
        )}

        <Faq s={s} place={place} />
      </main>
    </>
  )
}
