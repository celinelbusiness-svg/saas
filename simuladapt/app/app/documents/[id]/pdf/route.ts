import { getArtisan, isUuid } from '@/lib/auth'
import { buildSnapshot, getDoc, getDossier } from '@/lib/documents'
import { renderPdf } from '@/lib/pdf'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await getArtisan()
  if (!a) return new Response('Non connecté', { status: 401 })
  const { id } = await params
  if (!isUuid(id)) return new Response('Introuvable', { status: 404 })
  const doc = await getDoc(a.id, id)
  if (!doc) return new Response('Introuvable', { status: 404 })
  const d = await getDossier(a.id, doc.dossier_id)
  if (!d) return new Response('Introuvable', { status: 404 })
  const pdf = await renderPdf(doc, doc.snapshot ?? buildSnapshot(a, d))
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${doc.type}-${doc.number ?? 'brouillon'}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
