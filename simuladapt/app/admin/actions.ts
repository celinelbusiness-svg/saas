'use server'

import { redirect } from 'next/navigation'
import { sql } from '@/lib/db'
import { isUuid, requireAdmin } from '@/lib/auth'
import { checkRanks } from '@/lib/rank'

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max)
const uuid = (f: FormData, k = 'id') => {
  const v = String(f.get(k) ?? '')
  if (!isUuid(v)) redirect('/admin')
  return v
}

export async function setActive(f: FormData) {
  const me = await requireAdmin()
  const id = uuid(f)
  if (id === me.id) redirect('/admin')
  const active = str(f, 'active') === '1'
  await sql`update artisans set active = ${active} where id = ${id}`
  if (!active) await sql`delete from sessions where artisan_id = ${id}` // déconnexion immédiate
  redirect('/admin#artisans')
}

export async function setDomain(f: FormData) {
  await requireAdmin()
  const id = uuid(f)
  const domain = str(f, 'domain', 100).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')
  if (domain && !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain)) redirect('/admin?e=domaine#artisans')
  try {
    await sql`update artisans set site_domain = ${domain || null} where id = ${id}`
  } catch {
    redirect('/admin?e=domaine#artisans')
  }
  redirect('/admin#artisans')
}

export async function addKeyword(f: FormData) {
  await requireAdmin()
  const keyword = str(f, 'keyword', 100).toLowerCase()
  if (keyword.length >= 3) await sql`insert into keywords (artisan_id, keyword) values (${uuid(f, 'artisan_id')}, ${keyword}) on conflict do nothing`
  redirect('/admin#classement')
}

export async function deleteKeyword(f: FormData) {
  await requireAdmin()
  await sql`delete from keywords where id = ${uuid(f)}`
  redirect('/admin#classement')
}

export async function runRanks() {
  await requireAdmin()
  await checkRanks(true)
  redirect('/admin#classement')
}

export async function setRate(f: FormData) {
  await requireAdmin()
  const rate = Math.min(30, Math.max(0, parseFloat(str(f, 'rate', 6).replace(',', '.')) || 0))
  await sql`update artisans set commission_rate = ${rate} where id = ${uuid(f)}`
  redirect('/admin#artisans')
}
