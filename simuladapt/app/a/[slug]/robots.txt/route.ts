import { loadSite, siteUrl } from '@/lib/site'

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const s = await loadSite((await params).slug)
  if (!s) return new Response('Introuvable', { status: 404 })
  return new Response(`User-agent: *\nAllow: /\nDisallow: /d/\nDisallow: /amo/\n\nSitemap: ${siteUrl(s, '/sitemap.xml')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  })
}
