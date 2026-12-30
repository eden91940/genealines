// Recherche d'une personne (accueil, arbre, « Qui es-tu ? ») : sans accents, chaque mot saisi doit s'y trouver, dans n'importe
// quel ordre (« henri aubrac » trouve Henri Paul AUBRAC). Les noms qui contiennent la saisie telle quelle passent d'abord.
export const sansAccent = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// textes(p) : les textes où chercher ; les autres prénoms sont ignorés dans « prénom nom »
export function trouver(personnes, saisie, textes) {
  const v = sansAccent(saisie).trim(), mots = v.split(/[\s,]+/).filter(Boolean); if (!mots.length) return [];
  const rang = p => sansAccent(`${p.prenom || ''} ${p.nom || ''}`).includes(v) ? 0 : 1;
  return personnes.filter(p => { const t = sansAccent(textes(p).filter(Boolean).join(' ')); return mots.every(m => t.includes(m)); }).sort((a, b) => rang(a) - rang(b));
}
// Recherche de l'arbre : les personnes trouvées par leur nom, puis les lieux, puis les personnes liées à un lieu trouvé.
// lieux : [{ id, nom, nb }] (nb = personnes du lieu) ; lieuxDe(p) : [{ nom, mort }] (naissance, puis mort)
// Résultat : [{ p }, { lieu }, { p, par }], où « par » est le lieu qui a fait trouver la personne
// Avec une année (« 1921 », « delorme 1921 », ou une décennie : « 192 ») : voir trouverAnnee
export function trouverTout(personnes, lieux, saisie, textes, lieuxDe, faitsDe = () => [], max = 12, maxLieux = 3) {
  const v = sansAccent(saisie).trim(), mots = v.split(/[\s,]+/).filter(Boolean); if (!mots.length) return [];
  const annees = mots.filter(m => /^\d{3,4}$/.test(m));
  if (annees.length) return trouverAnnee(personnes, annees, mots.filter(m => !annees.includes(m)), textes, faitsDe);
  const debut = l => sansAccent(l.nom).startsWith(v) ? 0 : 1;
  const ls = lieux.filter(l => l.nb && mots.every(m => sansAccent(l.nom).includes(m))).sort((a, b) => debut(a) - debut(b) || b.nb - a.nb).slice(0, maxLieux);
  // La place des lieux est réservée : beaucoup d'homonymes ne les font pas disparaître
  const tous = trouver(personnes, v, textes), deja = new Set(tous), parNom = tous.slice(0, max - ls.length);
  const parLieu = trouver(personnes.filter(p => !deja.has(p)), v, p => [...textes(p), ...lieuxDe(p).map(l => l.nom)]).map(p => {
    const t = sansAccent(textes(p).filter(Boolean).join(' ')), reste = mots.filter(m => !t.includes(m));
    return { p, par: lieuxDe(p).find(l => reste.some(m => sansAccent(l.nom).includes(m))) };
  });
  const trouves = [...parNom.map(p => ({ p })), ...ls.map(lieu => ({ lieu })), ...parLieu].slice(0, max);
  // Année en cours de frappe (« delorme 19 ») : on garde les résultats du reste
  if (!trouves.length && mots.length > 1 && /^\d{1,2}$/.test(mots.at(-1))) return trouverTout(personnes, lieux, mots.slice(0, -1).join(' '), textes, lieuxDe, faitsDe, max, maxLieux);
  return trouves;
}
// Personnes ayant un fait daté de cette année ; les autres mots se trouvent dans leur nom ou dans le lieu de ce fait.
// faitsDe(p) : [{ annee, rang, lieu, … }] ; une ligne par personne, avec son fait de plus petit rang. Sans limite de nombre.
// Résultat : [{ p, fait, ici }], où « ici » dit que le lieu du fait a servi à trouver
function trouverAnnee(personnes, annees, mots, textes, faitsDe) {
  const de = (f, a) => String(f.annee).startsWith(a), res = [];
  for (const p of personnes) {
    const faits = faitsDe(p); if (!annees.every(a => faits.some(f => de(f, a)))) continue;
    const t = sansAccent(textes(p).filter(Boolean).join(' ')), reste = mots.filter(m => !t.includes(m));
    const fait = faits.filter(f => de(f, annees[0]) && reste.every(m => sansAccent(f.lieu).includes(m))).sort((a, b) => a.rang - b.rang || a.annee - b.annee)[0];
    if (fait) res.push({ p, fait, ici: reste.length > 0 });
  }
  return res.sort((a, b) => a.fait.rang - b.fait.rang || a.fait.annee - b.fait.annee);
}
