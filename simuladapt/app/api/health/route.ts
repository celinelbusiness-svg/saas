import { timingSafeEqual } from 'node:crypto'
import { sql } from '@/lib/db'

export const dynamic = 'force-dynamic'

/** Contrôle de bon fonctionnement (base de données joignable ?). Réservé au détenteur de CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? ''
  const given = Buffer.from(req.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret}`)
  if (secret.length < 16 || given.length !== expected.length || !timingSafeEqual(given, expected)) return Response.json({ error: 'Non autorisé' }, { status: 401 })
  try {
    const [r] = await sql<{ n: number }[]>`select count(*)::int as n from artisans`
    return Response.json({ ok: true, artisans: r.n })
  } catch (e) {
    return Response.json({ ok: false, error: String(e).slice(0, 200) }, { status: 500 })
  }
}
