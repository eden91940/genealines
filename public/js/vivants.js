// Vie privée des vivants. Module sans dépendance, partagé par le site et les tests.
// « vivant » dit qu'une personne est en vie (sa place sur le plan, le tutoiement) ; « masqué » dit que ses dates, lieux, mariages
// et récits ne s'affichent pas. meta.masquerVivants vaut false sur le site privé ; toute autre valeur, ou son absence, masque.
export function preparer(D) {
  const cacher = D.meta?.masquerVivants !== false;
  for (const p of D.personnes) p.masque = cacher && !!p.vivant;
  return D;
}
// Fiche non préparée : dans le doute, un vivant est masqué
export const masque = p => p?.masque ?? !!p?.vivant;
