// Applique db/schema.sql sur la base indiquée par DATABASE_URL.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import postgres from 'postgres'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL manquant')
  process.exit(1)
}
const local = /localhost|127\.0\.0\.1/.test(url)
const sql = postgres(url, { ssl: local ? false : 'require', prepare: false, onnotice: () => {} })
const schema = readFileSync(fileURLToPath(new URL('../db/schema.sql', import.meta.url)), 'utf8')
await sql.unsafe(schema)
await sql.end()
console.log('Base de données à jour.')
