import { sql } from './db'

/**
 * Commission sur le chiffre d'affaires apporté par le site (demandes venues du simulateur).
 * Une fois par mois : on additionne les factures émises le mois précédent sur ces dossiers,
 * on applique le taux de l'artisan et on ajoute la ligne à sa prochaine facture d'abonnement Stripe.
 */
export async function runCommissions(): Promise<{ created: number }> {
  const rows = await sql<{ id: string; rate: string; stripe_customer_id: string | null; base: string; month: Date }[]>`
    select a.id, a.commission_rate as rate, a.stripe_customer_id, date_trunc('month', now() - interval '1 month')::date as month,
      coalesce((select sum(f.total_ht) from documents f join dossiers d on d.id = f.dossier_id
        where f.artisan_id = a.id and f.type = 'facture' and f.status in ('envoye','paye') and d.source = 'simulateur'
          and f.sent_at >= date_trunc('month', now() - interval '1 month') and f.sent_at < date_trunc('month', now())), 0) as base
    from artisans a
    where a.commission_rate > 0
      and not exists (select 1 from commissions c where c.artisan_id = a.id and c.month = date_trunc('month', now() - interval '1 month')::date)`
  let created = 0
  for (const r of rows) {
    const base = Number(r.base)
    const rate = Number(r.rate)
    const amount = Math.round((base * rate) / 100)
    // La ligne en base sert de verrou : une commission ne peut pas être comptée deux fois.
    const ins = await sql`insert into commissions (artisan_id, month, base, rate, amount) values (${r.id}, ${r.month}, ${base}, ${rate}, ${amount}) on conflict do nothing returning month`
    if (ins.length === 0) continue
    created++
    if (amount <= 0 || !r.stripe_customer_id || !process.env.STRIPE_SECRET_KEY) continue
    const label = new Date(r.month).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    const res = await fetch('https://api.stripe.com/v1/invoiceitems', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': `commission-${r.id}-${new Date(r.month).toISOString().slice(0, 7)}` },
      body: new URLSearchParams({ customer: r.stripe_customer_id, amount: String(amount), currency: 'eur', description: `Commission ${String(rate).replace('.', ',')} % sur le chiffre d'affaires apporté par votre site — ${label}` }).toString(),
      signal: AbortSignal.timeout(15_000),
    })
    const json = await res.json().catch(() => ({}))
    if (res.ok && json.id) await sql`update commissions set stripe_item = ${String(json.id)} where artisan_id = ${r.id} and month = ${r.month}`
  }
  return { created }
}
