import { redirect } from 'next/navigation'
import { requireArtisan } from '@/lib/auth'
import { checkoutUrl, hasAccess, portalUrl, stripeEnabled } from '@/lib/stripe'
import { dateFr } from '@/components/ui'

async function subscribe() {
  'use server'
  const a = await requireArtisan(true)
  if (!stripeEnabled()) redirect('/app/abonnement')
  redirect(await checkoutUrl(a))
}

async function manage() {
  'use server'
  const a = await requireArtisan(true)
  if (!stripeEnabled() || !a.stripe_customer_id) redirect('/app/abonnement')
  redirect(await portalUrl(a))
}

const LABEL: Record<string, string> = { active: 'Abonnement actif', trialing: 'Période d’essai', past_due: 'Paiement en retard', canceled: 'Abonnement arrêté', aucun: 'Pas encore abonné' }

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const a = await requireArtisan(true)
  const { ok } = await searchParams
  const access = hasAccess(a)
  const subscribed = ['active', 'trialing', 'past_due'].includes(a.subscription_status)
  return (
    <div className="narrow" style={{ margin: '0 auto' }}>
      <h1>Mon abonnement</h1>
      {ok && <div className="alert ok" role="status">Merci ! Votre paiement est enregistré. L’activation prend quelques secondes.</div>}
      {!access && <div className="alert warn">Votre période d’essai est terminée. Abonnez-vous pour retrouver vos dossiers, votre site et vos relances automatiques.</div>}
      {a.subscription_status === 'past_due' && <div className="alert error">Le dernier paiement n’est pas passé. Mettez à jour votre carte pour éviter l’interruption du service.</div>}
      <div className="card">
        <p><span className={`badge ${subscribed ? 'ok' : 'warn'}`}>{LABEL[a.subscription_status] ?? a.subscription_status}</span></p>
        {!stripeEnabled() ? (
          <p className="muted">Le paiement en ligne n’est pas encore activé. Votre accès est ouvert.</p>
        ) : subscribed ? (
          <>
            {a.current_period_end && <p className="muted">Prochaine échéance : {dateFr(a.current_period_end)}.</p>}
            <form action={manage}><button className="btn secondary block">Gérer ma carte, mes factures ou arrêter</button></form>
          </>
        ) : (
          <>
            <p>Votre site référencé, le simulateur d’aides, vos devis et factures, et toutes les relances automatiques.</p>
            {!subscribed && access && <p className="muted small">Essai gratuit jusqu’au {dateFr(a.trial_ends_at)}.</p>}
            <form action={subscribe}><button className="btn big">M’abonner</button></form>
            <p className="muted small" style={{ marginTop: 10 }}>Paiement sécurisé par Stripe. Sans engagement, arrêt en un clic.</p>
          </>
        )}
      </div>
    </div>
  )
}
