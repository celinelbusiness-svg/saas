import { isUuid } from '@/lib/auth'
import { sql } from '@/lib/db'

/** Photos des réalisations (toujours servies en JPEG, jamais interprétées comme autre chose). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) return new Response('Introuvable', { status: 404 })
  const [row] = await sql<{ data: Buffer }[]>`select data from photos where id = ${id}`
  if (!row) return new Response('Introuvable', { status: 404 })
  return new Response(new Uint8Array(row.data), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" },
  })
}
