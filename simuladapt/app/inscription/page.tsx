import Link from 'next/link'
import { redirect } from 'next/navigation'
import { signup } from '@/app/auth-actions'
import { getArtisan } from '@/lib/auth'
import { Field, Flash, PublicShell } from '@/components/ui'

export const metadata = { title: 'Créer mon compte' }

export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  if (await getArtisan()) redirect('/app')
  const { e } = await searchParams
  return (
    <PublicShell>
      <h1>Créer mon compte artisan</h1>
      <p className="muted">3 informations, et c’est parti.</p>
      <Flash e={e} />
      <form action={signup} className="card">
        <Field label="Nom de votre entreprise" name="company_name" autoComplete="organization" required maxLength={100} />
        <Field label="Votre e-mail" name="email" type="email" autoComplete="email" required />
        <Field label="Choisissez un mot de passe" hint="10 caractères minimum" name="password" type="password" autoComplete="new-password" required minLength={10} />
        {(process.env.SIGNUP_CODE || process.env.ADMIN_SIGNUP_CODE) && <Field label="Code d’invitation" name="code" required={Boolean(process.env.SIGNUP_CODE)} />}
        <div className="hp" aria-hidden="true">
          <label htmlFor="site">Ne pas remplir</label>
          <input id="site" name="site" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <label className="check">
          <input type="checkbox" name="cgu" required />
          <span>J’accepte les <Link href="/mentions-legales" target="_blank">conditions d’utilisation</Link> et la <Link href="/confidentialite" target="_blank">politique de confidentialité</Link>.</span>
        </label>
        <button className="btn big">Créer mon compte</button>
      </form>
      <p>Déjà inscrit ? <Link href="/connexion">Se connecter</Link></p>
    </PublicShell>
  )
}
