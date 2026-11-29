import { sql } from './db'

/** Limiteur de débit stocké en base (fonctionne aussi en serverless). Renvoie false si la limite est dépassée. */
export async function allow(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const bucket = new Date(Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000)
  const rows = await sql<{ count: number }[]>`
    insert into rate_limits (key, window_start, count) values (${key.slice(0, 200)}, ${bucket}, 1)
    on conflict (key, window_start) do update set count = rate_limits.count + 1
    returning count`
  return rows[0].count <= limit
}

export async function purgeRateLimits() {
  await sql`delete from rate_limits where window_start < now() - interval '2 days'`
}
