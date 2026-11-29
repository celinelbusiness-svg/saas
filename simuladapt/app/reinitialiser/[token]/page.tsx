import { resetPassword } from '@/app/auth-actions'
import { Field, Flash, PublicShell } from '@/components/ui'

export const metadata = { title: 'Nouveau mot de passe' }

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const { token } = await params
  const { e } = await searchParams
  return (
    <PublicShell>
      <h1>Nouveau mot de passe</h1>
      <Flash e={e} />
      <form action={resetPassword} className="card">
        <input type="hidden" name="token" value={token.slice(0, 100)} />
        <Field label="Nouveau mot de passe" hint="10 caractères minimum" name="password" type="password" autoComplete="new-password" required minLength={10} />
        <button className="btn big">Enregistrer</button>
      </form>
    </PublicShell>
  )
}
