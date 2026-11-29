import { sql } from '@/lib/db'
import { normalize } from '@/lib/documents'
import { renderPdf } from '@/lib/pdf'
import type { Doc } from '@/lib/types'

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return new Response('Introuvable', { status: 404 })
  const rows = await sql<Doc[]>`select * from documents where public_token = ${token} and status <> 'brouillon' and snapshot is not null`
  if (!rows[0]) return new Response('Introuvable', { status: 404 })
  const doc = normalize(rows[0])
  const pdf = await renderPdf(doc, doc.snapshot!)
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${doc.type}-${doc.number}.pdf"`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}
