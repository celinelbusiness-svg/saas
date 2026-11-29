import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { loadSite, pageMeta, placeName, siteBase, telHref } from '@/lib/site'
import { zonesOf } from '@/lib/zones'
import { Breadcrumb } from '@/components/site'

type P = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await loadSite((await params).slug)
  if (!s) return {}
  const place = placeName(s)
  return pageMeta(s, '/contact', `Contact et devis gratuit${place ? ` à ${place}` : ''} | ${s.company_name}`,
    `Contactez ${s.company_name} pour un devis gratuit de salle de bain adaptée${place ? ` à ${place}` : ''}${s.phone ? ` : ${s.phone}` : ''}. Visite à domicile sans engagement.`)
}

export default async function Page({ params }: P) {
  const { slug } = await params
  const s = await loadSite(slug)
  if (!s) notFound()
  const base = await siteBase(slug)
  const zones = zonesOf(s.zones)
  return (
    <main className="wrap site-main">
      <Breadcrumb s={s} base={base} items={[{ name: 'Contact', path: '/contact' }]} />
      <h1>Contact et devis gratuit</h1>
      <p className="lead">Le plus simple : faites la simulation, nous vous rappelons avec votre taux d’aide déjà calculé. Vous préférez nous parler ? Appelez-nous.</p>
      <div className="features two">
        <div className="card">
          <h2>Par téléphone</h2>
          {s.phone ? <a className="btn big" href={telHref(s.phone)}>{s.phone}</a> : <p className="muted">Numéro bientôt disponible.</p>}
          {s.hours && <p className="muted" style={{ marginTop: 12 }}>{s.hours}</p>}
        </div>
        <div className="card">
          <h2>En ligne, en 2 minutes</h2>
          <Link className="btn big" href={`${base}/aides-maprimeadapt#simulateur`}>Simulation et demande de devis</Link>
          <p className="muted" style={{ marginTop: 12 }}>Réponse rapide, devis gratuit et sans engagement.</p>
        </div>
      </div>
      <div className="card">
        <h2>{s.company_name}</h2>
        <address style={{ fontStyle: 'normal' }}>
          {s.address && <>{s.address}<br /></>}
          {s.postal_code} {s.city}
          {s.siret && <><br />SIRET {s.siret}</>}
        </address>
        {zones.length > 0 && <p style={{ marginTop: 12 }}><b>Secteurs desservis :</b> {zones.map((z) => z.name).join(', ')}.</p>}
      </div>
    </main>
  )
}
