import { PublicShell } from '@/components/ui'

export const metadata = { title: 'Mentions légales et conditions' }

// MODÈLE À COMPLÉTER avec les informations de l'éditeur avant la mise en ligne.
export default function Page() {
  return (
    <PublicShell narrow={false}>
      <div className="card">
        <h1>Mentions légales et conditions d’utilisation</h1>
        <div className="alert warn">Modèle à compléter : remplacez les mentions entre crochets avant la mise en ligne.</div>
        <h2>Éditeur</h2>
        <p>[Nom / raison sociale], [forme juridique], [adresse], SIRET [numéro]. Contact : [e-mail]. Directrice de la publication : [nom].</p>
        <h2>Hébergement</h2>
        <p>[Nom et adresse de l’hébergeur de l’application et de la base de données].</p>
        <h2>Le service</h2>
        <p>SimulAdapt fournit aux artisans un simulateur d’aides, un outil de devis et de factures, et des relances automatiques par e-mail. L’artisan reste seul responsable du contenu de ses devis et factures, de ses prix, de ses taux de TVA et de ses obligations comptables et fiscales.</p>
        <h2>Simulateur d’aides</h2>
        <p>Les résultats du simulateur sont des estimations indicatives calculées à partir des barèmes publics de l’Anah. Ils ne constituent ni une décision ni un engagement : seule l’Anah décide de l’attribution et du montant de MaPrimeAdapt’, après dépôt du dossier par un assistant à maîtrise d’ouvrage (AMO).</p>
        <h2>Responsabilité</h2>
        <p>Le service est fourni avec soin mais sans garantie de disponibilité continue. L’éditeur ne peut être tenu responsable d’une décision de l’Anah, d’un retard de paiement ou d’un e-mail non reçu par son destinataire.</p>
      </div>
    </PublicShell>
  )
}
