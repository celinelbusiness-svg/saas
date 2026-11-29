import { requireArtisan } from '@/lib/auth'
import { sql } from '@/lib/db'
import { appUrl } from '@/lib/mail'
import { euros, formatRate, VAT_RATES } from '@/lib/money'
import { CompanyForm } from '@/components/company-form'
import { CopyButton } from '@/components/copy'
import { Field, Flash } from '@/components/ui'
import { addCatalogItem, deleteCatalogItem, saveSettings } from '../actions'

type Item = { id: string; label: string; unit: string; unit_price: string; vat_rate: string }

export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const a = await requireArtisan()
  const { e, ok } = await searchParams
  const items = await sql<Item[]>`select id, label, unit, unit_price, vat_rate from catalog_items where artisan_id = ${a.id} order by position, label`
  const publicUrl = appUrl(`/a/${a.slug}`)
  return (
    <>
      <h1>Réglages</h1>
      <Flash e={e} ok={ok} />
      <CompanyForm a={a} back="reglages" />

      <form action={saveSettings} className="card">
        <h2>Automatisations</h2>
        <label className="check">
          <input type="checkbox" name="reminders_client" defaultChecked={a.reminders_client} />
          <span><b>Relancer mes clients automatiquement</b><br /><span className="muted small">Devis sans réponse : 3, 7 et 14 jours après l’envoi. Facture impayée : 1, 8 et 15 jours après l’échéance.</span></span>
        </label>
        <label className="check">
          <input type="checkbox" name="reminders_amo" defaultChecked={a.reminders_amo} />
          <span><b>Relancer l’AMO automatiquement</b><br /><span className="muted small">Chaque semaine jusqu’au dépôt du dossier, puis toutes les 3 semaines jusqu’à l’accord de l’Anah (4 relances maximum à chaque étape).</span></span>
        </label>
        <label className="check">
          <input type="checkbox" name="weekly_digest" defaultChecked={a.weekly_digest} />
          <span><b>Recevoir mon récapitulatif du lundi</b><br /><span className="muted small">Un e-mail le lundi matin, seulement s’il y a quelque chose à faire.</span></span>
        </label>
        <div className="grid2">
          <Field label="Validité des devis (jours)" name="quote_validity_days" type="number" defaultValue={a.quote_validity_days} inputMode="numeric" />
          <Field label="Délai de paiement des factures (jours)" name="payment_terms_days" type="number" defaultValue={a.payment_terms_days} inputMode="numeric" />
        </div>
        <h2 style={{ marginTop: 10 }}>Votre page simulateur</h2>
        <div className="row" style={{ marginBottom: 12 }}>
          <a href={publicUrl} target="_blank" className="grow" style={{ wordBreak: 'break-all' }}>{publicUrl}</a>
          <CopyButton text={publicUrl} />
        </div>
        <div className="field">
          <label htmlFor="intro">Texte de présentation<span className="hint">Deux ou trois phrases sur votre entreprise, affichées en haut de la page.</span></label>
          <textarea id="intro" name="intro" defaultValue={a.intro} maxLength={600} />
        </div>
        <Field label="Zone d’intervention" hint="Ex. : Lyon et 40 km autour" name="service_area" defaultValue={a.service_area} />
        <div className="field">
          <label htmlFor="legal_mentions">Mentions en bas de vos devis et factures</label>
          <textarea id="legal_mentions" name="legal_mentions" defaultValue={a.legal_mentions} maxLength={1500} />
        </div>
        <button className="btn">Enregistrer</button>
      </form>

      <section className="card" id="prestations">
        <h2>Mes prestations</h2>
        <p className="muted small">Elles s’ajoutent d’un clic dans vos devis. Les prix sont modifiables devis par devis.</p>
        <div className="list">
          {items.map((it) => (
            <form key={it.id} action={deleteCatalogItem} className="row" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <input type="hidden" name="id" value={it.id} />
              <span className="grow">{it.label}<br /><span className="muted small">{euros(Number(it.unit_price))} HT / {it.unit} · TVA {formatRate(Number(it.vat_rate))}</span></span>
              <button className="btn quiet sm" aria-label={`Retirer ${it.label}`}>Retirer</button>
            </form>
          ))}
        </div>
        <form action={addCatalogItem} style={{ marginTop: 16 }}>
          <h3>Ajouter une prestation</h3>
          <Field label="Désignation" name="label" required maxLength={300} />
          <div className="grid2">
            <Field label="Prix HT (€)" name="price" inputMode="decimal" required maxLength={20} />
            <Field label="Unité" hint="u, m², forfait, h…" name="unit" defaultValue="u" maxLength={12} />
          </div>
          <div className="field">
            <label htmlFor="vat">TVA</label>
            <select id="vat" name="vat" defaultValue="10">
              {VAT_RATES.map((r) => <option key={r} value={r}>{formatRate(r)}</option>)}
            </select>
          </div>
          <button className="btn secondary">Ajouter</button>
        </form>
      </section>
    </>
  )
}
