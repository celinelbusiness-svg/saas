import Link from 'next/link'
import { SiteFooter } from '@/components/ui'

export default function Home() {
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <span className="logo">SimulAdapt</span>
          <nav className="nav">
            <Link href="/connexion">Se connecter</Link>
          </nav>
        </div>
      </header>
      <section className="hero">
        <div className="wrap">
          <h1>Salles de bain seniors et PMR : l’administratif se fait tout seul.</h1>
          <p>Vos clients simulent leur aide MaPrimeAdapt’, vous envoyez le devis en 2 minutes, et les relances — clients comme AMO — partent sans vous.</p>
          <Link className="btn" href="/inscription">Créer mon compte artisan</Link>
        </div>
      </section>
      <main className="wrap">
        <div className="features" style={{ marginTop: 20 }}>
          <div className="card">
            <h2>1. Des demandes déjà qualifiées</h2>
            <p className="muted">Votre page avec simulateur d’aides. Le client répond à 6 questions, vous recevez sa fiche avec son taux d’aide estimé.</p>
          </div>
          <div className="card">
            <h2>2. Devis et factures en 3 clics</h2>
            <p className="muted">Vos prestations sont déjà prêtes. Le client accepte le devis en ligne. La facture se crée depuis le devis.</p>
          </div>
          <div className="card">
            <h2>3. Les relances partent seules</h2>
            <p className="muted">Devis sans réponse, facture en retard, AMO qui tarde : le robot relance par e-mail. L’AMO répond d’un clic, sans compte.</p>
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <h2>Prêt en 5 minutes, depuis votre téléphone</h2>
          <Link className="btn" href="/inscription">Commencer</Link>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
