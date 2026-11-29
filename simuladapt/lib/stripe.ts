import { createHmac, timingSafeEqual } from 'node:crypto'
import { sql } from './db'
import { appUrl } from './mail'
import type { Artisan } from './types'

export const stripeEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_MONTHLY)

export function isAdminEmail(email: string): boolean {
  return (process.env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean).includes(email.toLowerCase())
}

/** L'artisan a-t-il accès à son espace ? (abonnement actif, période d'essai, ou paiement non activé sur la plateforme) */
export function hasAccess(a: Artisan): boolean {
  if (!stripeEnabled() || isAdminEmail(a.email)) return true
  if (['active', 'trialing', 'past_due'].includes(a.subscription_status)) return true
  return new Date(a.trial_ends_at) > new Date()
}

async function stripe(path: string, params: Record<string, string>): Promise<any> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(15_000),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${json?.error?.message ?? 'erreur'}`)
  return json
}

async function customerId(a: Artisan): Promise<string> {
  if (a.stripe_customer_id) return a.stripe_customer_id
  const c = await stripe('customers', { email: a.email, name: a.company_name, 'metadata[artisan_id]': a.id })
  await sql`update artisans set stripe_customer_id = ${c.id} where id = ${a.id}`
  return c.id
}

/** Page de paiement hébergée par Stripe : aucune carte bancaire ne transite par notre serveur. */
export async function checkoutUrl(a: Artisan): Promise<string> {
  const params: Record<string, string> = {
    mode: 'subscription',
    customer: await customerId(a),
    client_reference_id: a.id,
    'line_items[0][price]': process.env.STRIPE_PRICE_MONTHLY!,
    'line_items[0][quantity]': '1',
    success_url: appUrl('/app/abonnement?ok=1'),
    cancel_url: appUrl('/app/abonnement'),
    locale: 'fr',
    allow_promotion_codes: 'true',
  }
  // Frais de création du site, facturés une seule fois avec le premier mois.
  if (process.env.STRIPE_PRICE_SETUP && a.subscription_status === 'aucun') {
    params['line_items[1][price]'] = process.env.STRIPE_PRICE_SETUP
    params['line_items[1][quantity]'] = '1'
  }
  return (await stripe('checkout/sessions', params)).url
}

export async function portalUrl(a: Artisan): Promise<string> {
  return (await stripe('billing_portal/sessions', { customer: await customerId(a), return_url: appUrl('/app/abonnement') })).url
}

/** Vérifie que la notification vient bien de Stripe (signature HMAC, 5 minutes de tolérance). */
export function verifyStripeSignature(payload: string, header: string | null, secret: string): boolean {
  if (!header) return false
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]))
  const t = Number(parts.t)
  if (!t || !parts.v1 || Math.abs(Date.now() / 1000 - t) > 300) return false
  const expected = createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(parts.v1)
  return a.length === b.length && timingSafeEqual(a, b)
}

const STATUS: Record<string, string> = { active: 'active', trialing: 'trialing', past_due: 'past_due', unpaid: 'past_due', canceled: 'canceled', incomplete: 'aucun', incomplete_expired: 'aucun', paused: 'canceled' }

export async function handleStripeEvent(event: any) {
  // Chaque notification n'est traitée qu'une fois, même si Stripe la renvoie.
  const fresh = await sql`insert into stripe_events (id) values (${String(event.id)}) on conflict do nothing returning id`
  if (fresh.length === 0) return
  const o = event.data?.object ?? {}
  if (event.type === 'checkout.session.completed' && o.customer) {
    await sql`update artisans set stripe_customer_id = ${o.customer}, subscription_status = 'active' where id::text = ${String(o.client_reference_id ?? '')} or stripe_customer_id = ${o.customer}`
  }
  if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    const status = event.type.endsWith('deleted') ? 'canceled' : (STATUS[o.status] ?? 'aucun')
    const end = o.current_period_end ?? o.items?.data?.[0]?.current_period_end
    await sql`update artisans set subscription_status = ${status}, current_period_end = ${end ? new Date(end * 1000) : null} where stripe_customer_id = ${String(o.customer)}`
  }
  if (event.type === 'invoice.payment_failed' && o.customer) {
    await sql`update artisans set subscription_status = 'past_due' where stripe_customer_id = ${String(o.customer)} and subscription_status = 'active'`
  }
}
