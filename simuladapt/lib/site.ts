import { cache } from 'react'
import { headers } from 'next/headers'
import type { Metadata } from 'next'
import { sql } from './db'
import { appUrl } from './mail'
import { zonesOf, type Zone } from './zones'

export type Site = {
  id: string
  company_name: string
  slug: string
  contact_name: string
  phone: string
  email: string
  address: string
  postal_code: string
  city: string
  siret: string
  intro: string
  service_area: string
  site_domain: string | null
  zones: string[]
  years_experience: number
  certifications: string
  google_review_url: string
  hours: string
  photos: { id: string; caption: string }[]
}

/** Données publiques du site d'un artisan (jamais d'information privée). */
export const loadSite = cache(async (slug: string): Promise<Site | null> => {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null
  const rows = await sql<Site[]>`
    select id, company_name, slug, contact_name, phone, email, address, postal_code, city, siret, intro, service_area, site_domain, zones,
      years_experience, certifications, google_review_url, hours
    from artisans where slug = ${slug} and active`
  if (!rows[0]) return null
  const photos = await sql<{ id: string; caption: string }[]>`select id, caption from photos where artisan_id = ${rows[0].id} order by position, created_at limit 12`
  return { ...rows[0], photos }
})

/** Préfixe des liens internes : vide sur le nom de domaine de l'artisan, /a/slug sur la plateforme. */
export async function siteBase(slug: string): Promise<string> {
  return (await headers()).get('x-site-domain') ? '' : `/a/${slug}`
}

/** Adresse canonique d'une page (toujours le nom de domaine de l'artisan s'il en a un). */
export function siteUrl(s: Pick<Site, 'slug' | 'site_domain'>, path = ''): string {
  return s.site_domain ? `https://${s.site_domain}${path || '/'}` : appUrl(`/a/${s.slug}${path}`)
}

export function mainZone(s: Site): Zone | undefined {
  return zonesOf(s.zones)[0]
}

/** « Paris 17e » ou, à défaut de zone choisie, la ville de l'artisan. */
export function placeName(s: Site): string {
  return mainZone(s)?.name ?? s.city ?? ''
}

export function pageMeta(s: Site, path: string, title: string, description: string): Metadata {
  const url = siteUrl(s, path)
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: s.company_name, locale: 'fr_FR', type: 'website' },
    robots: { index: true, follow: true },
  }
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

export const SERVICES: { title: string; text: string }[] = [
  { title: 'Douche de plain-pied', text: 'Remplacement de la baignoire par une douche à l’italienne ou un receveur extra-plat antidérapant, sans marche à enjamber.' },
  { title: 'Barres d’appui et siège de douche', text: 'Des appuis solides, fixés au bon endroit et à la bonne hauteur, et un siège rabattable pour se laver assis.' },
  { title: 'WC surélevé', text: 'Une cuvette rehaussée et des barres de relèvement pour s’asseoir et se relever sans effort.' },
  { title: 'Lavabo et rangements accessibles', text: 'Vasque utilisable assis ou en fauteuil, miroir et rangements à portée de main, mitigeur thermostatique anti-brûlure.' },
  { title: 'Sol antidérapant et éclairage', text: 'Un revêtement qui ne glisse pas, même mouillé, et un éclairage sans zone d’ombre pour éviter les chutes.' },
  { title: 'Porte élargie', text: 'Élargissement du passage ou porte coulissante pour circuler avec un déambulateur ou un fauteuil roulant.' },
]

export function faq(s: Site, place: string): { q: string; a: string }[] {
  return [
    { q: `Combien coûte l’adaptation d’une salle de bain pour une personne âgée ${place ? `à ${place}` : ''} ?`.replace('  ', ' '), a: 'Le prix dépend de l’état de la pièce et des équipements choisis. Le remplacement d’une baignoire par une douche de plain-pied avec barres d’appui se situe le plus souvent entre 4 000 € et 9 000 €. Le devis est gratuit, et MaPrimeAdapt’ peut financer 50 % ou 70 % du montant hors taxes selon vos revenus.' },
    { q: 'Qui peut bénéficier de MaPrimeAdapt’ ?', a: 'Les personnes de 70 ans et plus, les personnes de 60 à 69 ans en perte d’autonomie (GIR 1 à 6) et les personnes en situation de handicap (taux d’incapacité d’au moins 50 % ou bénéficiaires de la PCH), propriétaires occupants ou locataires du parc privé, dont les revenus sont modestes ou très modestes.' },
    { q: 'Combien de temps durent les travaux ?', a: 'Le remplacement d’une baignoire par une douche prend en général 3 à 5 jours ouvrés. Vous gardez l’usage de votre logement pendant le chantier.' },
    { q: 'Dois-je avancer l’argent des travaux ?', a: 'L’aide MaPrimeAdapt’ est versée par l’Anah après les travaux, sur présentation de la facture. Une avance peut être accordée aux ménages aux revenus très modestes. Votre assistant à maîtrise d’ouvrage (AMO) vous accompagne dans ces démarches.' },
    { q: 'Faut-il commencer les travaux avant d’avoir la réponse de l’Anah ?', a: 'Non. Les travaux ne doivent pas commencer avant le dépôt du dossier, et nous vous conseillons d’attendre l’accord de l’Anah. Nous planifions le chantier dès que l’accord est reçu.' },
  ]
}

/** Sérialisation sûre pour une balise <script type="application/ld+json">. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
