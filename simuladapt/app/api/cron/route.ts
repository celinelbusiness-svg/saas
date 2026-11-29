import { timingSafeEqual } from 'node:crypto'
import { runDaily } from '@/lib/automations'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Robot quotidien des relances. Appelé par le planificateur (Vercel Cron) avec « Authorization: Bearer CRON_SECRET ». */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? ''
  if (secret.length < 16) return Response.json({ error: 'CRON_SECRET non configuré' }, { status: 503 })
  const given = Buffer.from(req.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret}`)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return Response.json({ error: 'Non autorisé' }, { status: 401 })
  const result = await runDaily()
  return Response.json({ ok: true, ...result })
}
