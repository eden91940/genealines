// Prénoms proposés par « Qui es-tu ? » (page d'accueil et pastille de l'en-tête de l'arbre) :
// les parents de la racine, leurs enfants, leurs petits-enfants, et les oncles, tantes et conjoints choisis dans `meta.onclesTantes`
// et `meta.conjoints` (`meta.petitsEnfants: false` retire les petits-enfants). Seulement des vivants d'au moins 12 ans : les autres se trouvent par la recherche.
import { trad } from './langue.js';
const AGE_MIN = 12;
// Date incomplète : la fin de l'année ou du mois, pour ne proposer un enfant qu'une fois l'âge sûr. Sans date : proposé.
export function proposable(p, jour = new Date()) {
  if (!p?.vivant) return false;
  const [, a, m = 12, j = 31] = String(p.naissance?.date || '').match(/(\d{4})(?:-(\d\d))?(?:-(\d\d))?/) || [];
  return !a || new Date(+a + AGE_MIN, m - 1, +j) <= jour;
}
export function generationsProches(D, jour) {
  const P = new Map(D.personnes.map(p => [p.id, p])), voulus = ids => ids.filter(id => proposable(P.get(id), jour));
  const enfants = ids => [...new Set(ids.flatMap(p => D.unions.filter(u => u.conjoints.includes(p)).flatMap(u => u.enfants || [])))].filter(id => P.has(id));
  const groupes = l => l.map(([t, ids]) => [t, voulus(ids)]).filter(([, ids]) => ids.length);
  const parents = (D.unions.find(u => (u.enfants || []).includes(D.meta.racine))?.conjoints || []).filter(id => P.has(id));
  // Arbre qui commence : la racine n'a pas encore de parents, elle et les siens se proposent directement
  if (!parents.length) { const r = [D.meta.racine].filter(id => P.has(id)), cs = D.unions.filter(u => u.conjoints.includes(r[0])).flatMap(u => u.conjoints);
    return groupes([[trad('Famille'), [...new Set([...r, ...cs])]], [trad('Enfants'), enfants(r)]]); }
  const e = enfants(parents), ot = voulus(D.meta.onclesTantes || []);
  const titre = ot.every(id => P.get(id).sexe === 'F') ? trad('Tantes') : trad('Oncles et tantes');
  return groupes([[trad('Parents'), parents], [titre, ot], [trad('Enfants'), e], [trad('Conjoints'), D.meta.conjoints || []], [trad('Petits-enfants'), D.meta.petitsEnfants === false ? [] : enfants(e)]]);
}
