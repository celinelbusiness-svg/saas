'use client'

import { useRef, useState } from 'react'

const STEPS = 5

function Radio({ name, value, children }: { name: string; value: string; children: React.ReactNode }) {
  return (
    <label className="choice">
      <input type="radio" name={name} value={value} required />
      <span>{children}</span>
    </label>
  )
}

/** Simulateur en 5 étapes. Tout est vérifié de nouveau côté serveur. */
export function Simulator({ slug, action }: { slug: string; action: (f: FormData) => void }) {
  const [step, setStep] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const next = () => {
    const current = form.current?.querySelector<HTMLFieldSetElement>(`[data-step="${step}"]`)
    const fields = current ? Array.from(current.querySelectorAll<HTMLInputElement>('input, select')) : []
    for (const el of fields) if (!el.reportValidity()) return
    setStep((s) => Math.min(STEPS - 1, s + 1))
    form.current?.scrollIntoView({ block: 'start' })
  }
  const shown = (n: number) => ({ hidden: step !== n, 'data-step': n, style: { border: 0, padding: 0, margin: 0 } as const })
  return (
    <form ref={form} action={action} className="card" style={{ scrollMarginTop: 70 }}>
      <input type="hidden" name="slug" value={slug} />
      <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS} aria-valuenow={step + 1} aria-label={`Étape ${step + 1} sur ${STEPS}`}>
        <i style={{ width: `${((step + 1) / STEPS) * 100}%` }} />
      </div>

      <fieldset {...shown(0)}>
        <legend><h2>Qui va utiliser la salle de bain adaptée ?</h2></legend>
        <div className="choices">
          <Radio name="profile" value="age70">Une personne de 70 ans ou plus</Radio>
          <Radio name="profile" value="age60_autonomie">Une personne de 60 à 69 ans en perte d’autonomie (GIR)</Radio>
          <Radio name="profile" value="handicap">Une personne en situation de handicap (taux d’incapacité de 50 % ou plus, ou PCH)</Radio>
          <Radio name="profile" value="aucun">Aucune de ces situations</Radio>
        </div>
      </fieldset>

      <fieldset {...shown(1)}>
        <legend><h2>Votre logement</h2></legend>
        <div className="choices">
          <Radio name="occupancy" value="proprietaire">Je suis propriétaire et j’y habite</Radio>
          <Radio name="occupancy" value="locataire_prive">Je suis locataire (bailleur privé)</Radio>
          <Radio name="occupancy" value="autre">Autre situation (logement social, résidence secondaire…)</Radio>
        </div>
        <p style={{ fontWeight: 600, margin: '16px 0 8px' }}>Est-ce votre résidence principale ?</p>
        <div className="choices" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <Radio name="main" value="oui">Oui</Radio>
          <Radio name="main" value="non">Non</Radio>
        </div>
      </fieldset>

      <fieldset {...shown(2)}>
        <legend><h2>Votre foyer</h2></legend>
        <div className="field">
          <label htmlFor="persons">Nombre de personnes dans le foyer</label>
          <input id="persons" name="persons" type="number" min={1} max={15} defaultValue={1} required inputMode="numeric" />
        </div>
        <div className="field">
          <label htmlFor="postal_code">Code postal du logement</label>
          <input id="postal_code" name="postal_code" type="text" pattern="[0-9]{5}" maxLength={5} required inputMode="numeric" autoComplete="postal-code" />
        </div>
        <div className="field">
          <label htmlFor="rfr">Revenu fiscal de référence du foyer (€)<span className="hint">Il figure sur la première page de votre dernier avis d’impôt. Il sert au calcul et n’est pas conservé.</span></label>
          <input id="rfr" name="rfr" type="text" pattern="[0-9 ]{1,9}" required inputMode="numeric" />
        </div>
      </fieldset>

      <fieldset {...shown(3)}>
        <legend><h2>Votre projet</h2></legend>
        <p className="muted small">Cochez ce qui vous intéresse (facultatif).</p>
        <div className="choices">
          {['Remplacer la baignoire par une douche', 'Installer des barres d’appui ou un siège de douche', 'WC surélevé', 'Lavabo adapté', 'Élargir une porte', 'Autre adaptation'].map((v) => (
            <label key={v} className="choice">
              <input type="checkbox" name="project" value={v} />
              <span>{v}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset {...shown(4)}>
        <legend><h2>Où envoyer votre résultat ?</h2></legend>
        <div className="grid2">
          <div className="field"><label htmlFor="first_name">Prénom</label><input id="first_name" name="first_name" type="text" maxLength={80} autoComplete="given-name" /></div>
          <div className="field"><label htmlFor="last_name">Nom</label><input id="last_name" name="last_name" type="text" maxLength={80} required autoComplete="family-name" /></div>
        </div>
        <div className="field"><label htmlFor="email">E-mail</label><input id="email" name="email" type="email" maxLength={200} required autoComplete="email" /></div>
        <div className="grid2">
          <div className="field"><label htmlFor="phone">Téléphone</label><input id="phone" name="phone" type="tel" maxLength={30} autoComplete="tel" /></div>
          <div className="field"><label htmlFor="city">Ville</label><input id="city" name="city" type="text" maxLength={80} autoComplete="address-level2" /></div>
        </div>
        <div className="hp" aria-hidden="true"><label htmlFor="site">Ne pas remplir</label><input id="site" name="site" type="text" tabIndex={-1} autoComplete="off" /></div>
        <label className="check">
          <input type="checkbox" name="consent" required />
          <span className="small">J’accepte que mes réponses, y compris celles relatives à ma situation d’autonomie ou de handicap, soient utilisées pour estimer mon aide et transmises à cet artisan afin qu’il me recontacte. <a href="/confidentialite" target="_blank">En savoir plus</a></span>
        </label>
      </fieldset>

      <div className="row" style={{ marginTop: 18 }}>
        {step > 0 && <button type="button" className="btn quiet" onClick={() => setStep((s) => s - 1)}>← Retour</button>}
        {step < STEPS - 1 ? (
          <button type="button" className="btn grow" onClick={next}>Continuer</button>
        ) : (
          <button className="btn grow">Voir mon résultat</button>
        )}
      </div>
    </form>
  )
}
