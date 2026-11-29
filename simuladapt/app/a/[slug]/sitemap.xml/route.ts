import { loadSite, siteUrl } from '@/lib/site'
import { zonesOf } from '@/lib/zones'

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const s = await loadSite((await params).slug)
  if (!s) return new Response('Introuvable', { status: 404 })
  const paths = ['', '/salle-de-bain-senior', '/remplacement-baignoire-douche', '/aides-maprimeadapt', '/contact', ...zonesOf(s.zones).map((z) => `/salle-de-bain-senior/${z.slug}`)]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${siteUrl(s, p)}</loc><changefreq>monthly</changefreq><priority>${p === '' ? '1.0' : '0.8'}</priority></url>`).join('\n')}
</urlset>`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
