// Test de l'affichage des vivants : node outils/tester_vivants.mjs
// meta.masquerVivants à false : leurs faits se montrent ; à true ou absent : rien ne sort. Jamais d'année estimée pour un vivant.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { masque, preparer } from '../public/js/vivants.js';
import { estimerAnnees } from '../public/js/annees.js';
import { signalements } from '../public/js/certitude.js';
import { photosDe, photosUnion } from '../public/js/photos.js';

const donnees = masquerVivants => preparer({ meta: { masquerVivants }, personnes: [
  { id: 'pere', sexe: 'M', deces: { date: '2001' } },
  { id: 'lea', sexe: 'F', vivant: true, naissance: { date: '1960-05-02' }, notes: 'à vérifier', photos: [{ fichier: 'img/personnes/lea-1.jpg' }] },
  { id: 'tom', sexe: 'M', vivant: true, accordPhotos: true, photos: [{ fichier: 'img/personnes/tom-1.jpg' }] },
], unions: [{ id: 'u', conjoints: ['pere'], enfants: ['lea', 'tom'] }] });

const couple = { photos: [{ fichier: 'img/personnes/pere-1.jpg' }, { fichier: '../x.jpg' }] };
for (const reglage of [true, undefined, null, 'false', 0]) {
  const D = donnees(reglage), [pere, lea, tom] = D.personnes, A = estimerAnnees(D);
  assert.equal(masque(lea), true, `masqué si le réglage vaut ${reglage}`); assert.equal(masque(pere), false);
  assert.deepEqual(photosDe(tom), [], 'arbre qui masque les vivants : pas de photo, même avec accord');
  assert.deepEqual(photosUnion(couple, [pere, tom]), [], 'ni de photo de couple avec un vivant masqué');
  assert.equal(A.has('lea'), false); assert.equal(A.has('tom'), false);
  assert.match(A.get('pere').raison, /décès/, 'la date d\'un vivant masqué ne sert pas à estimer un parent');
  assert.deepEqual(signalements(lea), []);
}
const D = donnees(false), [pere, lea, tom] = D.personnes, A = estimerAnnees(D);
assert.equal(masque(lea), false);
assert.deepEqual(A.get('lea'), { annee: 1960, niveau: 'lu' });
assert.equal(A.has('tom'), false, 'jamais d\'année estimée pour un vivant');
assert.equal(signalements(lea).length, 1);
assert.deepEqual(photosDe(lea), [], 'pas de photo de vivant sans son accord');
assert.equal(photosDe(tom).length, 1, 'photo d\'un vivant qui a donné son accord');
assert.equal(photosUnion(couple, [pere, tom]).length, 1, 'photo d\'un couple dont le vivant a donné son accord');
assert.deepEqual(photosUnion(couple, [tom, lea]), [], 'pas de photo de couple si l\'un des deux n\'a pas donné son accord');
assert.deepEqual(photosUnion({}, [pere]), []);
assert.equal(masque({ vivant: true }), true, 'fiche non préparée : masquée'); assert.equal(masque(undefined), false);

// Le code d'affichage ne doit plus décider par « vivant » de ce qui est privé : ces fichiers passent par masque()
const src = f => readFileSync(new URL(`../public/js/${f}`, import.meta.url), 'utf8');
for (const f of ['site.js', 'accueil.js', 'diaporama.js']) { assert.match(src(f), /const D = await (chargerArbre|lireJson)\(\);/, `${f} : données préparées au chargement`); assert.doesNotMatch(src(f), /famille\.json'/, `${f} : aucune lecture directe`); }
assert.match(src('arbre.js'), /return traduireFamille\(preparer\(await r\.json\(\)\)\)/, 'arbre.js prépare les données'); assert.equal(src('arbre.js').match(/famille\.json'/g).length, 1);
const vides = src('site.js').split('\n').filter(l => /\.vivant \? (''|\[\]|null)|if \([^)]*\.vivant\)+ (return|continue)/.test(l) && !/^const anOuTiret|repMort|marqueHtml/.test(l));
assert.deepEqual(vides, [], 'site.js : ce qui est vidé doit dépendre de masque()');
console.log('Vivants : tout est bon.');
