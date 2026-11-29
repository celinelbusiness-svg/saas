import Link from 'next/link'
import { PublicShell } from '@/components/ui'

export default function NotFound() {
  return (
    <PublicShell>
      <h1>Page introuvable</h1>
      <p className="muted">Ce lien n’existe pas ou n’est plus valable.</p>
      <Link className="btn" href="/">Retour à l’accueil</Link>
    </PublicShell>
  )
}
