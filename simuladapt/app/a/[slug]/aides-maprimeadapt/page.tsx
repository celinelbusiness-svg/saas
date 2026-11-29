import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { BAREME_YEAR, PLAFOND_TRAVAUX_HT, PLAFONDS } from '@/lib/baremes'
import { loadSite, pageMeta, placeName, siteBase, telHref } from '@/lib/site'
import { submitSimulation } from '@/app/public-actions'
import { Simulator } from '@/components/simulator'
import { Breadcrumb, Faq } from '@/components/site'
import { Flash } from '@/components/ui'

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ e?: string; res?: string }> }
const eur = (n: number) => `${n.toLocaleString('fr-FR')} €`

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await loadSite((await params).slug)
  if (!s) return {}
  const place = placeName(s)
  return pageMeta(s, '/aides-maprimeadapt', `MaPrimeAdapt’ ${BAREME_YEAR} : simulateur et conditions${place ? ` à ${place}` : ''} | ${s.company_name}`,
    `Simulez gratuitement votre aide MaPrimeAdapt’ ${BAREME_YEAR} : 50 % ou 70 % de vos travaux de salle de bain adaptée. Conditions d’âge, plafonds de revenus et démarches expliqués simplement.`)
}

export default async function Page({ params, searchParams }: P) {
  const { slug } = await params
  const s = await loadSite(slug)
  if (!s) notFound()
  const base = await siteBase(slug)
  const { e, res } = await searchParams
  const rate = res === '70' ? 70 : res === '50' ? 50 : res === '0' ? 0 : null
  const idf = /^(75|77|78|91|92|93|94|95)/.test(s.postal_code)
  const g = idf ? PLAFONDS.idf : PLAFONDS.autres
  return (
    <main className="wrap site-main">
      <Breadcrumb s={s} base={base} items={[{ name: 'Aides MaPrimeAdapt’', path: '/aides-maprimeadapt' }]} />
      <h1>MaPrimeAdapt’ {BAREME_YEAR} : jusqu’à 70 % de votre salle de bain adaptée</h1>
      <p className="lead">MaPrimeAdapt’ est l’aide de l’Anah pour adapter son logement à l’âge ou au handicap. Faites la simulation : vous saurez en 2 minutes si vous y avez droit.</p>

      <div id="simulateur" className="narrow" style={{ margin: '0 auto', scrollMarginTop: 80 }}>
        <Flash e={e} />
        {rate === null ? (
          <Simulator slug={s.slug} action={submitSimulation} />
        ) : (
          <div className="card" role="status">
            {rate > 0 ? (
              <>
                <span className="badge ok">Bonne nouvelle</span>
                <p style={{ margin: '12px 0 4px' }}>D’après vos réponses, MaPrimeAdapt’ pourrait financer</p>
                <p className="result-amount">{rate} % de vos travaux</p>
                <p>soit jusqu’à <b>{eur((PLAFOND_TRAVAUX_HT * rate) / 100)}</b> d’aide (travaux plafonnés à {eur(PLAFOND_TRAVAUX_HT)} HT).</p>
              </>
            ) : (
              <>
                <span className="badge warn">Résultat</span>
                <p style={{ marginTop: 12 }}>D’après vos réponses, vous ne semblez pas remplir les conditions de MaPrimeAdapt’. D’autres aides existent parfois (caisse de retraite, collectivités) : nous en parlerons ensemble.</p>
              </>
            )}
            <div className="alert info"><b>{s.company_name}</b> vous recontacte très vite pour un devis gratuit. Votre résultat vous a aussi été envoyé par e-mail.</div>
            {s.phone && <a className="btn big" href={telHref(s.phone)}>Appeler le {s.phone}</a>}
          </div>
        )}
        <p className="muted small">Simulation indicative, calculée avec les barèmes {BAREME_YEAR} de l’Anah. Seule l’Anah décide de l’attribution et du montant de l’aide.</p>
      </div>

      <section>
        <h2>Qui a droit à MaPrimeAdapt’ ?</h2>
        <ul className="ticks dark">
          <li>Les personnes de <b>70 ans et plus</b>, sans condition d’autonomie.</li>
          <li>Les personnes de <b>60 à 69 ans</b> en perte d’autonomie (GIR 1 à 6).</li>
          <li>Les personnes en <b>situation de handicap</b> : taux d’incapacité d’au moins 50 % ou bénéficiaires de la PCH.</li>
          <li>Propriétaires occupants ou locataires du parc privé, pour leur <b>résidence principale</b>.</li>
        </ul>
      </section>

      <section>
        <h2>Plafonds de revenus {BAREME_YEAR}{idf ? ' en Île-de-France' : ''}</h2>
        <p>Le revenu pris en compte est le revenu fiscal de référence du foyer, indiqué sur votre avis d’impôt.</p>
        <div className="scroll-x">
          <table className="doc-table">
            <thead><tr><th>Personnes dans le foyer</th><th className="num">Aide de 70 % jusqu’à</th><th className="num">Aide de 50 % jusqu’à</th></tr></thead>
            <tbody>
              {g.tresModeste.map((v, i) => <tr key={i}><td>{i + 1}</td><td className="num">{eur(v)}</td><td className="num">{eur(g.modeste[i])}</td></tr>)}
              <tr><td>Par personne en plus</td><td className="num">+ {eur(g.extraTresModeste)}</td><td className="num">+ {eur(g.extraModeste)}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="muted small">Source : plafonds de ressources de l’Anah au 1er janvier {BAREME_YEAR}.</p>
      </section>

      <section>
        <h2>Les démarches, étape par étape</h2>
        <ol className="steps-list">
          <li><b>Simulation et devis.</b> Vous vérifiez vos droits ci-dessus, puis nous établissons un devis gratuit après visite.</li>
          <li><b>Accompagnement par un AMO.</b> L’assistant à maîtrise d’ouvrage est obligatoire : il réalise le diagnostic de votre logement et dépose le dossier. Pour en trouver un : France Rénov’ au 0 808 800 700.</li>
          <li><b>Accord de l’Anah.</b> N’engagez pas les travaux avant le dépôt du dossier.</li>
          <li><b>Travaux, puis versement.</b> L’aide est versée par l’Anah après les travaux, sur présentation de la facture. Une avance peut être accordée aux ménages très modestes.</li>
        </ol>
      </section>
      <Faq s={s} place={placeName(s)} />
    </main>
  )
}
