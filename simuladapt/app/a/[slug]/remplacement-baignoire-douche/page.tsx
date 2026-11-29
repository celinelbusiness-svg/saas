import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { loadSite, pageMeta, placeName, siteBase } from '@/lib/site'
import { Breadcrumb, Cta, Faq } from '@/components/site'

type P = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await loadSite((await params).slug)
  if (!s) return {}
  const place = placeName(s)
  return pageMeta(s, '/remplacement-baignoire-douche', `Remplacement de baignoire par une douche senior${place ? ` à ${place}` : ''} | ${s.company_name}`,
    `Remplacer votre baignoire par une douche de plain-pied sécurisée${place ? ` à ${place}` : ''} : déroulé du chantier, durée, prix et aide MaPrimeAdapt’ jusqu’à 70 %. Devis gratuit.`)
}

export default async function Page({ params }: P) {
  const { slug } = await params
  const s = await loadSite(slug)
  if (!s) notFound()
  const base = await siteBase(slug)
  const place = placeName(s)
  const after = s.photos.slice(0, 2)
  return (
    <main className="wrap site-main">
      <Breadcrumb s={s} base={base} items={[{ name: 'Remplacement baignoire par douche', path: '/remplacement-baignoire-douche' }]} />
      <h1>Remplacer sa baignoire par une douche senior{place ? ` à ${place}` : ''}</h1>
      <p className="lead">Enjamber le rebord d’une baignoire est la première cause de chute dans la salle de bain. La remplacer par une douche de plain-pied, avec siège et barres d’appui, est l’aménagement qui change le plus le quotidien — et le plus souvent financé par MaPrimeAdapt’.</p>

      {after.length > 0 && (
        <div className="gallery">
          {after.map((ph) => (
            <figure key={ph.id}><img src={`/img/${ph.id}`} alt={ph.caption || 'Douche de plain-pied réalisée en remplacement d’une baignoire'} width={800} height={600} loading="lazy" />{ph.caption && <figcaption>{ph.caption}</figcaption>}</figure>
          ))}
        </div>
      )}

      <section>
        <h2>Le déroulé du chantier</h2>
        <ol className="steps-list">
          <li><b>Dépose de la baignoire.</b> Nous protégeons le logement, déposons la baignoire et son tablier, et évacuons les gravats.</li>
          <li><b>Plomberie et étanchéité.</b> Reprise des alimentations et de l’évacuation, puis étanchéité sous carrelage sur le sol et les murs de la douche.</li>
          <li><b>Pose du receveur.</b> Receveur extra-plat antidérapant, à l’emplacement exact de l’ancienne baignoire, sans marche à franchir.</li>
          <li><b>Murs et paroi.</b> Faïence ou panneaux muraux sur la zone de douche, paroi en verre sécurisé avec ouverture large.</li>
          <li><b>Équipements de sécurité.</b> Mitigeur thermostatique anti-brûlure, barre d’appui, siège rabattable, à la hauteur qui vous convient.</li>
        </ol>
      </section>

      <section>
        <h2>Durée et prix</h2>
        <p>Comptez <b>3 à 5 jours ouvrés</b> pour un remplacement complet. Le budget se situe le plus souvent <b>entre 4 000 € et 9 000 €</b> selon l’état de la pièce, la surface de faïence à reprendre et les équipements choisis. Le devis est gratuit et détaillé ligne par ligne.</p>
        <p>Avec MaPrimeAdapt’, l’Anah peut prendre en charge <b>50 % ou 70 %</b> du montant hors taxes selon vos revenus. <Link href={`${base}/aides-maprimeadapt`}>Vérifier mes droits en 2 minutes →</Link></p>
      </section>

      <section>
        <h2>Et dans un immeuble ancien ?</h2>
        <p>Dans les immeubles anciens, la hauteur disponible pour l’évacuation décide du type de receveur. Lorsque la pente ne permet pas une douche totalement à fleur de sol, un receveur extra-plat de quelques centimètres offre le même confort d’accès sans toucher à la structure de l’immeuble. Nous le vérifions lors de la visite, avant le devis.</p>
      </section>

      <Cta s={s} base={base} title="Votre baignoire remplacée par une douche sûre" />
      <Faq s={s} place={place} />
    </main>
  )
}
