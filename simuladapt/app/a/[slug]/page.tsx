import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { sql } from '@/lib/db'
import { BAREME_YEAR, PLAFOND_TRAVAUX_HT } from '@/lib/baremes'
import { submitSimulation } from '@/app/public-actions'
import { Simulator } from '@/components/simulator'
import { Flash, SiteFooter } from '@/components/ui'

type Pub = { company_name: string; slug: string; phone: string; city: string; intro: string; service_area: string }

async function load(slug: string): Promise<Pub | null> {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null
  const rows = await sql<Pub[]>`select company_name, slug, phone, city, intro, service_area from artisans where slug = ${slug} and active`
  return rows[0] ?? null
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = await load((await params).slug)
  if (!a) return {}
  return {
    title: `${a.company_name} — salle de bain adaptée et simulation MaPrimeAdapt’`,
    description: `Estimez en 2 minutes votre aide MaPrimeAdapt’ pour adapter votre salle de bain avec ${a.company_name}${a.city ? ` (${a.city})` : ''}.`,
  }
}

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ e?: string; res?: string }> }) {
  const a = await load((await params).slug)
  if (!a) notFound()
  const { e, res } = await searchParams
  const rate = res === '70' ? 70 : res === '50' ? 50 : res === '0' ? 0 : null
  return (
    <>
      <section className="hero">
        <div className="wrap narrow">
          <p style={{ fontWeight: 700, opacity: 1, marginBottom: 6 }}>{a.company_name}{a.city ? ` · ${a.city}` : ''}</p>
          <h1>Une salle de bain sûre et adaptée, financée jusqu’à 70 % par MaPrimeAdapt’</h1>
          <p>{a.intro || 'Douche de plain-pied, barres d’appui, WC surélevé : nous adaptons votre salle de bain pour rester chez vous en sécurité.'}</p>
          {a.service_area && <p className="small">Zone d’intervention : {a.service_area}</p>}
        </div>
      </section>
      <main className="wrap narrow" id="resultat" style={{ scrollMarginTop: 10 }}>
        <Flash e={e} />
        {rate === null ? (
          <>
            <h2 style={{ marginTop: 8 }}>Estimez votre aide en 2 minutes</h2>
            <Simulator slug={a.slug} action={submitSimulation} />
          </>
        ) : (
          <div className="card" role="status">
            {rate > 0 ? (
              <>
                <span className="badge ok">Bonne nouvelle</span>
                <p style={{ margin: '12px 0 4px' }}>D’après vos réponses, MaPrimeAdapt’ pourrait financer</p>
                <p className="result-amount">{rate} % de vos travaux</p>
                <p>soit jusqu’à <b>{((PLAFOND_TRAVAUX_HT * rate) / 100).toLocaleString('fr-FR')} €</b> d’aide (travaux plafonnés à {PLAFOND_TRAVAUX_HT.toLocaleString('fr-FR')} € HT).</p>
              </>
            ) : (
              <>
                <span className="badge warn">Résultat</span>
                <p style={{ marginTop: 12 }}>D’après vos réponses, vous ne semblez pas remplir les conditions de MaPrimeAdapt’. D’autres aides existent parfois (caisse de retraite, collectivités) : nous en parlerons ensemble.</p>
              </>
            )}
            <div className="alert info"><b>{a.company_name}</b> vous recontacte très vite pour un devis gratuit. Votre résultat vous a aussi été envoyé par e-mail.</div>
            {a.phone && <a className="btn big" href={`tel:${a.phone.replace(/[^\d+]/g, '')}`}>Appeler le {a.phone}</a>}
          </div>
        )}
        <p className="muted small">Simulation indicative, calculée avec les barèmes {BAREME_YEAR} de l’Anah. Seule l’Anah décide de l’attribution et du montant de l’aide, après dépôt du dossier par un assistant à maîtrise d’ouvrage (AMO).</p>
      </main>
      <SiteFooter />
    </>
  )
}
