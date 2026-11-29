// Lecture automatique d'une réponse d'AMO reçue par e-mail.
// Prudence avant tout : en cas de doute (question, négation, futur), on ne change pas le statut
// et l'artisan reçoit simplement le message.

export type AmoVerdict = 'depose' | 'accord' | 'refus' | null

const REFUS = /(refus|rejet|defavorable|ineligible|non eligible|pas eligible|non recevable)/
const ACCORD = /(accord de l'anah|accord anah|accord a ete|accord est|accord recu|accord obtenu|a donne son accord|ont donne leur accord|est accorde|a ete accorde|aide accordee|subvention accordee|notification d'octroi|notification d'attribution|octroi de la subvention|avis favorable|dossier (est |a ete )?(accepte|valide|agree)|agrement (recu|obtenu))/
const DEPOT = /(dossier (est |a ete |a bien ete |bien )?depose|j'ai depose|nous avons depose|avons bien depose|depot (est |a ete )?(effectue|fait|realise)|depose (ce|hier|aujourd'hui|le |aupres|a l'anah|sur)|transmis a l'anah|envoye a l'anah)/
const DOUTE = /(\bpas\b|\bne\b|\bn'|\bni\b|pas encore|en attente|attendons|attends|bientot|prochainement|\bsera\b|\bseront\b|\bva etre\b|\bvais\b|\ballons\b|des que|lorsque|quand |\bsi\b|manque|incomplet)/

/** Garde uniquement ce que l'AMO vient d'écrire (sans le message d'origine cité en dessous). */
export function stripQuoted(text: string): string {
  const lines: string[] = []
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (/^\s*>/.test(line)) continue
    if (/^(le .{0,80}a ecrit|on .{0,80}wrote|-{2,} ?message|de ?:|from ?:|envoye ?:)/i.test(line.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim())) break
    lines.push(line)
  }
  return lines.join('\n').trim()
}

export function classifyAmoReply(text: string): AmoVerdict {
  const clean = stripQuoted(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'")
  let verdict: AmoVerdict = null
  const rank = { depose: 1, accord: 2, refus: 3 } as const
  for (const sentence of clean.split(/(?<=[.!?\n])/)) {
    if (sentence.includes('?')) continue // une question n'est pas une information
    const found: AmoVerdict = REFUS.test(sentence) ? 'refus' : ACCORD.test(sentence) ? 'accord' : DEPOT.test(sentence) ? 'depose' : null
    if (!found) continue
    // « refus » se lit tel quel ; pour le reste, une négation ou un futur dans la phrase annule la lecture.
    if (found !== 'refus' && DOUTE.test(sentence)) continue
    if (found === 'refus' && /(pas de refus|aucun refus|sans refus)/.test(sentence)) continue
    if (!verdict || rank[found] > rank[verdict]) verdict = found
  }
  return verdict
}
