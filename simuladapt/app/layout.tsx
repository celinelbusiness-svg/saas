import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'SimulAdapt — devis, factures et relances automatiques pour artisans PMR', template: '%s · SimulAdapt' },
  description: "Simulateur MaPrimeAdapt', devis et factures en 2 minutes, relances automatiques des clients et de l'AMO. Pensé pour les artisans qui détestent l'administratif.",
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0f766e' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  )
}
