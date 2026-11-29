import type { ReactNode } from 'react'
import Link from 'next/link'
import { requireArtisan } from '@/lib/auth'
import { logout } from '@/app/auth-actions'

export const metadata = { title: 'Mon espace' }

export default async function AppLayout({ children }: { children: ReactNode }) {
  await requireArtisan()
  return (
    <>
      <header className="topbar noprint">
        <div className="wrap">
          <Link href="/app" className="logo">SimulAdapt</Link>
          <nav className="nav" aria-label="Menu">
            <Link href="/app">Accueil</Link>
            <Link href="/app/reglages">Réglages</Link>
            <form action={logout}>
              <button>Quitter</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="wrap">{children}</main>
    </>
  )
}
