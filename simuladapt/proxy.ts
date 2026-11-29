import { NextResponse, type NextRequest } from 'next/server'
import { sql } from '@/lib/db'

// Nom de domaine d'un artisan -> son site. Ex. : salle-de-bain-senior-17.fr/contact affiche /a/<slug>/contact.
const cache = new Map<string, { slug: string | null; at: number }>()
const TTL = 60_000
const PLATFORM_ONLY = /^\/(app|admin|connexion|inscription|mot-de-passe-oublie|reinitialiser|a)(\/|$)/
const SHARED = /^\/(d|amo|img|api|mentions-legales|confidentialite)(\/|$)/

async function slugFor(host: string): Promise<string | null> {
  const hit = cache.get(host)
  if (hit && Date.now() - hit.at < TTL) return hit.slug
  let slug: string | null = null
  try {
    const rows = await sql<{ slug: string }[]>`select slug from artisans where site_domain = ${host} and active`
    slug = rows[0]?.slug ?? null
  } catch {
    return hit?.slug ?? null
  }
  if (cache.size > 2000) cache.clear()
  cache.set(host, { slug, at: Date.now() })
  return slug
}

export async function proxy(req: NextRequest) {
  // L'en-tête interne ne doit jamais pouvoir être fourni par un visiteur.
  const headers = new Headers(req.headers)
  headers.delete('x-site-domain')
  const host = (req.headers.get('host') ?? '').toLowerCase().replace(/:\d+$/, '').replace(/^www\./, '')
  const platform = new URL(process.env.APP_URL ?? 'http://localhost:3000').hostname.toLowerCase().replace(/^www\./, '')
  if (!host || host === platform || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.vercel.app')) return NextResponse.next({ request: { headers } })

  const slug = await slugFor(host)
  const { pathname, search } = req.nextUrl
  if (!slug) return NextResponse.redirect(new URL(pathname + search, process.env.APP_URL ?? req.url))
  if (PLATFORM_ONLY.test(pathname)) return NextResponse.redirect(new URL(pathname + search, process.env.APP_URL ?? req.url))
  if (SHARED.test(pathname)) return NextResponse.next({ request: { headers } })
  headers.set('x-site-domain', host)
  const url = req.nextUrl.clone()
  url.pathname = `/a/${slug}${pathname === '/' ? '' : pathname}`
  return NextResponse.rewrite(url, { request: { headers } })
}

export const config = { matcher: ['/((?!_next/|favicon.ico).*)'] }
