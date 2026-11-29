import { saveProfile } from '@/app/app/actions'
import type { Artisan } from '@/lib/types'
import { Field } from './ui'

export function CompanyForm({ a, back }: { a: Artisan; back: 'bienvenue' | 'reglages' }) {
  return (
    <form action={saveProfile} className="card">
      <input type="hidden" name="back" value={back} />
      <h2>Votre entreprise</h2>
      <p className="muted small">Ces informations apparaissent sur vos devis et factures. Vous ne les saisissez qu’une fois.</p>
      <div className="grid2">
        <Field label="Nom de l’entreprise" name="company_name" defaultValue={a.company_name} required maxLength={100} />
        <Field label="Votre prénom et nom" name="contact_name" defaultValue={a.contact_name} autoComplete="name" maxLength={80} />
        <Field label="Téléphone" name="phone" type="tel" defaultValue={a.phone} autoComplete="tel" maxLength={30} />
        <Field label="SIRET" hint="14 chiffres" name="siret" defaultValue={a.siret} inputMode="numeric" required maxLength={20} />
      </div>
      <Field label="Adresse" name="address" defaultValue={a.address} autoComplete="street-address" required />
      <div className="grid2">
        <Field label="Code postal" name="postal_code" defaultValue={a.postal_code} inputMode="numeric" autoComplete="postal-code" required maxLength={10} />
        <Field label="Ville" name="city" defaultValue={a.city} autoComplete="address-level2" required maxLength={80} />
      </div>
      <details open={back === 'reglages'}>
        <summary>Informations complémentaires (facultatif pour démarrer)</summary>
        <div style={{ marginTop: 10 }}>
          <Field label="Forme juridique" hint="Ex. : EI, ou SARL au capital de 5 000 € — RCS Lyon" name="legal_form" defaultValue={a.legal_form} maxLength={120} />
          <label className="check">
            <input type="checkbox" name="vat_exempt" defaultChecked={a.vat_exempt} />
            <span>Je ne facture pas la TVA (micro-entreprise en franchise de TVA)</span>
          </label>
          <Field label="N° de TVA intracommunautaire" name="vat_number" defaultValue={a.vat_number} maxLength={20} />
          <Field label="Assurance décennale" hint="Assureur, n° de contrat et zone couverte — mention obligatoire sur les devis" name="insurance" defaultValue={a.insurance} maxLength={400} />
          <Field label="IBAN" hint="Affiché sur les factures pour les virements" name="iban" defaultValue={a.iban} maxLength={40} />
        </div>
      </details>
      <h2 style={{ marginTop: 18 }}>Votre AMO habituel</h2>
      <p className="muted small">L’assistant à maîtrise d’ouvrage qui monte les dossiers MaPrimeAdapt’. Il sera proposé par défaut sur vos nouveaux dossiers. Il recevra les devis et les relances par e-mail — il n’a aucun compte à créer.</p>
      <div className="grid2">
        <Field label="Nom de l’AMO (facultatif)" name="default_amo_name" defaultValue={a.default_amo_name} maxLength={100} />
        <Field label="E-mail de l’AMO (facultatif)" name="default_amo_email" type="email" defaultValue={a.default_amo_email} />
      </div>
      <button className="btn big">{back === 'bienvenue' ? 'C’est parti' : 'Enregistrer'}</button>
    </form>
  )
}
