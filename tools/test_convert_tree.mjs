// Converting a tree from version 1: node tools/test_convert_tree.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { convert, convertBack, convertFile } from './convert_tree.mjs';

const OLD = {
  meta: { titre: 'X, Y', racine: 'x-a-1900', masquerVivants: true, contactNom: 'Ana', familles: { nom: { couleur: '#123456', description: 'd' } }, autresArbres: { autre: { familles: { X: { couleur: '#123456' } } } } },
  lieux: { nom: { nom: 'Lyon', detail: 'Rhône', pays: 'FR', lat: 1, lon: 2 } },
  personnes: [
    { id: 'x-a-1900', prenom: 'A', nom: 'X', sexe: 'M', naissance: { date: '1900', lieu: 'nom', acte: { source: 's', cote: 'c', vue: '7', url: 'u' }, temoins: ['y-b'] },
      evenements: [{ type: 'recensement', date: '1901' }, { type: 'autre' }, { type: 'profession' }], anecdotes: [{ titre: 't', texte: 'le nom, la vue' }], details: { nom: 'v', Cote: 'w' },
      photos: [{ fichier: 'img/personnes/x-a-1900-1.jpg', legende: 'l' }], profession: 'nom' },
    { id: 'y-b', prenom: 'B', nom: 'Y', vivant: true, accordPhotos: true },
  ],
  unions: [{ id: 'u', conjoints: ['x-a-1900', 'y-b'], nonMaries: true, mariage: { date: '1920', notaire: 'N' }, enfants: [] }],
};

test('fields renamed, texts, ids and free labels untouched', () => {
  const N = convert(OLD), [a, b] = N.people;
  assert.deepEqual([a.surname, a.birth.place, a.birth.record, a.birth.witnesses], ['X', 'nom', { source: 's', reference: 'c', image: '7', url: 'u' }, ['y-b']]);
  assert.deepEqual(N.places, { nom: { name: 'Lyon', detail: 'Rhône', country: 'FR', lat: 1, lon: 2 } });
  assert.deepEqual(N.meta.families, { nom: { color: '#123456', description: 'd' } });
  assert.deepEqual(a.events.map(e => e.type), ['census', 'other', 'occupation']);
  assert.deepEqual(a.stories, [{ title: 't', text: 'le nom, la vue' }]); assert.deepEqual(a.details, { nom: 'v', Cote: 'w' });
  assert.equal(a.photos[0].file, 'img/people/x-a-1900-1.jpg'); assert.equal(a.occupation, 'nom');
  assert.deepEqual([b.living, b.photoConsent, N.meta.hideLiving], [true, true, true]);
  assert.deepEqual(convertBack(N), OLD);
});

test('file written with its language; refused if something would be lost', () => {
  const T = mkdtempSync(join(tmpdir(), 'convert-')), from = join(T, 'a.json'), to = join(T, 'b.json');
  try {
    writeFileSync(from, JSON.stringify({ ...OLD, meta: { ...OLD.meta, inconnu: 1 } }));
    assert.deepEqual(convertFile(from, to, 'it').unknown, ['inconnu']); assert.equal(JSON.parse(readFileSync(to)).meta.language, 'it');
    // Two fields that would become one
    rmSync(to); writeFileSync(from, JSON.stringify({ ...OLD, personnes: [{ id: 'z', prenom: 'A', firstName: 'B' }] }));
    assert.throws(() => convertFile(from, to), /lose information/); assert.ok(!existsSync(to));
  } finally { rmSync(T, { recursive: true, force: true }); }
});
