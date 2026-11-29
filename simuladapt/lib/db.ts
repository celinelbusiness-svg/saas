import postgres from 'postgres'

type Sql = ReturnType<typeof postgres>
const g = globalThis as unknown as { __sql?: Sql }

function connect(): Sql {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL manquant')
  const local = /localhost|127\.0\.0\.1/.test(url)
  return postgres(url, {
    ssl: local ? false : 'require',
    prepare: false, // compatible avec le pooler Supabase (mode transaction)
    max: 5,
    idle_timeout: 20,
    onnotice: () => {},
  })
}

function client(): Sql {
  g.__sql ??= connect()
  return g.__sql
}

/** Client SQL partagé. Toutes les requêtes sont paramétrées (aucune concaténation de texte). */
export const sql: Sql = new Proxy(function () {} as unknown as Sql, {
  get(_t, prop) {
    const c = client() as any
    const v = c[prop]
    return typeof v === 'function' ? v.bind(c) : v
  },
  apply(_t, _this, args) {
    return (client() as any)(...args)
  },
})
