import test from 'node:test'
import assert from 'node:assert/strict'
import { computeTotals, euros, parseEuros, depositLines, balanceLines, type Line } from '../lib/money.ts'
import { classifyAmoReply } from '../lib/amo-reply.ts'
import { simulate, incomeCategory, estimateAid } from '../lib/baremes.ts'

const lines: Line[] = [
  { label: 'Douche', qty: 1, unit: 'forfait', unitPrice: 450000, vatRate: 10 },
  { label: 'Barre', qty: 3, unit: 'u', unitPrice: 8950, vatRate: 5.5 },
]

test('totaux par taux de TVA', () => {
  const t = computeTotals(lines)
  assert.equal(t.ht, 476850)
  assert.equal(t.tva, 45000 + 1477)
  assert.equal(t.ttc, t.ht + t.tva)
  assert.equal(computeTotals(lines, true).tva, 0)
})

test('format et lecture des montants', () => {
  assert.equal(euros(123456), '1 234,56 €')
  assert.equal(euros(-500), '-5,00 €')
  assert.equal(parseEuros('1 234,50'), 123450)
  assert.equal(parseEuros('12.345'), null)
  assert.equal(parseEuros('abc'), null)
})

test('acompte + solde = total du devis', () => {
  const total = computeTotals(lines)
  const dep = depositLines(lines, 30, 'D-2026-0001')
  const depT = computeTotals(dep)
  const bal = computeTotals(balanceLines(lines, [{ number: 'F-2026-0001', lines: dep }]))
  assert.equal(depT.ht + bal.ht, total.ht)
  assert.ok(Math.abs(depT.ttc + bal.ttc - total.ttc) <= 2)
})

test('catégories de revenus 2026', () => {
  assert.equal(incomeCategory(17363, 1, '33000'), 'tres_modeste')
  assert.equal(incomeCategory(17364, 1, '33000'), 'modeste')
  assert.equal(incomeCategory(22260, 1, '33000'), 'superieur')
  assert.equal(incomeCategory(24031, 1, '75011'), 'tres_modeste')
  assert.equal(incomeCategory(40835 + 5151, 6, '59000'), 'tres_modeste')
  assert.equal(incomeCategory(40835 + 5152, 6, '59000'), 'modeste')
})

test('simulation', () => {
  const ok = simulate({ profile: 'age70', occupancy: 'proprietaire', mainResidence: true, persons: 2, rfr: 24000, postalCode: '44000' })
  assert.deepEqual([ok.eligible, ok.rate, ok.maxAid], [true, 70, 15400])
  const ko = simulate({ profile: 'aucun', occupancy: 'proprietaire', mainResidence: true, persons: 2, rfr: 24000, postalCode: '44000' })
  assert.equal(ko.eligible, false)
  assert.equal(ko.rate, 0)
  assert.equal(estimateAid(3000000, 50), 1100000)
  assert.equal(estimateAid(1000000, 70), 700000)
})

test("lecture des réponses d'AMO", () => {
  assert.equal(classifyAmoReply('Bonjour, le dossier a été déposé ce matin. Cordialement'), 'depose')
  assert.equal(classifyAmoReply("Bonne nouvelle : accord de l'Anah reçu hier, vous pouvez planifier."), 'accord')
  assert.equal(classifyAmoReply("Malheureusement le dossier est refusé par l'Anah."), 'refus')
  assert.equal(classifyAmoReply("Le dossier n'est pas encore déposé, il manque l'avis d'imposition."), null)
  assert.equal(classifyAmoReply("Avez-vous l'accord du client pour la date ?"), null)
  assert.equal(classifyAmoReply("Le dossier sera déposé la semaine prochaine."), null)
  assert.equal(classifyAmoReply("Merci, bien reçu.\n\nLe 3 mars, Durand a écrit :\n> le dossier a été déposé"), null)
  assert.equal(classifyAmoReply("Dossier déposé le 2 mars. Nous attendons l'accord."), 'depose')
})
