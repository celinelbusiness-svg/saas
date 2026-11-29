import { z } from 'zod'
import { sql } from './db'
import { VAT_RATES, type Line } from './money'
import type { Artisan, Doc, Dossier, Snapshot } from './types'

const lineSchema = z.object({
  label: z.string().trim().min(1).max(500),
  qty: z.number().finite().min(-100000).max(100000),
  unit: z.string().trim().max(12).default('u'),
  unitPrice: z.number().int().min(-1_000_000_00).max(1_000_000_00),
  vatRate: z.number().refine((r) => VAT_RATES.includes(r)),
})

/** Valide les lignes reçues du navigateur. Renvoie null si le contenu est invalide. */
export function parseLines(json: unknown): Line[] | null {
  try {
    const data = typeof json === 'string' ? JSON.parse(json) : json
    const res = z.array(lineSchema).max(100).safeParse(data)
    return res.success ? res.data : null
  } catch {
    return null
  }
}

const PREFIX = { devis: 'D', facture: 'F', avoir: 'AV' } as const

/** Numéro suivant, sans trou, dans la transaction en cours. */
export async function nextNumber(tx: any, artisanId: string, type: keyof typeof PREFIX): Promise<string> {
  const year = new Date().getFullYear()
  const [row] = await tx`
    insert into counters (artisan_id, type, year, last) values (${artisanId}, ${type}, ${year}, 1)
    on conflict (artisan_id, type, year) do update set last = counters.last + 1
    returning last`
  return `${PREFIX[type]}-${year}-${String(row.last).padStart(4, '0')}`
}

export function buildSnapshot(a: Artisan, d: Dossier, parentNumber?: string | null): Snapshot {
  return {
    artisan: {
      company_name: a.company_name, contact_name: a.contact_name, phone: a.phone, email: a.email, address: a.address,
      postal_code: a.postal_code, city: a.city, siret: a.siret, legal_form: a.legal_form, vat_number: a.vat_number,
      vat_exempt: a.vat_exempt, insurance: a.insurance, iban: a.iban, legal_mentions: a.legal_mentions,
      payment_terms_days: a.payment_terms_days,
    },
    client: { first_name: d.first_name, last_name: d.last_name, address: d.address, postal_code: d.postal_code, city: d.city },
    aidRate: d.sim_eligible ? (d.sim_rate ?? 0) : 0,
    parentNumber: parentNumber ?? null,
  }
}

/** Toujours filtré par artisan : un artisan ne peut jamais lire les données d'un autre. */
export async function getDossier(artisanId: string, id: string): Promise<Dossier | null> {
  const rows = await sql<Dossier[]>`select * from dossiers where id = ${id} and artisan_id = ${artisanId}`
  return rows[0] ?? null
}

export async function getDoc(artisanId: string, id: string): Promise<Doc | null> {
  const rows = await sql<Doc[]>`select * from documents where id = ${id} and artisan_id = ${artisanId}`
  return rows[0] ? normalize(rows[0]) : null
}

export function normalize(d: Doc): Doc {
  return { ...d, total_ht: Number(d.total_ht), total_tva: Number(d.total_tva), total_ttc: Number(d.total_ttc) }
}

export async function logEvent(artisanId: string, dossierId: string | null, kind: string, message: string) {
  await sql`insert into events (artisan_id, dossier_id, kind, message) values (${artisanId}, ${dossierId}, ${kind}, ${message.slice(0, 1000)})`
}

export const DEFAULT_CATALOG: { label: string; unit: string; unit_price: number; vat_rate: number }[] = [
  { label: 'Dépose de la baignoire existante et évacuation des gravats', unit: 'forfait', unit_price: 45000, vat_rate: 10 },
  { label: "Fourniture et pose d'une douche à l'italienne (receveur extra-plat antidérapant)", unit: 'forfait', unit_price: 240000, vat_rate: 10 },
  { label: 'Paroi de douche fixe en verre sécurit', unit: 'u', unit_price: 65000, vat_rate: 10 },
  { label: 'Siège de douche rabattable', unit: 'u', unit_price: 22000, vat_rate: 5.5 },
  { label: "Barre d'appui murale", unit: 'u', unit_price: 9500, vat_rate: 5.5 },
  { label: 'Mitigeur thermostatique de douche', unit: 'u', unit_price: 28000, vat_rate: 10 },
  { label: 'WC surélevé avec pose', unit: 'u', unit_price: 62000, vat_rate: 5.5 },
  { label: 'Meuble vasque adapté PMR', unit: 'u', unit_price: 89000, vat_rate: 10 },
  { label: 'Revêtement de sol antidérapant', unit: 'm²', unit_price: 8500, vat_rate: 10 },
  { label: 'Faïence murale, fourniture et pose', unit: 'm²', unit_price: 9000, vat_rate: 10 },
  { label: "Élargissement de porte pour passage d'un fauteuil", unit: 'forfait', unit_price: 95000, vat_rate: 10 },
  { label: 'Plomberie : adaptation des alimentations et évacuations', unit: 'forfait', unit_price: 55000, vat_rate: 10 },
  { label: 'Électricité : mise en sécurité et éclairage', unit: 'forfait', unit_price: 38000, vat_rate: 10 },
]

export const DEFAULT_MENTIONS =
  'Gestion des déchets : les déchets de chantier sont triés et déposés en déchetterie professionnelle ; le coût est inclus dans le prix. ' +
  'Les taux de TVA réduits (5,5 % ou 10 %) s’appliquent sous réserve que le client remette l’attestation correspondante (logement achevé depuis plus de 2 ans).'
