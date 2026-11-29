// Barèmes MaPrimeAdapt' (Anah). À METTRE À JOUR CHAQUE 1er JANVIER.
// Source : plafonds de ressources Anah applicables au 1er janvier 2026
// (revenu fiscal de référence de l'année N-1, selon le nombre de personnes du foyer).

export const BAREME_YEAR = 2026

type Grid = { tresModeste: number[]; modeste: number[]; extraTresModeste: number; extraModeste: number }

export const PLAFONDS: { idf: Grid; autres: Grid } = {
  idf: {
    tresModeste: [24031, 35270, 42357, 49455, 56580],
    modeste: [29253, 42933, 51564, 60208, 68877],
    extraTresModeste: 7116,
    extraModeste: 8663,
  },
  autres: {
    tresModeste: [17363, 25393, 30540, 35676, 40835],
    modeste: [22259, 32553, 39148, 45735, 52348],
    extraTresModeste: 5151,
    extraModeste: 6598,
  },
}

/** Plafond de travaux subventionnables, en euros HT. */
export const PLAFOND_TRAVAUX_HT = 22000
export const TAUX = { tres_modeste: 70, modeste: 50, superieur: 0 } as const

export type Category = keyof typeof TAUX
export type Profile = 'age70' | 'age60_autonomie' | 'handicap' | 'aucun'
export type Occupancy = 'proprietaire' | 'locataire_prive' | 'autre'

const IDF = ['75', '77', '78', '91', '92', '93', '94', '95']

export function isIdf(postalCode: string): boolean {
  return IDF.includes(postalCode.trim().slice(0, 2))
}

function plafond(list: number[], extra: number, persons: number): number {
  const n = Math.max(1, Math.floor(persons))
  return n <= 5 ? list[n - 1] : list[4] + (n - 5) * extra
}

export function incomeCategory(rfr: number, persons: number, postalCode: string): Category {
  const g = isIdf(postalCode) ? PLAFONDS.idf : PLAFONDS.autres
  if (rfr <= plafond(g.tresModeste, g.extraTresModeste, persons)) return 'tres_modeste'
  if (rfr <= plafond(g.modeste, g.extraModeste, persons)) return 'modeste'
  return 'superieur'
}

export type SimInput = {
  profile: Profile
  occupancy: Occupancy
  mainResidence: boolean
  persons: number
  rfr: number
  postalCode: string
}

export type SimResult = {
  eligible: boolean
  category: Category
  rate: number
  /** Aide maximale possible, en euros (taux x plafond de travaux). */
  maxAid: number
  reasons: string[]
}

export function simulate(i: SimInput): SimResult {
  const category = incomeCategory(i.rfr, i.persons, i.postalCode)
  const reasons: string[] = []
  if (i.profile === 'aucun')
    reasons.push("L'aide est réservée aux personnes de 70 ans et plus, aux 60-69 ans en perte d'autonomie (GIR 1 à 6) et aux personnes en situation de handicap (taux d'incapacité d'au moins 50 % ou PCH).")
  if (i.occupancy === 'autre') reasons.push("L'aide concerne les propriétaires occupants et les locataires du parc privé.")
  if (!i.mainResidence) reasons.push('Le logement doit être votre résidence principale.')
  if (category === 'superieur') reasons.push("Les revenus de votre foyer dépassent les plafonds de MaPrimeAdapt'.")
  const eligible = reasons.length === 0
  const rate = eligible ? TAUX[category] : 0
  return { eligible, category, rate, maxAid: Math.round((PLAFOND_TRAVAUX_HT * rate) / 100), reasons }
}

/** Estimation de l'aide pour un montant de travaux HT (en centimes). */
export function estimateAid(totalHtCents: number, rate: number): number {
  const base = Math.min(Math.max(totalHtCents, 0), PLAFOND_TRAVAUX_HT * 100)
  return Math.round((base * rate) / 100)
}

export const CATEGORY_LABEL: Record<Category, string> = {
  tres_modeste: 'Revenus très modestes',
  modeste: 'Revenus modestes',
  superieur: 'Revenus au-dessus des plafonds',
}
