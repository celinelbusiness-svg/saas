import type { Line } from './money'

export type Artisan = {
  id: string
  email: string
  company_name: string
  slug: string
  contact_name: string
  phone: string
  address: string
  postal_code: string
  city: string
  siret: string
  legal_form: string
  vat_number: string
  vat_exempt: boolean
  insurance: string
  iban: string
  intro: string
  service_area: string
  default_amo_name: string
  default_amo_email: string
  quote_validity_days: number
  payment_terms_days: number
  legal_mentions: string
  reminders_client: boolean
  reminders_amo: boolean
  weekly_digest: boolean
  onboarded: boolean
  active: boolean
  site_domain: string | null
  zones: string[]
  years_experience: number
  certifications: string
  google_review_url: string
  hours: string
  stripe_customer_id: string | null
  subscription_status: string
  trial_ends_at: Date
  current_period_end: Date | null
  created_at: Date
}

export type Dossier = {
  id: string
  artisan_id: string
  source: string
  status: string
  first_name: string
  last_name: string
  email: string
  phone: string
  address: string
  postal_code: string
  city: string
  project: string
  notes: string
  sim_eligible: boolean | null
  sim_category: string | null
  sim_rate: number | null
  sim_age_bracket: string | null
  sim_household: number | null
  sim_occupancy: string | null
  amo_name: string
  amo_email: string
  amo_token: string
  amo_status: string
  amo_reminder_count: number
  amo_last_email_at: Date | null
  amo_paused: boolean
  no_aid: boolean
  amo_status_at: Date | null
  archived: boolean
  created_at: Date
}

export type Snapshot = {
  artisan: Pick<
    Artisan,
    | 'company_name' | 'contact_name' | 'phone' | 'email' | 'address' | 'postal_code' | 'city' | 'siret'
    | 'legal_form' | 'vat_number' | 'vat_exempt' | 'insurance' | 'iban' | 'legal_mentions' | 'payment_terms_days'
  >
  client: Pick<Dossier, 'first_name' | 'last_name' | 'address' | 'postal_code' | 'city'>
  aidRate: number
  parentNumber?: string | null
}

export type Doc = {
  id: string
  artisan_id: string
  dossier_id: string
  type: 'devis' | 'facture' | 'avoir'
  number: string | null
  status: string
  title: string
  lines: Line[]
  total_ht: number
  total_tva: number
  total_ttc: number
  issue_date: Date
  valid_until: Date | null
  due_date: Date | null
  show_aid: boolean
  parent_id: string | null
  invoice_kind: string | null
  public_token: string
  snapshot: Snapshot | null
  sent_at: Date | null
  viewed_at: Date | null
  accepted_at: Date | null
  accepted_name: string | null
  accepted_ip: string | null
  refused_at: Date | null
  paid_at: Date | null
  reminder_count: number
  last_reminder_at: Date | null
  created_at: Date
}

export const ARTISAN_COLS = [
  'id', 'email', 'company_name', 'slug', 'contact_name', 'phone', 'address', 'postal_code', 'city', 'siret', 'legal_form',
  'vat_number', 'vat_exempt', 'insurance', 'iban', 'intro', 'service_area', 'default_amo_name', 'default_amo_email',
  'quote_validity_days', 'payment_terms_days', 'legal_mentions', 'reminders_client', 'reminders_amo', 'weekly_digest',
  'onboarded', 'active', 'site_domain', 'zones', 'years_experience', 'certifications', 'google_review_url', 'hours',
  'stripe_customer_id', 'subscription_status', 'trial_ends_at', 'current_period_end', 'created_at',
] as const

export const STATUS_LABEL: Record<string, string> = {
  nouveau: 'Nouveau',
  devis_envoye: 'Devis envoyé',
  devis_accepte: 'Devis accepté',
  facture: 'Facturé',
  paye: 'Payé',
  perdu: 'Sans suite',
}

export const AMO_LABEL: Record<string, string> = {
  aucun: 'Pas encore contacté',
  devis_transmis: 'Devis transmis',
  depose: 'Dossier déposé à l’Anah',
  accord: 'Accord de l’Anah',
  refus: 'Refus de l’Anah',
}

export const DOC_STATUS_LABEL: Record<string, string> = {
  brouillon: 'Brouillon',
  envoye: 'Envoyé',
  accepte: 'Accepté',
  refuse: 'Refusé',
  paye: 'Payée',
  annule: 'Annulée',
}
