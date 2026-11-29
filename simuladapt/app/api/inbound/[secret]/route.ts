import { timingSafeEqual } from 'node:crypto'
import { amoEmailReply } from '@/lib/automations'

export const dynamic = 'force-dynamic'

/**
 * Réponses de l'AMO par e-mail. Quand l'AMO répond « Répondre » au lieu de cliquer sur un bouton,
 * le service d'e-mail (Brevo, « inbound parsing ») transmet sa réponse ici : elle est ajoutée au dossier
 * et transférée à l'artisan. L'adresse de réponse est de la forme amo+<jeton>@<INBOUND_DOMAIN>.
 */
export async function POST(req: Request, { params }: { params: Promise<{ secret: string }> }) {
  const expected = Buffer.from(process.env.INBOUND_SECRET ?? '')
  const given = Buffer.from((await params).secret)
  if (expected.length < 16 || given.length !== expected.length || !timingSafeEqual(given, expected)) return Response.json({ error: 'Non autorisé' }, { status: 401 })
  let body: any
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'JSON invalide' }, { status: 400 })
  }
  let handled = 0
  for (const item of Array.isArray(body?.items) ? body.items.slice(0, 20) : []) {
    const recipients: string[] = [...(item.To ?? []), ...(item.Cc ?? [])].map((r: any) => String(r?.Address ?? '').toLowerCase())
    const token = recipients.map((r) => /^amo\+([a-z0-9_-]{20,64})@/.exec(r)?.[1]).find(Boolean)
    if (!token) continue
    const text = String(item.ExtractedMarkdownMessage || item.RawTextBody || '').slice(0, 4000)
    if (await amoEmailReply(token, String(item.From?.Address ?? '').slice(0, 200), text)) handled++
  }
  return Response.json({ ok: true, handled })
}
