import Link from 'next/link'
import { redirect } from 'next/navigation'
import { login } from '@/app/auth-actions'
import { getArtisan } from '@/lib/auth'
import { Field, Flash, PublicShell } from '@/components/ui'

export const metadata = { title: 'Connexion' }

export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  if (await getArtisan()) redirect('/app')
  const { e, ok } = await searchParams
  return (
    <PublicShell>
      <h1>Connexion</h1>
      <Flash e={e} ok={ok} />
      <form action={login} className="card">
        <Field label="E-mail" name="email" type="email" autoComplete="email" required />
        <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" required />
        <button className="btn big">Me connecter</button>
        <p className="small" style={{ marginTop: 14 }}>
          <Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
        </p>
      </form>
      <p>Pas encore de compte ? <Link href="/inscription">Créer mon compte</Link></p>
    </PublicShell>
  )
}
