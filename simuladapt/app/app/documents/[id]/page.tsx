import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isUuid, requireArtisan } from '@/lib/auth'
import { sql } from '@/lib/db'
import { getDoc, getDossier } from '@/lib/documents'
import { appUrl } from '@/lib/mail'
import { DOC_STATUS_LABEL } from '@/lib/types'
import { DocEditor, type CatalogItem } from '@/components/doc-editor'
import { DocView } from '@/components/doc-view'
import { ConfirmButton, CopyButton } from '@/components/copy'
import { Field, Flash, dateFr } from '@/components/ui'
import { deleteDraft, saveDocument } from '../../actions'

const TYPE_LABEL = { devis: 'Devis', facture: 'Facture', avoir: 'Avoir' } as const

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const a = await requireArtisan()
  const { id } = await params
  const { e, ok } = await searchParams
  if (!isUuid(id)) notFound()
  const doc = await getDoc(a.id, id)
  if (!doc) notFound()
  const d = await getDossier(a.id, doc.dossier_id)
  if (!d) notFound()
  const name = `${d.first_name} ${d.last_name}`.trim()
  const back = <p className="noprint"><Link href={`/app/dossiers/${d.id}`}>← Dossier de {name}</Link></p>

  if (doc.status !== 'brouillon') {
    const publicUrl = appUrl(`/d/${doc.public_token}`)
    return (
      <>
        {back}
        <Flash e={e} ok={ok} />
        <div className="row between">
          <h1 style={{ margin: 0 }}>{TYPE_LABEL[doc.type]} {doc.number}</h1>
          <span className="badge brand">{DOC_STATUS_LABEL[doc.status]}</span>
        </div>
        <p className="muted small">
          {name} · émis le {dateFr(doc.sent_at)}
          {doc.valid_until && doc.type === 'devis' ? ` · valable jusqu’au ${dateFr(doc.valid_until)}` : ''}
          {doc.due_date ? ` · échéance le ${dateFr(doc.due_date)}` : ''}
        </p>
        <div className="card">
          {doc.title && <p><b>{doc.title}</b></p>}
          <DocView doc={doc} vatExempt={doc.snapshot?.artisan.vat_exempt ?? a.vat_exempt} />
        </div>
        <div className="card">
          <div className="row">
            <a className="btn" href={`/app/documents/${doc.id}/pdf`} target="_blank">Télécharger le PDF</a>
            <CopyButton text={publicUrl} label="Copier le lien client" />
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>Le lien client permet de consulter le document sans compte (à envoyer par SMS par exemple).</p>
        </div>
      </>
    )
  }

  const catalog = (await sql<{ id: string; label: string; unit: string; unit_price: string; vat_rate: string }[]>`
    select id, label, unit, unit_price, vat_rate from catalog_items where artisan_id = ${a.id} order by position, label`
  ).map((c): CatalogItem => ({ id: c.id, label: c.label, unit: c.unit, unit_price: Number(c.unit_price), vat_rate: Number(c.vat_rate) }))
  const isQuote = doc.type === 'devis'

  return (
    <>
      {back}
      <Flash e={e} ok={ok} />
      <h1>{isQuote ? `Devis ${doc.number}` : doc.invoice_kind === 'acompte' ? 'Facture d’acompte' : 'Facture'} — {name}</h1>
      {!isQuote && <div className="alert info">La facture reprend le devis. Vérifiez, puis envoyez : elle recevra son numéro définitif à l’envoi et ne pourra plus être modifiée (seulement annulée par un avoir).</div>}
      {!d.email && <div className="alert warn">Ce client n’a pas d’e-mail : le document sera validé mais pas envoyé. Ajoutez son e-mail dans le dossier pour profiter des relances automatiques.</div>}
      <form action={saveDocument}>
        <input type="hidden" name="id" value={doc.id} />
        <div className="card">
          <Field label="Objet" hint="Ex. : Remplacement de la baignoire par une douche à l’italienne" name="title" defaultValue={doc.title} />
          {isQuote && d.sim_eligible ? (
            <label className="check">
              <input type="checkbox" name="show_aid" defaultChecked={doc.show_aid} />
              <span>Afficher l’estimation MaPrimeAdapt’ ({d.sim_rate} %) et le reste à charge sur le devis<br /><span className="muted small">Mention indicative, clairement signalée comme non contractuelle.</span></span>
            </label>
          ) : null}
        </div>
        <DocEditor initial={doc.lines} catalog={isQuote ? catalog : []} vatExempt={a.vat_exempt} />
        <div className="sticky-actions noprint">
          <div className="row">
            <button className="btn grow" name="intent" value="send" style={{ minHeight: 58, fontSize: '1.1rem' }}>
              {d.email ? `Envoyer ${isQuote ? 'le devis' : 'la facture'} au client` : `Valider ${isQuote ? 'le devis' : 'la facture'}`}
            </button>
            <button className="btn secondary" name="intent" value="save">Enregistrer</button>
          </div>
          {d.amo_email && <p className="muted small" style={{ margin: '8px 0 0' }}>Une copie part automatiquement à l’AMO ({d.amo_email}).</p>}
        </div>
      </form>
      <div className="row" style={{ marginBottom: 30 }}>
        <a className="btn quiet sm" href={`/app/documents/${doc.id}/pdf`} target="_blank">Aperçu PDF (dernière version enregistrée)</a>
        <form action={deleteDraft}><input type="hidden" name="id" value={doc.id} /><ConfirmButton message="Supprimer ce brouillon ?">Supprimer le brouillon</ConfirmButton></form>
      </div>
    </>
  )
}
