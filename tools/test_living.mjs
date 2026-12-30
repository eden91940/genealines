// Test of how the living are shown: node tools/test_living.mjs
// meta.hideLiving false: their facts are shown; true or missing: nothing comes out. Never an estimated year for a living person.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isHidden, prepare } from '../public/js/living.js';
import { estimateYears } from '../public/js/years.js';
import { flagged } from '../public/js/certainty.js';
import { photosOf, unionPhotos } from '../public/js/photos.js';

const content = hideLiving => prepare({ meta: { hideLiving }, people: [
  { id: 'father', sex: 'M', death: { date: '2001' } },
  { id: 'lea', sex: 'F', living: true, birth: { date: '1960-05-02' }, notes: 'to be checked', photos: [{ file: 'img/people/lea-1.jpg' }] },
  { id: 'tom', sex: 'M', living: true, photoConsent: true, photos: [{ file: 'img/people/tom-1.jpg' }] },
], unions: [{ id: 'u', partners: ['father'], children: ['lea', 'tom'] }] });

const couple = { photos: [{ file: 'img/people/father-1.jpg' }, { file: '../x.jpg' }] };
for (const setting of [true, undefined, null, 'false', 0]) {
  const D = content(setting), [father, lea, tom] = D.people, A = estimateYears(D);
  assert.equal(isHidden(lea), true, `hidden if the setting is ${setting}`); assert.equal(isHidden(father), false);
  assert.deepEqual(photosOf(tom), [], 'tree that hides the living: no photo, even with consent');
  assert.deepEqual(unionPhotos(couple, [father, tom]), [], 'nor a couple\'s photo with a hidden living person');
  assert.equal(A.has('lea'), false); assert.equal(A.has('tom'), false);
  assert.match(A.get('father').reason, /death/, 'a hidden living person\'s date is not used to estimate a parent');
  assert.deepEqual(flagged(lea), []);
}
const D = content(false), [father, lea, tom] = D.people, A = estimateYears(D);
assert.equal(isHidden(lea), false);
assert.deepEqual(A.get('lea'), { year: 1960, level: 'read' });
assert.equal(A.has('tom'), false, 'never an estimated year for a living person');
assert.equal(flagged(lea).length, 1);
assert.deepEqual(photosOf(lea), [], 'no photo of a living person without their consent');
assert.equal(photosOf(tom).length, 1, 'photo of a living person who gave their consent');
assert.equal(unionPhotos(couple, [father, tom]).length, 1, 'photo of a couple whose living member gave their consent');
assert.deepEqual(unionPhotos(couple, [tom, lea]), [], 'no couple\'s photo if one of the two did not give their consent');
assert.deepEqual(unionPhotos({}, [father]), []);
assert.equal(isHidden({ living: true }), true, 'unprepared profile: hidden'); assert.equal(isHidden(undefined), false);

// The display code must no longer decide by "living" what is private: these files go through isHidden()
const src = f => readFileSync(new URL(`../public/js/${f}`, import.meta.url), 'utf8');
for (const f of ['site.js', 'home.js', 'slideshow.js']) { assert.match(src(f), /const D = await (loadTree|readJson)\(\);/, `${f}: data prepared on loading`); assert.doesNotMatch(src(f), /family\.json'/, `${f}: no direct read`); }
assert.match(src('tree.js'), /return await translateFamily\(prepare\(await r\.json\(\)\)\)/, 'tree.js prepares the data'); assert.equal(src('tree.js').match(/family\.json'/g).length, 1);
const empties = src('site.js').split('\n').filter(l => /\.living \? (''|\[\]|null)|if \([^)]*\.living\)+ (return|continue)/.test(l) && !/^const yearOrDash|markerDeath|markHtml/.test(l));
assert.deepEqual(empties, [], 'site.js: what is emptied must depend on isHidden()');
console.log('Living people: all good.');
