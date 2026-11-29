import type { ReactNode } from 'react'
import Link from 'next/link'

const MESSAGES: Record<string, string> = {
  identifiants: 'E-mail ou mot de passe incorrect.',
  trop: 'Trop de tentatives. Réessayez dans quelques minutes.',
  champs: 'Vérifiez les informations saisies.',
  mdp: 'Le mot de passe doit contenir au moins 10 caractères.',
  existe: 'Un compte existe déjà avec cet e-mail. Connectez-vous.',
  code: "Le code d'invitation n'est pas correct.",
  cgu: "Merci d'accepter les conditions pour créer votre compte.",
  robot: "Impossible d'envoyer le formulaire. Réessayez.",
  lien: 'Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.',
  vide: 'Ajoutez au moins une ligne avant de continuer.',
  lignes: 'Une ligne est incomplète (désignation, quantité ou prix).',
  introuvable: 'Action impossible sur ce document.',
  email: "Cette adresse e-mail n'est pas valide.",
  nom: 'Le nom du client est obligatoire.',
  consent: 'Merci de cocher la case de consentement pour recevoir votre résultat.',
  acompte: 'Dossier MaPrimeAdapt’ : pas d’acompte avant l’accord de l’Anah. Vous pourrez en demander un dès que l’AMO aura confirmé l’accord.',
  photo: 'Photo refusée. Choisissez une photo depuis votre téléphone ou votre ordinateur.',
  photos_max: '12 photos maximum. Retirez-en une pour en ajouter une nouvelle.',
  domaine: 'Nom de domaine invalide ou déjà utilisé.',
  profil: 'Complétez les informations de votre entreprise (SIRET, adresse) avant d’envoyer un document : elles sont obligatoires sur les devis et factures.',
}

const OKS: Record<string, string> = {
  mdp: 'Mot de passe modifié. Vous pouvez vous connecter.',
  enregistre: 'Enregistré.',
  envoye: 'Envoyé ! Les relances partiront toutes seules.',
  paye: 'Facture marquée payée.',
  amo: "Pièces transmises à l'AMO.",
  annule: 'Facture annulée par un avoir.',
  cree: 'Dossier créé.',
}

export function Flash({ e, ok }: { e?: string; ok?: string }) {
  return (
    <>
      {e && MESSAGES[e] && <div className="alert error" role="alert">{MESSAGES[e]}</div>}
      {ok && OKS[ok] && <div className="alert ok" role="status">{OKS[ok]}</div>}
    </>
  )
}

export function PublicShell({ children, narrow = true }: { children: ReactNode; narrow?: boolean }) {
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/" className="logo">SimulAdapt</Link>
        </div>
      </header>
      <main className={`wrap ${narrow ? 'narrow' : ''}`}>{children}</main>
      <SiteFooter />
    </>
  )
}

export function SiteFooter() {
  return (
    <footer className="site">
      SimulAdapt · <Link href="/mentions-legales">Mentions légales</Link> · <Link href="/confidentialite">Confidentialité</Link>
    </footer>
  )
}

export function Field(props: {
  label: string; name: string; type?: string; defaultValue?: string | number; hint?: string; required?: boolean
  autoComplete?: string; maxLength?: number; inputMode?: 'text' | 'numeric' | 'tel' | 'email' | 'decimal'; placeholder?: string; minLength?: number
}) {
  const { label, hint, ...rest } = props
  return (
    <div className="field">
      <label htmlFor={props.name}>
        {label}
        {hint && <span className="hint">{hint}</span>}
      </label>
      <input id={props.name} type={props.type ?? 'text'} maxLength={props.maxLength ?? 200} {...rest} />
    </div>
  )
}

export const dateFr = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Paris' }) : ''

export const dateTimeFr = (d: Date | string) =>
  new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })
