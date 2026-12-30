// Les mots et les accords des liens de parenté, langue par langue ; le calcul du lien est dans parente.js.
// Chaque grammaire donne :
//   nomLien(a, b, sexe, demi)   le mot (« grand-père ») ou null s'il n'y en a pas de simple
//   union(sorte, sexe)          sorte : epoux, exEpoux, compagnon, exCompagnon, exConjoint
//   le(n, sexe, gen)            avec l'article ; gen : complément du nom (« du grand-père », « des Großvaters »)
//   ton(n, sexe, gen)           avec « ton » ; son(n, sexe, sexePossesseur) ; leur(n, sexe)
//   de(prenom)                  « de Lucien », « of Lucien », « di Lucien », « von Lucien »
//   par(n, sexe, tu, prenom, sexeMoi)   « , par ton grand-père Lucien »
//   loin(sorte, sexe, tu, deMoi, n, gen) « ton ancêtre à 6 générations » ; sorte : ancetre, descendant, parent (éloigné)
//   vague(sorte, sexe)          « ancêtre », « descendant », « parent », sans autre précision
//   groupes(n, tu), sesParents  le couple au sommet du chemin ; toi ; court(phrase) : sans le complément (« Grand-père »)
const genre = (sexe, m, f, x = m) => sexe === 'F' ? f : sexe === 'M' ? m : x;
const fem = sexe => sexe === 'F';
// Table commune des mots : listes [masculin, féminin, inconnu] par degré
const table = T => (a, b, sexe, demi = false) => {
  const g = (l, i, d = '') => l[i] ? genre(sexe, ...l[i]) && (d ? T.demi(genre(sexe, ...l[i])) : genre(sexe, ...l[i])) : null;
  if (b === 0) return g(T.haut, a); if (a === 0) return g(T.bas, b);
  if (b === 1) return g(T.oncles, a, demi); if (a === 1) return g(T.neveux, b, demi);
  return a === b ? g(T.cousins, a, demi) : null;
};
const mots = U => (sorte, sexe) => genre(sexe, ...U[sorte]);

// --- Français ---
const VOY = /^[aeéèêiîoôuûh]/i;
const deFr = gn => /^le /.test(gn) ? 'du ' + gn.slice(3) : /^les /.test(gn) ? 'des ' + gn.slice(4) : VOY.test(gn) ? "d'" + gn : 'de ' + gn;
const tonFr = (n, sx) => (fem(sx) && !VOY.test(n) ? 'ta ' : 'ton ') + n, sonFr = (n, sx) => (fem(sx) && !VOY.test(n) ? 'sa ' : 'son ') + n;
const fr = {
  nomLien: table({
    haut: [null, ['père', 'mère', 'parent'], ['grand-père', 'grand-mère', 'grand-parent'], ['arrière-grand-père', 'arrière-grand-mère', 'arrière-grand-parent']],
    bas: [null, ['fils', 'fille', 'enfant'], ['petit-fils', 'petite-fille', 'petit-enfant'], ['arrière-petit-fils', 'arrière-petite-fille', 'arrière-petit-enfant']],
    oncles: [null, ['frère', 'sœur', 'frère ou sœur'], ['oncle', 'tante'], ['grand-oncle', 'grand-tante'], ['arrière-grand-oncle', 'arrière-grand-tante']],
    neveux: [null, null, ['neveu', 'nièce'], ['petit-neveu', 'petite-nièce'], ['arrière-petit-neveu', 'arrière-petite-nièce']],
    cousins: [null, null, ['cousin germain', 'cousine germaine'], ['cousin issu de germain', 'cousine issue de germain']], demi: n => 'demi-' + n }),
  union: mots({ epoux: ['époux', 'épouse', 'conjoint'], exEpoux: ['ex-époux', 'ex-épouse', 'ex-conjoint'], compagnon: ['compagnon', 'compagne', 'conjoint'],
    exCompagnon: ['ancien compagnon', 'ancienne compagne', 'ancien conjoint'], exConjoint: ['ancien conjoint', 'ancienne conjointe'] }),
  le: (n, sx, gen) => { const t = VOY.test(n) ? "l'" + n : (fem(sx) ? 'la ' : 'le ') + n; return gen ? deFr(t) : t; },
  ton: (n, sx, gen) => gen ? deFr(tonFr(n, sx)) : tonFr(n, sx), son: sonFr, leur: n => 'leur ' + n, de: deFr,
  par: (n, sx, tu, prenom) => `, par ${(tu ? tonFr : sonFr)(n, sx)} ${prenom}`,
  loin: (sorte, sx, tu, deMoi, n, gen) => {
    const m = { ancetre: ['ancêtre', 'ancêtre'], descendant: ['descendant', 'descendante'], parent: ['parent éloigné', 'parente éloignée'] }[sorte], x = genre(sx, ...m);
    const t = (tu ? (sorte === 'ancetre' ? 'ton ' + x : tonFr(x, sx)) : `${x} ${deMoi}`) + (n ? ` à ${n} générations` : ''); return gen ? deFr(t) : t; },
  vague: mots({ ancetre: ['ancêtre', 'ancêtre'], descendant: ['descendant', 'descendante'], parent: ['parent', 'parente'] }),
  groupes: (n, tu) => (tu ? 'tes ' : '') + ['parents', 'grands-parents', 'arrière-grands-parents'][n - 1], sesParents: 'ses parents', toi: 'toi',
  court: t => t.replace(/ de .*$/, ''),
};

// --- Anglais ---
const poss = sx => genre(sx, 'his', 'her', 'their');
const en = {
  nomLien: table({
    haut: [null, ['father', 'mother', 'parent'], ['grandfather', 'grandmother', 'grandparent'], ['great-grandfather', 'great-grandmother', 'great-grandparent']],
    bas: [null, ['son', 'daughter', 'child'], ['grandson', 'granddaughter', 'grandchild'], ['great-grandson', 'great-granddaughter', 'great-grandchild']],
    oncles: [null, ['brother', 'sister', 'sibling'], ['uncle', 'aunt'], ['great-uncle', 'great-aunt'], ['great-great-uncle', 'great-great-aunt']],
    neveux: [null, null, ['nephew', 'niece'], ['great-nephew', 'great-niece'], ['great-great-nephew', 'great-great-niece']],
    cousins: [null, null, ['first cousin', 'first cousin'], ['second cousin', 'second cousin']], demi: n => 'half-' + n }),
  union: mots({ epoux: ['husband', 'wife', 'spouse'], exEpoux: ['ex-husband', 'ex-wife', 'ex-spouse'], compagnon: ['partner', 'partner'], exCompagnon: ['former partner', 'former partner'], exConjoint: ['former partner', 'former partner'] }),
  le: (n, sx, gen) => (gen ? 'of the ' : 'the ') + n, ton: (n, sx, gen) => (gen ? 'of your ' : 'your ') + n,
  son: (n, sx, sp) => `${poss(sp)} ${n}`, leur: n => 'their ' + n, de: p => 'of ' + p,
  par: (n, sx, tu, prenom, sm) => `, through ${tu ? 'your' : poss(sm)} ${n} ${prenom}`,
  loin: (sorte, sx, tu, deMoi, n, gen) => { const x = { ancetre: 'ancestor', descendant: 'descendant', parent: 'distant relative' }[sorte];
    return (gen ? 'of ' : '') + (tu ? 'your ' + x : `${x} ${deMoi}`) + (n ? `, ${n} generations ${sorte === 'descendant' ? 'down' : 'back'}` : ''); },
  vague: sorte => ({ ancetre: 'ancestor', descendant: 'descendant', parent: 'relative' })[sorte],
  groupes: (n, tu) => (tu ? 'your ' : '') + ['parents', 'grandparents', 'great-grandparents'][n - 1], sesParents: 'their parents', toi: 'you',
  court: t => t.replace(/ of .*$/, ''),
};

// --- Italien : pas d'article devant « tuo padre », mais « il tuo compagno », « il tuo cugino di secondo grado » ---
const NUS = /^(padre|madre|nonn[oa]|bisnonn[oa]|figli[oa]|nipote|pronipote|fratello|sorella|zi[oa]|prozi[oa]|cugin[oa]|marito|moglie)$/;
const ilIt = (n, sx, gen) => /^[aeiou]/i.test(n) ? (gen ? "dell'" : "l'") + n : (gen ? (fem(sx) ? 'della ' : 'del ') : (fem(sx) ? 'la ' : 'il ')) + n;
const possIt = r => (n, sx, gen) => { const t = `${r}${fem(sx) ? 'a' : 'o'} ${n}`; return NUS.test(n) ? (gen ? 'di ' : '') + t : ilIt(t, sx, gen); };
const tuoIt = possIt('tu'), suoIt = possIt('su');
const it = {
  nomLien: table({
    haut: [null, ['padre', 'madre', 'genitore'], ['nonno', 'nonna'], ['bisnonno', 'bisnonna']],
    bas: [null, ['figlio', 'figlia'], ['nipote', 'nipote'], ['pronipote', 'pronipote']],
    oncles: [null, ['fratello', 'sorella'], ['zio', 'zia'], ['prozio', 'prozia'], ['prozio', 'prozia']],
    neveux: [null, null, ['nipote', 'nipote'], ['pronipote', 'pronipote'], ['pronipote', 'pronipote']],
    cousins: [null, null, ['cugino', 'cugina'], ['cugino di secondo grado', 'cugina di secondo grado']], demi: n => ({ fratello: 'fratellastro', sorella: 'sorellastra' })[n] || n }),
  union: mots({ epoux: ['marito', 'moglie', 'coniuge'], exEpoux: ['ex marito', 'ex moglie', 'ex coniuge'], compagnon: ['compagno', 'compagna'], exCompagnon: ['ex compagno', 'ex compagna'], exConjoint: ['ex compagno', 'ex compagna'] }),
  le: ilIt, ton: tuoIt, son: (n, sx) => suoIt(n, sx), leur: (n, sx) => `${fem(sx) ? 'la' : 'il'} loro ${n}`, de: p => 'di ' + p,
  par: (n, sx, tu, prenom) => `, tramite ${(tu ? tuoIt : suoIt)(n, sx)} ${prenom}`,
  loin: (sorte, sx, tu, deMoi, n, gen) => { const x = genre(sx, ...{ ancetre: ['antenato', 'antenata'], descendant: ['discendente', 'discendente'], parent: ['lontano parente', 'lontana parente'] }[sorte]);
    return (tu ? tuoIt(x, sx, gen) : `${gen ? ilIt(x, sx, true) : x} ${deMoi}`) + (n ? ` a ${n} generazioni di distanza` : ''); },
  vague: mots({ ancetre: ['antenato', 'antenata'], descendant: ['discendente', 'discendente'], parent: ['parente', 'parente'] }),
  groupes: (n, tu) => (tu ? 'i tuoi ' : '') + ['genitori', 'nonni', 'bisnonni'][n - 1], sesParents: 'i suoi genitori', toi: 'tu',
  court: t => t.replace(/ di (?!secondo grado).*$/, ''),
};

// --- Allemand : génitif (« des Großvaters deines Großvaters Lucien »), « von » devant un prénom ---
const flex = (n, sx) => { if (fem(sx)) return n; const [x, ...r] = n.split(' ');
  return [/e$/.test(x) || /Vorfahr$/.test(x) ? x + (/e$/.test(x) ? 'n' : 'en') : /(mann|Mann|ohn|ind)$/.test(x) ? x + 'es' : x + 's', ...r].join(' '); };
const neutre = n => /ind$/.test(n);
const einDe = r => (n, sx, gen) => gen ? `${r}${fem(sx) ? 'er' : 'es'} ${flex(n, sx)}` : `${r}${fem(sx) ? 'e' : ''} ${n}`;
const deinDe = einDe('dein'), derDe = (n, sx, gen) => gen ? `${fem(sx) ? 'der' : 'des'} ${flex(n, sx)}` : `${fem(sx) ? 'die' : neutre(n) ? 'das' : 'der'} ${n}`;
const de_ = {
  nomLien: table({
    haut: [null, ['Vater', 'Mutter', 'Elternteil'], ['Großvater', 'Großmutter', 'Großelternteil'], ['Urgroßvater', 'Urgroßmutter', 'Urgroßelternteil']],
    bas: [null, ['Sohn', 'Tochter', 'Kind'], ['Enkel', 'Enkelin', 'Enkelkind'], ['Urenkel', 'Urenkelin', 'Urenkelkind']],
    oncles: [null, ['Bruder', 'Schwester'], ['Onkel', 'Tante'], ['Großonkel', 'Großtante'], ['Urgroßonkel', 'Urgroßtante']],
    neveux: [null, null, ['Neffe', 'Nichte'], ['Großneffe', 'Großnichte'], ['Urgroßneffe', 'Urgroßnichte']],
    cousins: [null, null, ['Cousin', 'Cousine'], ['Cousin zweiten Grades', 'Cousine zweiten Grades']], demi: n => 'Halb' + n.charAt(0).toLowerCase() + n.slice(1) }),
  union: mots({ epoux: ['Ehemann', 'Ehefrau', 'Ehepartner'], exEpoux: ['Ex-Mann', 'Ex-Frau', 'Ex-Partner'], compagnon: ['Partner', 'Partnerin'], exCompagnon: ['Ex-Partner', 'Ex-Partnerin'], exConjoint: ['Ex-Partner', 'Ex-Partnerin'] }),
  le: derDe, ton: deinDe, son: (n, sx, sp) => einDe(fem(sp) ? 'ihr' : 'sein')(n, sx), leur: (n, sx) => einDe('ihr')(n, sx), de: p => 'von ' + p,
  par: (n, sx, tu, prenom, sm) => `, über ${tu ? 'dein' : fem(sm) ? 'ihr' : 'sein'}${fem(sx) ? 'e' : neutre(n) ? '' : 'en'} ${n} ${prenom}`,
  loin: (sorte, sx, tu, deMoi, n, gen) => {
    const suite = n ? ` vor ${n} Generationen` : '', apres = n ? ` nach ${n} Generationen` : '';
    if (sorte === 'parent') return tu ? (gen ? `${fem(sx) ? 'deiner' : 'deines'} entfernten Verwandten` : fem(sx) ? 'deine entfernte Verwandte' : 'dein entfernter Verwandter')
      : `${gen ? (fem(sx) ? 'der ' : 'des ') : ''}${gen ? 'entfernten Verwandten' : fem(sx) ? 'entfernte Verwandte' : 'entfernter Verwandter'} ${deMoi}`;
    const x = genre(sx, ...(sorte === 'ancetre' ? ['Vorfahr', 'Vorfahrin'] : ['Nachkomme', 'Nachkommin']));
    return (tu ? deinDe(x, sx, gen) : `${gen ? derDe(x, sx, true) : x} ${deMoi}`) + (sorte === 'ancetre' ? suite : apres); },
  vague: mots({ ancetre: ['Vorfahr', 'Vorfahrin'], descendant: ['Nachkomme', 'Nachkommin'], parent: ['Verwandter', 'Verwandte'] }),
  groupes: (n, tu) => (tu ? 'deine ' : '') + ['Eltern', 'Großeltern', 'Urgroßeltern'][n - 1], sesParents: 'die Eltern', toi: 'du',
  court: t => t.replace(/ von .*$/, ''),
};
export const GRAMMAIRES = { fr, en, it, de: de_ };
// Une langue sans grammaire emploie celle de l'anglais
export const grammaire = l => GRAMMAIRES[l] || en;
