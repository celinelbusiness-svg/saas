import { PublicShell } from '@/components/ui'

export const metadata = { title: 'Confidentialité' }

// MODÈLE À COMPLÉTER et à faire relire avant la mise en ligne.
export default function Page() {
  return (
    <PublicShell narrow={false}>
      <div className="card">
        <h1>Politique de confidentialité</h1>
        <div className="alert warn">Modèle à compléter : remplacez les mentions entre crochets avant la mise en ligne.</div>
        <h2>Qui est responsable de vos données ?</h2>
        <p>Lorsque vous remplissez le simulateur d’un artisan, cet artisan est responsable du traitement de vos données ; SimulAdapt ([raison sociale]) agit comme sous-traitant technique. Pour les comptes artisans, SimulAdapt est responsable du traitement.</p>
        <h2>Quelles données, pour quoi faire ?</h2>
        <p>Simulateur : vos coordonnées, votre code postal, la taille de votre foyer et le résultat de la simulation (tranche d’âge, catégorie de revenus, éligibilité). <strong>Votre revenu exact et le détail de votre situation de santé ne sont pas conservés.</strong> Ces données servent uniquement à ce que l’artisan vous recontacte et prépare votre devis. Elles sont traitées avec votre consentement, que vous pouvez retirer à tout moment.</p>
        <p>Devis et factures : les informations nécessaires à leur établissement, conservées pendant la durée légale (10 ans pour les factures).</p>
        <h2>Qui y a accès ?</h2>
        <p>L’artisan que vous avez contacté et, si vous êtes accompagné, votre assistant à maîtrise d’ouvrage (AMO), qui reçoit le devis et la facture. Nos prestataires techniques (hébergement, envoi d’e-mails) : [liste]. Aucune donnée n’est vendue ni utilisée à des fins publicitaires. Aucun cookie publicitaire ni traceur n’est utilisé ; un seul cookie technique sert à la connexion des artisans.</p>
        <h2>Durée de conservation</h2>
        <p>Demandes sans suite : 3 ans maximum après le dernier contact. Devis et factures : durée légale.</p>
        <h2>Vos droits</h2>
        <p>Vous pouvez demander l’accès, la rectification ou la suppression de vos données auprès de l’artisan concerné ou à [e-mail de contact]. Vous pouvez aussi saisir la CNIL (cnil.fr).</p>
      </div>
    </PublicShell>
  )
}
