import Link from 'next/link'
import { requireArtisan } from '@/lib/auth'
import { Field, Flash } from '@/components/ui'
import { createDossier } from '../../actions'

export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const a = await requireArtisan()
  const { e } = await searchParams
  return (
    <div className="narrow" style={{ margin: '0 auto' }}>
      <p><Link href="/app">← Retour</Link></p>
      <h1>Nouveau dossier</h1>
      <p className="muted">Seul le nom est obligatoire. Le reste peut attendre.</p>
      <Flash e={e} />
      <form action={createDossier} className="card">
        <div className="grid2">
          <Field label="Prénom" name="first_name" maxLength={80} />
          <Field label="Nom" name="last_name" required maxLength={80} />
        </div>
        <Field label="E-mail du client" hint="Pour lui envoyer le devis et les relances automatiques" name="email" type="email" />
        <Field label="Téléphone" name="phone" type="tel" maxLength={30} />
        <Field label="Adresse du chantier" name="address" />
        <div className="grid2">
          <Field label="Code postal" name="postal_code" inputMode="numeric" maxLength={10} />
          <Field label="Ville" name="city" maxLength={80} />
        </div>
        <Field label="Projet" hint="Ex. : remplacer la baignoire par une douche" name="project" maxLength={1000} />
        <label className="check" style={{ marginTop: 8 }}>
          <input type="checkbox" name="no_aid" />
          <span><b>Chantier sans aide</b><br /><span className="muted small">Cochez si le client ne demande pas MaPrimeAdapt’ : pas d’AMO, et l’acompte est possible tout de suite.</span></span>
        </label>
        <h2 style={{ marginTop: 8 }}>AMO du dossier</h2>
        <p className="muted small">À laisser vide pour un chantier sans aide.</p>
        <div className="grid2">
          <Field label="Nom de l’AMO" name="amo_name" defaultValue={a.default_amo_name} maxLength={100} />
          <Field label="E-mail de l’AMO" name="amo_email" type="email" defaultValue={a.default_amo_email} />
        </div>
        <button className="btn big">Créer le dossier</button>
      </form>
    </div>
  )
}
