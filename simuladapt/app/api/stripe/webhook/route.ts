import { handleStripeEvent, verifyStripeSignature } from '@/lib/stripe'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) return Response.json({ error: 'non configuré' }, { status: 503 })
  const payload = await req.text()
  if (!verifyStripeSignature(payload, req.headers.get('stripe-signature'), secret)) return Response.json({ error: 'signature invalide' }, { status: 400 })
  await handleStripeEvent(JSON.parse(payload))
  return Response.json({ received: true })
}
