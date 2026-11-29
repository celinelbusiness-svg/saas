import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { loadSite, siteBase } from '@/lib/site'
import { SiteShell } from '@/components/site'

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const s = await loadSite(slug)
  if (!s) notFound()
  return <SiteShell s={s} base={await siteBase(slug)}>{children}</SiteShell>
}
