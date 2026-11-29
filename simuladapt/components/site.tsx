import type { ReactNode } from 'react'
import Link from 'next/link'
import { faq, jsonLd, siteUrl, telHref, type Site } from '@/lib/site'
import { zonesOf } from '@/lib/zones'

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />
}

export function SiteShell({ s, base, children }: { s: Site; base: string; children: ReactNode }) {
  const zones = zonesOf(s.zones)
  const business = {
    '@context': 'https://schema.org',
    '@type': 'HomeAndConstructionBusiness',
    '@id': `${siteUrl(s)}#entreprise`,
    name: s.company_name,
    url: siteUrl(s),
    ...(s.phone ? { telephone: s.phone } : {}),
    ...(s.address ? { address: { '@type': 'PostalAddress', streetAddress: s.address, postalCode: s.postal_code, addressLocality: s.city, addressCountry: 'FR' } } : {}),
    ...(zones.length ? { areaServed: zones.map((z) => ({ '@type': 'AdministrativeArea', name: z.full })) } : {}),
    ...(s.google_review_url ? { sameAs: [s.google_review_url] } : {}),
    description: 'Adaptation de salles de bain pour seniors et personnes à mobilité réduite : douche de plain-pied, barres d’appui, WC surélevé.',
  }
  return (
    <>
      <JsonLd data={business} />
      <header className="topbar">
        <div className="wrap site-head">
          <Link href={base || '/'} className="logo">{s.company_name}</Link>
          <nav className="nav site-nav" aria-label="Menu principal">
            <Link href={`${base}/salle-de-bain-senior`}>Nos travaux</Link>
            <Link href={`${base}/remplacement-baignoire-douche`}>Baignoire → douche</Link>
            <Link href={`${base}/aides-maprimeadapt`}>Aides</Link>
            <Link href={`${base}/contact`}>Contact</Link>
          </nav>
          {s.phone && <a className="btn sm" href={telHref(s.phone)}>{s.phone}</a>}
        </div>
      </header>
      {children}
      <footer className="site-foot">
        <div className="wrap">
          <div className="features">
            <div>
              <b>{s.company_name}</b>
              <p className="small">{[s.address, `${s.postal_code} ${s.city}`.trim()].filter(Boolean).join(', ')}{s.phone ? <><br />Tél. <a href={telHref(s.phone)}>{s.phone}</a></> : null}{s.hours ? <><br />{s.hours}</> : null}{s.siret ? <><br />SIRET {s.siret}</> : null}</p>
            </div>
            <div>
              <b>Nos prestations</b>
              <p className="small">
                <Link href={`${base}/salle-de-bain-senior`}>Salle de bain senior et PMR</Link><br />
                <Link href={`${base}/remplacement-baignoire-douche`}>Remplacement de baignoire par une douche</Link><br />
                <Link href={`${base}/aides-maprimeadapt`}>Simulateur MaPrimeAdapt’</Link><br />
                <Link href={`${base}/contact`}>Devis gratuit</Link>
              </p>
            </div>
            {zones.length > 0 && (
              <div>
                <b>Zones d’intervention</b>
                <p className="small">
                  {zones.map((z) => <span key={z.slug}><Link href={`${base}/salle-de-bain-senior/${z.slug}`}>{z.name}</Link><br /></span>)}
                </p>
              </div>
            )}
          </div>
          <p className="small" style={{ marginTop: 14 }}>
            <Link href="/mentions-legales">Mentions légales</Link> · <Link href="/confidentialite">Confidentialité</Link> · Site réalisé avec SimulAdapt
          </p>
        </div>
      </footer>
    </>
  )
}

export function Cta({ s, base, title = 'Estimez votre aide en 2 minutes' }: { s: Site; base: string; title?: string }) {
  return (
    <section className="cta">
      <h2>{title}</h2>
      <p>6 questions simples, résultat immédiat et devis gratuit. MaPrimeAdapt’ peut financer jusqu’à 70 % de vos travaux.</p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Link className="btn" href={`${base}/aides-maprimeadapt#simulateur`}>Faire la simulation gratuite</Link>
        {s.phone && <a className="btn secondary" href={telHref(s.phone)}>Appeler le {s.phone}</a>}
      </div>
    </section>
  )
}

export function Faq({ s, place }: { s: Site; place: string }) {
  const items = faq(s, place)
  return (
    <section aria-labelledby="faq">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })) }} />
      <h2 id="faq">Questions fréquentes</h2>
      {items.map((i) => (
        <details key={i.q} className="faq">
          <summary>{i.q}</summary>
          <p>{i.a}</p>
        </details>
      ))}
    </section>
  )
}

export function Breadcrumb({ s, base, items }: { s: Site; base: string; items: { name: string; path: string }[] }) {
  const all = [{ name: 'Accueil', path: '' }, ...items]
  return (
    <nav aria-label="Fil d’Ariane" className="crumbs">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: all.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.name, item: siteUrl(s, i.path) })) }} />
      {all.map((i, n) => (
        <span key={i.path}>
          {n > 0 && ' › '}
          {n < all.length - 1 ? <Link href={`${base}${i.path}` || '/'}>{i.name}</Link> : <span aria-current="page">{i.name}</span>}
        </span>
      ))}
    </nav>
  )
}
