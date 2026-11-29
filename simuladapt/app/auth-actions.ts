'use server'

import { redirect } from 'next/navigation'
import { sql } from '@/lib/db'
import { clientIp, createSession, destroySession, fakeVerify, hashPassword, newToken, sha256, verifyPassword } from '@/lib/auth'
import { allow } from '@/lib/rate-limit'
import { appUrl, button, isEmail, layout, p, sendEmail } from '@/lib/mail'
import { DEFAULT_CATALOG, DEFAULT_MENTIONS } from '@/lib/documents'
import { isAdminEmail } from '@/lib/stripe'

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max)

function slugify(s: string): string {
  return (
    s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'artisan'
  )
}

function passwordOk(pw: string): boolean {
  return pw.length >= 10 && pw.length <= 200
}

export async function signup(f: FormData) {
  const ip = await clientIp()
  if (str(f, 'site')) redirect('/inscription?e=robot') // champ piège pour les robots
  if (!(await allow(`signup:${ip}`, 5, 3600))) redirect('/inscription?e=trop')
  const company = str(f, 'company_name', 100)
  const email = str(f, 'email').toLowerCase()
  const password = String(f.get('password') ?? '')
  const required = process.env.SIGNUP_CODE
  if (required && !isAdminEmail(email) && str(f, 'code') !== required) redirect('/inscription?e=code')
  // Une adresse d'administration ne peut être inscrite qu'avec le code secret réservé à cet usage.
  if (isAdminEmail(email) && (!process.env.ADMIN_SIGNUP_CODE || str(f, 'code') !== process.env.ADMIN_SIGNUP_CODE)) redirect('/inscription?e=code')
  if (company.length < 2 || !isEmail(email)) redirect('/inscription?e=champs')
  if (!passwordOk(password)) redirect('/inscription?e=mdp')
  if (f.get('cgu') !== 'on') redirect('/inscription?e=cgu')

  const hash = await hashPassword(password)
  const base = slugify(company)
  let id: string | null = null
  for (let i = 0; i < 5 && !id; i++) {
    const slug = i === 0 ? base : `${base}-${newToken(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`
    try {
      const [row] = await sql<{ id: string }[]>`
        insert into artisans (email, password_hash, company_name, slug, legal_mentions)
        values (${email}, ${hash}, ${company}, ${slug}, ${DEFAULT_MENTIONS}) returning id`
      id = row.id
    } catch (e: any) {
      if (e?.code !== '23505') throw e
      if (String(e.constraint_name).includes('email')) redirect('/inscription?e=existe')
    }
  }
  if (!id) redirect('/inscription?e=champs')
  await sql`insert into catalog_items ${sql(DEFAULT_CATALOG.map((c, i) => ({ ...c, artisan_id: id!, position: i })))}`
  await createSession(id)
  redirect('/app/bienvenue')
}

export async function login(f: FormData) {
  const ip = await clientIp()
  const email = str(f, 'email').toLowerCase()
  const password = String(f.get('password') ?? '').slice(0, 200)
  // Anti force brute : par adresse IP et par compte visé.
  const ok1 = await allow(`login:ip:${ip}`, 20, 900)
  const ok2 = await allow(`login:mail:${email}`, 8, 900)
  if (!ok1 || !ok2) redirect('/connexion?e=trop')
  const [a] = await sql<{ id: string; password_hash: string; active: boolean }[]>`select id, password_hash, active from artisans where email = ${email}`
  if (!a) {
    await fakeVerify(password)
    redirect('/connexion?e=identifiants')
  }
  if (!(await verifyPassword(password, a.password_hash)) || !a.active) redirect('/connexion?e=identifiants')
  await createSession(a.id)
  redirect('/app')
}

export async function logout() {
  await destroySession()
  redirect('/')
}

export async function forgotPassword(f: FormData) {
  const ip = await clientIp()
  const email = str(f, 'email').toLowerCase()
  if (await allow(`forgot:${ip}`, 5, 3600)) {
    const [a] = await sql<{ id: string }[]>`select id from artisans where email = ${email} and active`
    if (a && (await allow(`forgot:mail:${email}`, 3, 3600))) {
      const token = newToken()
      await sql`insert into password_resets (token_hash, artisan_id, expires_at) values (${sha256(token)}, ${a.id}, now() + interval '1 hour')`
      await sendEmail({
        artisanId: a.id, kind: 'mot_de_passe', to: email, sensitive: true, subject: 'Réinitialiser votre mot de passe SimulAdapt',
        html: layout(
          p('Vous avez demandé à changer votre mot de passe. Ce lien est valable 1 heure et ne fonctionne qu\'une fois.') +
            button(appUrl(`/reinitialiser/${token}`), 'Choisir un nouveau mot de passe') +
            p("Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail."),
          'SimulAdapt',
        ),
      })
    }
  }
  // Réponse identique que le compte existe ou non (on ne révèle pas quels e-mails sont inscrits).
  redirect('/mot-de-passe-oublie?ok=1')
}

export async function resetPassword(f: FormData) {
  const token = str(f, 'token', 100)
  const password = String(f.get('password') ?? '')
  const ip = await clientIp()
  if (!(await allow(`reset:${ip}`, 10, 3600))) redirect('/connexion?e=trop')
  if (!passwordOk(password)) redirect(`/reinitialiser/${encodeURIComponent(token)}?e=mdp`)
  const hash = await hashPassword(password)
  const done = await sql.begin(async (tx: any) => {
    const [r] = await tx`update password_resets set used_at = now() where token_hash = ${sha256(token)} and used_at is null and expires_at > now() returning artisan_id`
    if (!r) return false
    await tx`update artisans set password_hash = ${hash} where id = ${r.artisan_id}`
    await tx`delete from sessions where artisan_id = ${r.artisan_id}` // déconnecte tous les appareils
    return true
  })
  redirect(done ? '/connexion?ok=mdp' : '/mot-de-passe-oublie?e=lien')
}
