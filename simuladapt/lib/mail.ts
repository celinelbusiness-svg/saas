import { sql } from './db'

export function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function appUrl(path = ''): string {
  return (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/+$/, '') + path
}

/** Retire tout ce qui permettrait d'injecter des en-têtes dans un e-mail. */
function headerSafe(s: string, max = 150): string {
  return s.replace(/[\r\n\t<>"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

export function button(url: string, label: string, color = '#0f766e'): string {
  return `<p style="margin:22px 0"><a href="${esc(url)}" style="background:${color};color:#ffffff;text-decoration:none;font-weight:bold;font-size:17px;padding:14px 22px;border-radius:10px;display:inline-block">${esc(label)}</a></p>`
}

/** Paragraphe de texte brut (échappé). Les sauts de ligne sont conservés. */
export function p(text: string): string {
  return `<p style="margin:0 0 14px">${esc(text).replace(/\n/g, '<br>')}</p>`
}

export function layout(body: string, footer: string): string {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f3f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937;font-size:16px;line-height:1.5">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#ffffff;border-radius:14px;padding:26px 24px">${body}</div>
<p style="color:#6b7280;font-size:12px;margin:16px 8px 0">${esc(footer)}</p>
</div></body></html>`
}

export type Mail = {
  artisanId?: string | null
  dossierId?: string | null
  kind: string
  to: string
  subject: string
  html: string
  fromName?: string
  replyTo?: string
  /** Contenu à ne pas conserver dans le journal (ex. lien de réinitialisation de mot de passe). */
  sensitive?: boolean
}

const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/

export function isEmail(s: string): boolean {
  return s.length <= 200 && EMAIL_RE.test(s)
}

/**
 * Envoie un e-mail (Resend) et le consigne dans le journal.
 * Sans RESEND_API_KEY, l'e-mail est seulement enregistré (statut « simule »).
 * Ne lève jamais d'exception : une panne d'e-mail ne doit pas bloquer l'artisan.
 */
export async function sendEmail(m: Mail): Promise<boolean> {
  if (!isEmail(m.to)) return false
  const subject = headerSafe(m.subject)
  const [row] = await sql<{ id: number }[]>`
    insert into emails (artisan_id, dossier_id, kind, to_email, subject, html)
    values (${m.artisanId ?? null}, ${m.dossierId ?? null}, ${m.kind}, ${m.to}, ${subject}, ${m.sensitive ? '[contenu non conservé]' : m.html})
    returning id`
  const brevo = process.env.BREVO_API_KEY
  const resend = process.env.RESEND_API_KEY
  if (!brevo && !resend) {
    await sql`update emails set status = 'simule' where id = ${row.id}`
    return true
  }
  const fromName = headerSafe(m.fromName ?? 'SimulAdapt', 60)
  const fromEmail = process.env.MAIL_FROM ?? 'onboarding@resend.dev'
  const replyTo = m.replyTo && isEmail(m.replyTo) ? m.replyTo : null
  try {
    // Brevo (hébergé en France/UE) est utilisé en priorité s'il est configuré ; sinon Resend.
    const res = brevo
      ? await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: { 'api-key': brevo, 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            sender: { name: fromName, email: fromEmail },
            to: [{ email: m.to }],
            subject,
            htmlContent: m.html,
            ...(replyTo ? { replyTo: { email: replyTo } } : {}),
          }),
          signal: AbortSignal.timeout(10_000),
        })
      : await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${resend}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: `${fromName} <${fromEmail}>`, to: [m.to], subject, html: m.html, ...(replyTo ? { reply_to: replyTo } : {}) }),
          signal: AbortSignal.timeout(10_000),
        })
    if (!res.ok) throw new Error(`${brevo ? 'Brevo' : 'Resend'} ${res.status}: ${(await res.text()).slice(0, 300)}`)
    await sql`update emails set status = 'envoye' where id = ${row.id}`
    return true
  } catch (e) {
    await sql`update emails set status = 'erreur', error = ${String(e).slice(0, 500)} where id = ${row.id}`
    return false
  }
}
