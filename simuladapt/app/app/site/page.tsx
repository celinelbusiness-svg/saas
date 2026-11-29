import { requireArtisan } from '@/lib/auth'
import { sql } from '@/lib/db'
import { siteUrl } from '@/lib/site'
import { defaultZones, ZONES } from '@/lib/zones'
import { CopyButton } from '@/components/copy'
import { PhotoUpload } from '@/components/photo-upload'
import { Field, Flash } from '@/components/ui'
import { addPhoto, deletePhoto, saveSite } from '../actions'

export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const a = await requireArtisan()
  const { e, ok } = await searchParams
  const photos = await sql<{ id: string; caption: string }[]>`select id, caption from photos where artisan_id = ${a.id} order by position, created_at`
  const url = siteUrl(a)
  const selected = a.zones.length ? a.zones : defaultZones(a.postal_code)
  const main = a.zones[0] ?? selected[0] ?? ''
  return (
    <>
      <h1>Mon site internet</h1>
      <Flash e={e} ok={ok} />
      <div className="card">
        <p className="muted small">Votre site est en ligne à cette adresse. Tout ce que vous modifiez ici y apparaît aussitôt.</p>
        <div className="row">
          <a href={url} target="_blank" className="grow" style={{ wordBreak: 'break-all' }}>{url}</a>
          <CopyButton text={url} />
          <a className="btn sm" href={url} target="_blank">Voir mon site</a>
        </div>
      </div>

      <form action={saveSite} className="card">
        <h2>Où travaillez-vous ?</h2>
        <p className="muted small">Cochez uniquement les secteurs où vous vous déplacez vraiment : chacun aura sa propre page sur votre site pour être trouvé sur Google.</p>
        <div className="zone-grid">
          {ZONES.map((z) => (
            <label key={z.slug} className="check" style={{ marginBottom: 4 }}>
              <input type="checkbox" name="zones" value={z.slug} defaultChecked={selected.includes(z.slug)} />
              <span>{z.name}</span>
            </label>
          ))}
        </div>
        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor="main_zone">Votre secteur principal<span className="hint">Il apparaît dans le titre de votre site.</span></label>
          <select id="main_zone" name="main_zone" defaultValue={main}>
            {ZONES.map((z) => <option key={z.slug} value={z.slug}>{z.name}</option>)}
          </select>
        </div>
        <h2 style={{ marginTop: 10 }}>Présentation</h2>
        <div className="field">
          <label htmlFor="intro">Votre entreprise en deux phrases</label>
          <textarea id="intro" name="intro" defaultValue={a.intro} maxLength={600} />
        </div>
        <div className="grid2">
          <Field label="Années d’expérience" name="years_experience" type="number" inputMode="numeric" defaultValue={a.years_experience || ''} />
          <Field label="Horaires" hint="Ex. : du lundi au vendredi, 8 h – 18 h" name="hours" defaultValue={a.hours} maxLength={120} />
        </div>
        <Field label="Labels et qualifications" hint="Seulement ceux que vous détenez réellement, séparés par des virgules. Ex. : Handibat, Qualibat" name="certifications" defaultValue={a.certifications} />
        <Field label="Lien de votre fiche Google (avis)" hint="Facultatif — commence par https://" name="google_review_url" defaultValue={a.google_review_url} maxLength={300} />
        <Field label="Phrase sur vos déplacements" hint="Ex. : Devis gratuit à domicile dans tout le nord-ouest parisien" name="service_area" defaultValue={a.service_area} />
        <button className="btn">Enregistrer</button>
      </form>

      <section className="card" id="photos">
        <h2>Photos de vos réalisations</h2>
        <p className="muted small">De vraies photos de vos chantiers rassurent les clients et aident votre référencement. 12 photos maximum.</p>
        <div className="gallery" style={{ marginBottom: 16 }}>
          {photos.map((ph) => (
            <figure key={ph.id}>
              <img src={`/img/${ph.id}`} alt={ph.caption || 'Réalisation'} width={400} height={300} loading="lazy" />
              <figcaption>{ph.caption}</figcaption>
              <form action={deletePhoto}><input type="hidden" name="id" value={ph.id} /><button className="btn quiet sm" style={{ marginTop: 6 }}>Retirer</button></form>
            </figure>
          ))}
        </div>
        <PhotoUpload action={addPhoto} />
      </section>
    </>
  )
}
