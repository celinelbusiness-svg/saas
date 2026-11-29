import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { sql } from './db'
import { ARTISAN_COLS, type Artisan } from './types'
import { hasAccess, isAdminEmail } from './stripe'

const COOKIE = 'sa_session'
const SESSION_DAYS = 30
const N = 32768

export function newToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

export function sha256(s: string): string {
  return createHash('sha256').update(s).digest('hex')
}

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, 64, { N, r: 8, p: 1, maxmem: 256 * N * 8 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  )
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(password, salt)
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hash] = stored.split('$')
  if (algo !== 'scrypt' || !salt || !hash) return false
  const key = await derive(password, Buffer.from(salt, 'base64'))
  const expected = Buffer.from(hash, 'base64')
  return key.length === expected.length && timingSafeEqual(key, expected)
}

/** Vérification factice : garde un temps de réponse identique quand l'e-mail n'existe pas. */
let dummy: Promise<string> | undefined
export async function fakeVerify(password: string) {
  dummy ??= hashPassword('mot-de-passe-factice')
  await verifyPassword(password, await dummy)
}

export async function createSession(artisanId: string) {
  const token = newToken()
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000)
  await sql`insert into sessions (token_hash, artisan_id, expires_at) values (${sha256(token)}, ${artisanId}, ${expires})`
  const jar = await cookies()
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires,
  })
}

export async function destroySession() {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (token) await sql`delete from sessions where token_hash = ${sha256(token)}`
  jar.delete(COOKIE)
}

export const getArtisan = cache(async (): Promise<Artisan | null> => {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token || token.length > 100) return null
  const rows = await sql<Artisan[]>`
    select ${sql(ARTISAN_COLS.map((c) => `a.${c}`))}
    from sessions s join artisans a on a.id = s.artisan_id
    where s.token_hash = ${sha256(token)} and s.expires_at > now() and a.active`
  return rows[0] ?? null
})

/**
 * À appeler en tête de chaque page et de chaque action de l'espace artisan.
 * Sans abonnement ni période d'essai en cours, l'artisan est renvoyé vers la page d'abonnement.
 */
export async function requireArtisan(allowUnpaid = false): Promise<Artisan> {
  const a = await getArtisan()
  if (!a) redirect('/connexion')
  if (!allowUnpaid && !hasAccess(a)) redirect('/app/abonnement')
  return a
}

/** Espace de pilotage : réservé aux adresses listées dans ADMIN_EMAILS. */
export async function requireAdmin(): Promise<Artisan> {
  const a = await getArtisan()
  if (!a || !isAdminEmail(a.email)) notFound()
  return a
}

export async function clientIp(): Promise<string> {
  const h = await headers()
  return (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? 'inconnue').trim().slice(0, 64)
}

export function isUuid(s: unknown): s is string {
  return typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
}
