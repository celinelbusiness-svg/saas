// Zones d'intervention : une page locale par zone réellement desservie par l'artisan.
// Chaque page a un contenu propre (quartiers, type d'immeubles, contraintes de chantier)
// pour ne pas être une simple copie d'une autre — Google pénalise les pages « satellites » identiques.

export type Zone = {
  slug: string
  name: string // « Paris 17e »
  full: string // « 17e arrondissement de Paris »
  inName: string // « dans le 17e arrondissement »
  postal: string
  quartiers: string[]
  habitat: string
  chantier: string
  near: string[]
}

const ORD = (n: number) => (n === 1 ? '1er' : `${n}e`)

type Raw = [n: number, quartiers: string[], habitat: string, chantier: string, near: string[]]

const HAUSSMANN = 'Les immeubles en pierre de taille de la fin du XIXe siècle y sont nombreux : salles de bain souvent étroites, tout en longueur, avec une baignoire en fonte et des évacuations d’origine.'
const ANCIEN = 'Le bâti y est très ancien : petites surfaces, planchers en bois, pièces d’eau créées après coup et rarement pensées pour une personne à mobilité réduite.'
const MIXTE = 'On y trouve à la fois des immeubles anciens et des résidences des années 1960 à 1980 : baignoires sabot, salles de bain sans fenêtre et colonnes d’évacuation communes y sont courantes.'
const RECENT = 'Les résidences des années 1960 à 1990 y sont nombreuses : salles de bain compactes, baignoire encastrée et gaines techniques communes à tout l’immeuble.'

const C_COPRO = 'Avant de remplacer une baignoire par une douche de plain-pied, nous vérifions la hauteur disponible pour l’évacuation et, si la colonne commune est concernée, nous préparons la demande à adresser au syndic.'
const C_PLANCHER = 'Sur plancher bois, un receveur extra-plat posé sur une étanchéité renforcée évite de toucher à la structure : c’est la solution que nous retenons le plus souvent dans ces immeubles.'
const C_ACCES = 'Escaliers étroits, ascenseur de petite taille, stationnement difficile : nous organisons l’approvisionnement et l’évacuation des gravats pour que le chantier dure le moins longtemps possible.'
const C_GAINE = 'Les gaines techniques communes imposent de conserver l’emplacement des évacuations : nous choisissons un receveur adapté plutôt que de déplacer les réseaux, ce qui raccourcit le chantier.'

const PARIS: Raw[] = [
  [1, ['Saint-Germain-l’Auxerrois', 'Les Halles', 'Palais-Royal', 'Place-Vendôme'], ANCIEN, C_PLANCHER, ['paris-2', 'paris-8', 'paris-4']],
  [2, ['Gaillon', 'Vivienne', 'Mail', 'Bonne-Nouvelle'], ANCIEN, C_ACCES, ['paris-1', 'paris-3', 'paris-9']],
  [3, ['Arts-et-Métiers', 'Enfants-Rouges', 'Archives', 'Sainte-Avoye'], ANCIEN, C_PLANCHER, ['paris-4', 'paris-2', 'paris-11']],
  [4, ['Saint-Merri', 'Saint-Gervais', 'Arsenal', 'Notre-Dame'], ANCIEN, C_ACCES, ['paris-3', 'paris-1', 'paris-5']],
  [5, ['Saint-Victor', 'Jardin-des-Plantes', 'Val-de-Grâce', 'Sorbonne'], ANCIEN, C_PLANCHER, ['paris-6', 'paris-13', 'paris-4']],
  [6, ['Monnaie', 'Odéon', 'Notre-Dame-des-Champs', 'Saint-Germain-des-Prés'], HAUSSMANN, C_COPRO, ['paris-5', 'paris-7', 'paris-14']],
  [7, ['Saint-Thomas-d’Aquin', 'Invalides', 'École-Militaire', 'Gros-Caillou'], HAUSSMANN, C_COPRO, ['paris-6', 'paris-15', 'paris-8']],
  [8, ['Champs-Élysées', 'Faubourg-du-Roule', 'Madeleine', 'Europe'], HAUSSMANN, C_COPRO, ['paris-17', 'paris-9', 'paris-16']],
  [9, ['Saint-Georges', 'Chaussée-d’Antin', 'Faubourg-Montmartre', 'Rochechouart'], HAUSSMANN, C_PLANCHER, ['paris-8', 'paris-18', 'paris-17']],
  [10, ['Saint-Vincent-de-Paul', 'Porte-Saint-Denis', 'Porte-Saint-Martin', 'Hôpital-Saint-Louis'], MIXTE, C_ACCES, ['paris-9', 'paris-11', 'paris-19']],
  [11, ['Folie-Méricourt', 'Saint-Ambroise', 'Roquette', 'Sainte-Marguerite'], MIXTE, C_PLANCHER, ['paris-10', 'paris-12', 'paris-20']],
  [12, ['Bel-Air', 'Picpus', 'Bercy', 'Quinze-Vingts'], MIXTE, C_GAINE, ['paris-11', 'paris-20', 'paris-13']],
  [13, ['Salpêtrière', 'Gare', 'Maison-Blanche', 'Croulebarbe'], RECENT, C_GAINE, ['paris-5', 'paris-14', 'paris-12']],
  [14, ['Montparnasse', 'Parc-de-Montsouris', 'Petit-Montrouge', 'Plaisance'], MIXTE, C_COPRO, ['paris-13', 'paris-15', 'paris-6']],
  [15, ['Saint-Lambert', 'Necker', 'Grenelle', 'Javel'], MIXTE, C_GAINE, ['paris-14', 'paris-7', 'paris-16']],
  [16, ['Auteuil', 'Muette', 'Porte-Dauphine', 'Chaillot'], HAUSSMANN, C_COPRO, ['paris-17', 'paris-8', 'paris-15']],
  [17, ['Ternes', 'Plaine-de-Monceaux', 'Batignolles', 'Épinettes'], 'Des immeubles haussmanniens des Ternes et de la Plaine-de-Monceaux aux immeubles plus modestes des Batignolles et des Épinettes, les salles de bain sont souvent étroites, avec baignoire en fonte et évacuations d’origine.', C_COPRO, ['paris-8', 'paris-18', 'paris-16', 'levallois-perret', 'clichy', 'neuilly-sur-seine']],
  [18, ['Grandes-Carrières', 'Clignancourt', 'Goutte-d’Or', 'La Chapelle'], MIXTE, C_ACCES, ['paris-17', 'paris-9', 'paris-19', 'saint-ouen']],
  [19, ['La Villette', 'Pont-de-Flandre', 'Amérique', 'Combat'], RECENT, C_GAINE, ['paris-18', 'paris-20', 'paris-10']],
  [20, ['Belleville', 'Saint-Fargeau', 'Père-Lachaise', 'Charonne'], MIXTE, C_ACCES, ['paris-19', 'paris-11', 'paris-12']],
]

const COMMUNES: Zone[] = [
  { slug: 'levallois-perret', name: 'Levallois-Perret', full: 'Levallois-Perret', inName: 'à Levallois-Perret', postal: '92300', quartiers: [], habitat: MIXTE, chantier: C_GAINE, near: ['paris-17', 'clichy', 'neuilly-sur-seine'] },
  { slug: 'clichy', name: 'Clichy', full: 'Clichy', inName: 'à Clichy', postal: '92110', quartiers: [], habitat: MIXTE, chantier: C_ACCES, near: ['paris-17', 'levallois-perret', 'saint-ouen'] },
  { slug: 'neuilly-sur-seine', name: 'Neuilly-sur-Seine', full: 'Neuilly-sur-Seine', inName: 'à Neuilly-sur-Seine', postal: '92200', quartiers: [], habitat: HAUSSMANN, chantier: C_COPRO, near: ['paris-17', 'paris-16', 'levallois-perret'] },
  { slug: 'saint-ouen', name: 'Saint-Ouen-sur-Seine', full: 'Saint-Ouen-sur-Seine', inName: 'à Saint-Ouen-sur-Seine', postal: '93400', quartiers: [], habitat: RECENT, chantier: C_GAINE, near: ['paris-17', 'paris-18', 'clichy'] },
]

export const ZONES: Zone[] = [
  ...PARIS.map(([n, quartiers, habitat, chantier, near]): Zone => ({
    slug: `paris-${n}`,
    name: `Paris ${ORD(n)}`,
    full: `${ORD(n)} arrondissement de Paris`,
    inName: `dans le ${ORD(n)} arrondissement`,
    postal: `750${String(n).padStart(2, '0')}`,
    quartiers,
    habitat,
    chantier,
    near,
  })),
  ...COMMUNES,
]

const BY_SLUG = new Map(ZONES.map((z) => [z.slug, z]))

export function zone(slug: string): Zone | undefined {
  return BY_SLUG.get(slug)
}

/** Zones choisies par l'artisan, dans l'ordre où il les a cochées (la première est sa zone principale). */
export function zonesOf(slugs: string[] | null | undefined): Zone[] {
  return (slugs ?? []).map((s) => BY_SLUG.get(s)).filter((z): z is Zone => Boolean(z))
}

/** Zones proposées par défaut à partir du code postal de l'artisan. */
export function defaultZones(postalCode: string): string[] {
  const home = ZONES.find((z) => z.postal === postalCode.trim())
  return home ? [home.slug, ...home.near.filter((s) => BY_SLUG.has(s))] : []
}
