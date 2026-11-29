import { timingSafeEqual } from 'node:crypto'
import { runDaily } from '@/lib/automations'
import { checkRanks } from '@/lib/rank'
import { runCommissions } from '@/lib/commission'
import { sql } from '@/lib/db'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Robot quotidien des relances. Appelé par le planificateur (Vercel Cron) avec « Authorization: Bearer CRON_SECRET ». */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? ''
  if (secret.length < 16) return Response.json({ error: 'CRON_SECRET non configuré' }, { status: 503 })
  const given = Buffer.from(req.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret}`)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return Response.json({ error: 'Non autorisé' }, { status: 401 })
  try {
    const result = { ...(await runDaily()), classement: await checkRanks(), commissions: await runCommissions() }
    await sql`insert into cron_runs (result) values (${sql.json(result as any)})`
    return Response.json({ ok: true, ...result })
  } catch (e) {
    await sql`insert into cron_runs (error) values (${String(e).slice(0, 500)})`
    return Response.json({ ok: false }, { status: 500 })
  }
}
