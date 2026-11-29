// Test de bout en bout : parcours complet artisan / client / AMO + contrôles de sécurité.
// Usage : BASE_URL=http://localhost:3100 DATABASE_URL=... CRON_SECRET=... node tests/e2e.mjs
import { createRequire } from 'node:module'
import postgres from 'postgres'
import assert from 'node:assert/strict'

// Playwright est installé globalement : NODE_PATH=$(npm root -g)
const { chromium } = createRequire(import.meta.url)('playwright')

const BASE = process.env.BASE_URL ?? 'http://localhost:3100'
const sql = postgres(process.env.DATABASE_URL, { onnotice: () => {} })
const stamp = Date.now()
const email = `artisan${stamp}@exemple.fr`
const step = (s) => console.log('✓', s)

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await ctx.newPage()
const shots = process.env.SHOTS

// 1. Inscription + fiche entreprise
await page.goto(`${BASE}/inscription`)
await page.fill('#company_name', `Bains Sereins ${stamp}`)
await page.fill('#email', email)
await page.fill('#password', 'motdepasse-solide-1')
await page.check('input[name=cgu]')
await page.click('button:has-text("Créer mon compte")')
await page.waitForURL('**/app/bienvenue')
await page.fill('#contact_name', 'Marc Durand')
await page.fill('#phone', '06 12 34 56 78')
await page.fill('#siret', '12345678900011')
await page.fill('#address', '12 rue des Artisans')
await page.fill('#postal_code', '69003')
await page.fill('#city', 'Lyon')
await page.click('button:has-text("C’est parti")')
await page.waitForURL(/\/app$/)
step('inscription et fiche entreprise')
const [artisan] = await sql`select id, slug from artisans where email = ${email}`

// 2. Un particulier remplit le simulateur
const visitor = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
await visitor.goto(`${BASE}/a/${artisan.slug}`)
if (shots) await visitor.screenshot({ path: `${shots}/1-simulateur.png` })
await visitor.check('input[name=profile][value=age70]')
await visitor.click('button:has-text("Continuer")')
await visitor.check('input[name=occupancy][value=proprietaire]')
await visitor.check('input[name=main][value=oui]')
await visitor.click('button:has-text("Continuer")')
await visitor.fill('#persons', '2')
await visitor.fill('#postal_code', '69008')
await visitor.fill('#rfr', '24000')
await visitor.click('button:has-text("Continuer")')
await visitor.check('input[name=project] >> nth=0')
await visitor.click('button:has-text("Continuer")')
await visitor.fill('#first_name', 'Jeanne')
await visitor.fill('#last_name', 'Martin')
await visitor.fill('#email', `jeanne${stamp}@exemple.fr`)
await visitor.fill('#phone', '04 78 00 00 00')
await visitor.fill('#city', 'Lyon')
await visitor.check('input[name=consent]')
await visitor.click('button:has-text("Voir mon résultat")')
await visitor.waitForURL(/res=70/)
assert.match(await visitor.textContent('.result-amount'), /70 %/)
if (shots) await visitor.screenshot({ path: `${shots}/2-resultat.png` })
const [dossier] = await sql`select * from dossiers where artisan_id = ${artisan.id}`
assert.equal(dossier.sim_rate, 70)
step('simulateur : demande créée, aide estimée à 70 %')

// 3. L'artisan crée et envoie le devis
await page.goto(`${BASE}/app`)
assert.ok(await page.locator('.todo:has-text("Envoyer un devis à Jeanne Martin")').count())
if (shots) await page.screenshot({ path: `${shots}/3-tableau-de-bord.png`, fullPage: true })
await page.click('.todo:has-text("Jeanne Martin")')
await page.click('button:has-text("Créer le devis")')
await page.waitForURL('**/app/documents/**')
await page.click('.chip >> nth=0')
await page.click('.chip >> nth=1')
await page.click('.chip >> nth=4')
if (shots) await page.screenshot({ path: `${shots}/4-devis.png`, fullPage: true })
await page.click('button:has-text("Envoyer le devis au client")')
await page.waitForURL(/dossiers\/.*ok=envoye/)
const [quote] = await sql`select * from documents where dossier_id = ${dossier.id} and type = 'devis'`
assert.equal(quote.status, 'envoye')
assert.equal(Number(quote.total_ht), 45000 + 240000 + 9500)
step(`devis ${quote.number} envoyé`)

// 4. Le client accepte en ligne
await visitor.goto(`${BASE}/d/${quote.public_token}`)
await visitor.fill('#name', 'Jeanne Martin')
await visitor.check('input[name=agree]')
if (shots) await visitor.screenshot({ path: `${shots}/5-devis-client.png`, fullPage: true })
await visitor.click('button:has-text("J’accepte le devis")')
await visitor.waitForURL(/ok=accepte/)
const pdf = await visitor.request.get(`${BASE}/d/${quote.public_token}/pdf`)
assert.equal(pdf.status(), 200)
assert.ok((await pdf.body()).subarray(0, 4).toString() === '%PDF')
step('devis accepté en ligne, PDF généré')

// 5. AMO : ajout de l'e-mail -> pièces envoyées -> l'AMO clique
await page.goto(`${BASE}/app/dossiers/${dossier.id}`)
await page.click('summary:has-text("Modifier le client")')
await page.fill('#amo_name', 'Soliha Rhône')
await page.fill('#amo_email', `amo${stamp}@exemple.fr`)
await page.click('form:has(#amo_email) button:has-text("Enregistrer")')
await page.waitForURL(/ok=enregistre/)
const [d2] = await sql`select * from dossiers where id = ${dossier.id}`
assert.equal(d2.amo_status, 'devis_transmis')
const amo = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
await amo.goto(`${BASE}/amo/${d2.amo_token}`)
if (shots) await amo.screenshot({ path: `${shots}/6-amo.png`, fullPage: true })
await amo.fill('#message', 'Dossier complet, déposé ce matin.')
await amo.click('button:has-text("Le dossier est déposé")')
await amo.waitForURL(/ok=depose/)
await amo.click('button:has-text("L’Anah a donné son accord")')
await amo.waitForURL(/ok=accord/)
assert.equal((await sql`select amo_status from dossiers where id = ${dossier.id}`)[0].amo_status, 'accord')
step("AMO : dépôt puis accord enregistrés d'un clic, sans compte")

// 6. Facture
await page.goto(`${BASE}/app/dossiers/${dossier.id}`)
if (shots) await page.screenshot({ path: `${shots}/7-dossier.png`, fullPage: true })
await page.click('button:has-text("Travaux terminés : créer la facture")')
await page.waitForURL('**/app/documents/**')
await page.click('button:has-text("Envoyer la facture au client")')
await page.waitForURL(/ok=envoye/)
const [inv] = await sql`select * from documents where dossier_id = ${dossier.id} and type = 'facture'`
assert.match(inv.number, /^F-\d{4}-0001$/)
assert.equal(Number(inv.total_ttc), Number(quote.total_ttc))
step(`facture ${inv.number} envoyée`)

// 7. Robot de relances (on recule les dates pour simuler le temps qui passe)
const cron = (h) => fetch(`${BASE}/api/cron`, { headers: h })
assert.equal((await cron({})).status, 401)
assert.equal((await cron({ authorization: 'Bearer mauvais-secret-000000000' })).status, 401)
await sql`update documents set due_date = current_date - 2 where id = ${inv.id}`
let res = await (await cron({ authorization: `Bearer ${process.env.CRON_SECRET}` })).json()
assert.equal(res.factures, 1)
res = await (await cron({ authorization: `Bearer ${process.env.CRON_SECRET}` })).json()
assert.equal(res.factures, 0, 'pas de double relance le même jour')
const kinds = (await sql`select kind from emails where dossier_id = ${dossier.id} order by id`).map((r) => r.kind)
for (const k of ['nouveau_lead', 'resultat_simulation', 'devis', 'devis_accepte', 'amo_devis', 'amo_depose', 'amo_accord', 'facture', 'amo_facture', 'relance_facture'])
  assert.ok(kinds.includes(k), `e-mail manquant : ${k}`)
step('robot : relance de facture envoyée une seule fois, accès protégé par secret')

// 8. Paiement
await page.goto(`${BASE}/app/dossiers/${dossier.id}`)
await page.click('button:has-text("J’ai été payé")')
await page.waitForURL(/ok=paye/)
assert.equal((await sql`select status from dossiers where id = ${dossier.id}`)[0].status, 'paye')
step('facture payée, dossier clos')

// 9. Sécurité : cloisonnement entre artisans, accès anonyme, en-têtes
const other = await (await browser.newContext()).newPage()
await other.goto(`${BASE}/inscription`)
await other.fill('#company_name', `Concurrent ${stamp}`)
await other.fill('#email', `autre${stamp}@exemple.fr`)
await other.fill('#password', 'motdepasse-solide-2')
await other.check('input[name=cgu]')
await other.click('button:has-text("Créer mon compte")')
await other.waitForURL('**/app/bienvenue')
assert.equal((await other.goto(`${BASE}/app/dossiers/${dossier.id}`)).status(), 404)
assert.equal((await other.goto(`${BASE}/app/documents/${inv.id}`)).status(), 404)
assert.equal((await other.request.get(`${BASE}/app/documents/${inv.id}/pdf`)).status(), 404)
const anon = await (await browser.newContext()).newPage()
await anon.goto(`${BASE}/app/dossiers/${dossier.id}`)
assert.match(anon.url(), /\/connexion/)
assert.equal((await anon.request.get(`${BASE}/app/documents/${inv.id}/pdf`)).status(), 401)
assert.equal((await anon.goto(`${BASE}/d/${'x'.repeat(43)}`)).status(), 404)
const h = (await anon.goto(`${BASE}/connexion`)).headers()
assert.ok(h['content-security-policy']?.includes("frame-ancestors 'none'"))
assert.equal(h['x-content-type-options'], 'nosniff')
// Mauvais mot de passe puis blocage après trop d'essais
for (let i = 0; i < 9; i++) {
  await anon.goto(`${BASE}/connexion`)
  await anon.fill('#email', email)
  await anon.fill('#password', 'mauvais-mot-de-passe')
  await anon.click('button:has-text("Me connecter")')
  await anon.waitForURL(/e=/)
}
assert.match(anon.url(), /e=trop/)
step('sécurité : cloisonnement, accès anonyme refusé, en-têtes, anti force brute')

await browser.close()
await sql.end()
console.log('\nTous les tests de bout en bout sont passés.')
