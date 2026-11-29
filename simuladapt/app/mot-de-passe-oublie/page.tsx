import Link from 'next/link'
import { forgotPassword } from '@/app/auth-actions'
import { Field, Flash, PublicShell } from '@/components/ui'

export const metadata = { title: 'Mot de passe oublié' }

export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { e, ok } = await searchParams
  return (
    <PublicShell>
      <h1>Mot de passe oublié</h1>
      <Flash e={e} />
      {ok ? (
        <div className="alert ok" role="status">Si un compte existe avec cet e-mail, un lien vient de vous être envoyé. Pensez à regarder dans les courriers indésirables.</div>
      ) : (
        <form action={forgotPassword} className="card">
          <Field label="Votre e-mail" name="email" type="email" autoComplete="email" required />
          <button className="btn big">Recevoir un lien</button>
        </form>
      )}
      <p><Link href="/connexion">Retour à la connexion</Link></p>
    </PublicShell>
  )
}
