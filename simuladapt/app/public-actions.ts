'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { sql } from '@/lib/db'
import { clientIp, newToken } from '@/lib/auth'
import { allow } from '@/lib/rate-limit'
import { appUrl, button, isEmail, layout, p, sendEmail } from '@/lib/mail'
import { simulate, CATEGORY_LABEL, PLAFOND_TRAVAUX_HT } from '@/lib/baremes'
import { acceptQuote, amoUpdate, refuseQuote, type AmoAction } from '@/lib/automations'
import { logEvent } from '@/lib/documents'
import { ARTISAN_COLS, type Artisan } from '@/lib/types'
import { siteBase } from '@/lib/site'

const TOKEN = /^[A-Za-z0-9_-]{20,64}$/
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max)

const simSchema = z.object({
  profile: z.enum(['age70', 'age60_autonomie', 'handicap', 'aucun']),
  occupancy: z.enum(['proprietaire', 'locataire_prive', 'autre']),
  main: z.enum(['oui', 'non']),
  persons: z.coerce.number().int().min(1).max(15),
  postal_code: z.string().regex(/^\d{5}$/),
  rfr: z.coerce.number().int().min(0).max(10_000_000),
  first_name: z.string().max(80),
  last_name: z.string().min(1).max(80),
  email: z.string().max(200).refine(isEmail),
  phone: z.string().max(30),
  city: z.string().max(80),
  project: z.string().max(600),
})

const AGE = { age70: '70 ans et plus', age60_autonomie: '60 à 69 ans', handicap: 'non précisée', aucun: 'moins de 70 ans' } as const

export async function submitSimulation(f: FormData) {
  const slug = str(f, 'slug', 60)
  const back = `${await siteBase(slug.replace(/[^a-z0-9-]/g, ''))}/aides-maprimeadapt`
  if (str(f, 'site')) redirect(`${back}?e=robot#simulateur`)
  const ip = await clientIp()
  if (!(await allow(`sim:${ip}`, 8, 3600))) redirect(`${back}?e=trop#simulateur`)
  if (f.get('consent') !== 'on') redirect(`${back}?e=consent#simulateur`)
  const parsed = simSchema.safeParse({
    profile: str(f, 'profile'), occupancy: str(f, 'occupancy'), main: str(f, 'main'), persons: str(f, 'persons'),
    postal_code: str(f, 'postal_code'), rfr: str(f, 'rfr').replace(/[\s€]/g, ''), first_name: str(f, 'first_name'), last_name: str(f, 'last_name'),
    email: str(f, 'email').toLowerCase(), phone: str(f, 'phone'), city: str(f, 'city'), project: f.getAll('project').map(String).join(', ').slice(0, 600),
  })
  if (!parsed.success) redirect(`${back}?e=champs#simulateur`)
  const v = parsed.data
  const [a] = await sql<Artisan[]>`select ${sql(ARTISAN_COLS as unknown as string[])} from artisans where slug = ${slug} and active`
  if (!a) redirect('/')
  // Anti-abus : le simulateur ne doit pas pouvoir servir à inonder une boîte e-mail ou un artisan.
  if (!(await allow(`sim:mail:${v.email}`, 2, 86400)) || !(await allow(`sim:artisan:${a.id}`, 60, 86400))) redirect(`${back}?e=trop#simulateur`)
  const r = simulate({ profile: v.profile, occupancy: v.occupancy, mainResidence: v.main === 'oui', persons: v.persons, rfr: v.rfr, postalCode: v.postal_code })

  // Minimisation des données : ni le revenu exact ni le détail de la situation de santé ne sont enregistrés.
  const [row] = await sql<{ id: string }[]>`
    insert into dossiers (artisan_id, source, first_name, last_name, email, phone, postal_code, city, project,
      sim_eligible, sim_category, sim_rate, sim_age_bracket, sim_household, sim_occupancy, consent_at, amo_token)
    values (${a.id}, 'simulateur', ${v.first_name}, ${v.last_name}, ${v.email}, ${v.phone}, ${v.postal_code}, ${v.city}, ${v.project},
      ${r.eligible}, ${r.category}, ${r.rate}, ${AGE[v.profile]}, ${v.persons}, ${v.occupancy}, now(), ${newToken()})
    returning id`
  await logEvent(a.id, row.id, 'dossier', `Simulation : ${r.eligible ? `éligible a priori, aide estimée à ${r.rate} %` : 'probablement non éligible'}`)
  const name = `${v.first_name} ${v.last_name}`.trim()

  await sendEmail({
    artisanId: a.id, dossierId: row.id, kind: 'nouveau_lead', to: a.email,
    subject: `Nouvelle demande : ${name}${v.city ? ` (${v.city})` : ''}`,
    html: layout(
      p(`${name} vient de remplir votre simulateur.`) +
        p(r.eligible ? `Éligible a priori à MaPrimeAdapt' : ${r.rate} % des travaux HT (${CATEGORY_LABEL[r.category]}).` : "Probablement non éligible à MaPrimeAdapt'.") +
        p(`Projet : ${v.project || 'non précisé'}\nTéléphone : ${v.phone || 'non indiqué'}\nE-mail : ${v.email}`) +
        button(appUrl(`/app/dossiers/${row.id}`), 'Ouvrir la demande et créer le devis'),
      'SimulAdapt — une nouvelle demande est arrivée par votre simulateur.',
    ),
  })
  await sendEmail({
    artisanId: a.id, dossierId: row.id, kind: 'resultat_simulation', to: v.email, fromName: a.company_name, replyTo: a.email,
    subject: `Votre simulation MaPrimeAdapt' — ${a.company_name}`,
    html: layout(
      p(`Bonjour ${name},`) +
        (r.eligible
          ? p(`Bonne nouvelle : d'après vos réponses, vous pourriez bénéficier de MaPrimeAdapt', soit ${r.rate} % du montant HT de vos travaux d'adaptation (jusqu'à ${r.maxAid.toLocaleString('fr-FR')} € d'aide, pour des travaux plafonnés à ${PLAFOND_TRAVAUX_HT.toLocaleString('fr-FR')} € HT).`)
          : p("D'après vos réponses, vous ne semblez pas remplir les conditions de MaPrimeAdapt'. D'autres aides peuvent exister (caisse de retraite, collectivités locales) : nous pouvons en parler ensemble.")) +
        p(`${a.company_name} vous recontacte rapidement pour étudier votre projet et vous établir un devis gratuit.`) +
        (r.eligible ? p("À savoir : pour obtenir l'aide, vous devez être accompagné par un assistant à maîtrise d'ouvrage (AMO). Pour en trouver un : France Rénov' au 0 808 800 700 (service gratuit). Ne commencez pas les travaux avant le dépôt du dossier.") : '') +
        p("Cette simulation est indicative : seule l'Anah décide de l'attribution de l'aide.") +
        p(`Cordialement,\n${a.company_name}${a.phone ? `\n${a.phone}` : ''}`),
      `Vous recevez cet e-mail car vous avez rempli le simulateur de ${a.company_name}. Pour faire supprimer vos données, répondez simplement à cet e-mail.`,
    ),
  })
  redirect(`${back}?res=${r.eligible ? r.rate : 0}#simulateur`)
}

export async function acceptQuoteAction(f: FormData) {
  const token = str(f, 'token', 80)
  if (!TOKEN.test(token)) redirect('/')
  const ip = await clientIp()
  if (!(await allow(`doc:${ip}`, 20, 3600))) redirect(`/d/${token}?e=trop`)
  const name = str(f, 'name', 100)
  if (name.length < 2 || f.get('agree') !== 'on') redirect(`/d/${token}?e=champs`)
  const ok = await acceptQuote(token, name, ip)
  redirect(`/d/${token}?${ok ? 'ok=accepte' : 'e=introuvable'}`)
}

export async function refuseQuoteAction(f: FormData) {
  const token = str(f, 'token', 80)
  if (!TOKEN.test(token)) redirect('/')
  const ip = await clientIp()
  if (!(await allow(`doc:${ip}`, 20, 3600))) redirect(`/d/${token}?e=trop`)
  await refuseQuote(token)
  redirect(`/d/${token}`)
}

export async function amoAction(f: FormData) {
  const token = str(f, 'token', 80)
  if (!TOKEN.test(token)) redirect('/')
  const ip = await clientIp()
  if (!(await allow(`amo:${ip}`, 20, 3600))) redirect(`/amo/${token}?e=trop`)
  const action = str(f, 'action', 10)
  if (!['depose', 'accord', 'refus', 'message', 'stop'].includes(action)) redirect(`/amo/${token}`)
  const ok = await amoUpdate(token, action as AmoAction, str(f, 'message', 1000))
  redirect(`/amo/${token}?${ok ? `ok=${action}` : 'e=message'}`)
}
