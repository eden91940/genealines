// The words and agreements of kinship, language by language; the link itself is computed in kinship.js.
// Each grammar gives:
//   linkName(a, b, sex, demi)   the word ("grandfather") or null if there is no simple one
//   union(kindOf, sex)          kindOf: husbandOrWife, exHusbandOrWife, partner, exPartner, exSpouse
//   the(n, sex, gen)            with the article; gen: complement of a noun ("of the grandfather", "des Großvaters")
//   your(n, sex, gen)           with "your"; possessive(n, sex, ownerSex); their(n, sex)
//   of(firstName)               "of Lucien", "de Lucien", "di Lucien", "von Lucien"
//   by(n, sex, you, firstName, mySex)   ", through your grandfather Lucien"
//   far(kindOf, sex, you, ofMe, n, gen) "your ancestor, 6 generations back"; kindOf: ancestor, descendant, parent (distant relative)
//   vague(kindOf, sex)          "ancestor", "descendant", "relative", without further detail
//   groups(n, you), theirParents  the couple at the top of the path; you; short(phrase): without the complement ("Grandfather")
const gender = (sex, m, f, x = m) => sex === 'F' ? f : sex === 'M' ? m : x;
const fem = sex => sex === 'F';
// Shared table of the words: lists [male, female, unknown] by degree
const table = T => (a, b, sex, half = false) => {
  const g = (l, i, d = '') => l[i] ? gender(sex, ...l[i]) && (d ? T.half(gender(sex, ...l[i])) : gender(sex, ...l[i])) : null;
  if (b === 0) return g(T.topY, a); if (a === 0) return g(T.bottom, b);
  if (b === 1) return g(T.uncles, a, half); if (a === 1) return g(T.nephews, b, half);
  return a === b ? g(T.cousins, a, half) : null;
};
const words = U => (kindOf, sex) => gender(sex, ...U[kindOf]);

// --- French ---
const VOY = /^[aeéèêiîoôuûh]/i;
const deFr = gn => /^le /.test(gn) ? 'du ' + gn.slice(3) : /^les /.test(gn) ? 'des ' + gn.slice(4) : VOY.test(gn) ? "d'" + gn : 'de ' + gn;
const tonFr = (n, sx) => (fem(sx) && !VOY.test(n) ? 'ta ' : 'ton ') + n, sonFr = (n, sx) => (fem(sx) && !VOY.test(n) ? 'sa ' : 'son ') + n;
const fr = {
  linkName: table({
    topY: [null, ['père', 'mère', 'parent'], ['grand-père', 'grand-mère', 'grand-parent'], ['arrière-grand-père', 'arrière-grand-mère', 'arrière-grand-parent']],
    bottom: [null, ['fils', 'fille', 'enfant'], ['petit-fils', 'petite-fille', 'petit-enfant'], ['arrière-petit-fils', 'arrière-petite-fille', 'arrière-petit-enfant']],
    uncles: [null, ['frère', 'sœur', 'frère ou sœur'], ['oncle', 'tante'], ['grand-oncle', 'grand-tante'], ['arrière-grand-oncle', 'arrière-grand-tante']],
    nephews: [null, null, ['neveu', 'nièce'], ['petit-neveu', 'petite-nièce'], ['arrière-petit-neveu', 'arrière-petite-nièce']],
    cousins: [null, null, ['cousin germain', 'cousine germaine'], ['cousin issu de germain', 'cousine issue de germain']], half: n => 'demi-' + n }),
  union: words({ husbandOrWife: ['époux', 'épouse', 'conjoint'], exHusbandOrWife: ['ex-époux', 'ex-épouse', 'ex-conjoint'], partner: ['compagnon', 'compagne', 'conjoint'],
    exPartner: ['ancien compagnon', 'ancienne compagne', 'ancien conjoint'], exSpouse: ['ancien conjoint', 'ancienne conjointe'] }),
  the: (n, sx, gen) => { const t = VOY.test(n) ? "l'" + n : (fem(sx) ? 'la ' : 'le ') + n; return gen ? deFr(t) : t; },
  your: (n, sx, gen) => gen ? deFr(tonFr(n, sx)) : tonFr(n, sx), possessive: sonFr, their: n => 'leur ' + n, of: deFr,
  by: (n, sx, you, firstName) => `, par ${(you ? tonFr : sonFr)(n, sx)} ${firstName}`,
  far: (kindOf, sx, you, ofMe, n, gen) => {
    const m = { ancestor: ['ancêtre', 'ancêtre'], descendant: ['descendant', 'descendante'], parent: ['parent éloigné', 'parente éloignée'] }[kindOf], x = gender(sx, ...m);
    const t = (you ? (kindOf === 'ancestor' ? 'ton ' + x : tonFr(x, sx)) : `${x} ${ofMe}`) + (n ? ` à ${n} générations` : ''); return gen ? deFr(t) : t; },
  vague: words({ ancestor: ['ancêtre', 'ancêtre'], descendant: ['descendant', 'descendante'], parent: ['parent', 'parente'] }),
  groups: (n, you) => (you ? 'tes ' : '') + ['parents', 'grands-parents', 'arrière-grands-parents'][n - 1], theirParents: 'ses parents', you: 'toi',
  short: t => t.replace(/ de .*$/, ''),
};

// --- English ---
const poss = sx => gender(sx, 'his', 'her', 'their');
const en = {
  linkName: table({
    topY: [null, ['father', 'mother', 'parent'], ['grandfather', 'grandmother', 'grandparent'], ['great-grandfather', 'great-grandmother', 'great-grandparent']],
    bottom: [null, ['son', 'daughter', 'child'], ['grandson', 'granddaughter', 'grandchild'], ['great-grandson', 'great-granddaughter', 'great-grandchild']],
    uncles: [null, ['brother', 'sister', 'sibling'], ['uncle', 'aunt'], ['great-uncle', 'great-aunt'], ['great-great-uncle', 'great-great-aunt']],
    nephews: [null, null, ['nephew', 'niece'], ['great-nephew', 'great-niece'], ['great-great-nephew', 'great-great-niece']],
    cousins: [null, null, ['first cousin', 'first cousin'], ['second cousin', 'second cousin']], half: n => 'half-' + n }),
  union: words({ husbandOrWife: ['husband', 'wife', 'spouse'], exHusbandOrWife: ['ex-husband', 'ex-wife', 'ex-spouse'], partner: ['partner', 'partner'], exPartner: ['former partner', 'former partner'], exSpouse: ['former partner', 'former partner'] }),
  the: (n, sx, gen) => (gen ? 'of the ' : 'the ') + n, your: (n, sx, gen) => (gen ? 'of your ' : 'your ') + n,
  possessive: (n, sx, sp) => `${poss(sp)} ${n}`, their: n => 'their ' + n, of: p => 'of ' + p,
  by: (n, sx, you, firstName, sm) => `, through ${you ? 'your' : poss(sm)} ${n} ${firstName}`,
  far: (kindOf, sx, you, ofMe, n, gen) => { const x = { ancestor: 'ancestor', descendant: 'descendant', parent: 'distant relative' }[kindOf];
    return (gen ? 'of ' : '') + (you ? 'your ' + x : `${x} ${ofMe}`) + (n ? `, ${n} generations ${kindOf === 'descendant' ? 'down' : 'back'}` : ''); },
  vague: kindOf => ({ ancestor: 'ancestor', descendant: 'descendant', parent: 'relative' })[kindOf],
  groups: (n, you) => (you ? 'your ' : '') + ['parents', 'grandparents', 'great-grandparents'][n - 1], theirParents: 'their parents', you: 'you',
  short: t => t.replace(/ of .*$/, ''),
};

// --- Italian: no article before "tuo padre", but "il tuo compagno", "il tuo cugino di secondo grado" ---
const NUS = /^(padre|madre|nonn[oa]|bisnonn[oa]|figli[oa]|nipote|pronipote|fratello|sorella|zi[oa]|prozi[oa]|cugin[oa]|marito|moglie)$/;
const ilIt = (n, sx, gen) => /^[aeiou]/i.test(n) ? (gen ? "dell'" : "l'") + n : (gen ? (fem(sx) ? 'della ' : 'del ') : (fem(sx) ? 'la ' : 'il ')) + n;
const possIt = r => (n, sx, gen) => { const t = `${r}${fem(sx) ? 'a' : 'o'} ${n}`; return NUS.test(n) ? (gen ? 'di ' : '') + t : ilIt(t, sx, gen); };
const tuoIt = possIt('tu'), suoIt = possIt('su');
const it = {
  linkName: table({
    topY: [null, ['padre', 'madre', 'genitore'], ['nonno', 'nonna'], ['bisnonno', 'bisnonna']],
    bottom: [null, ['figlio', 'figlia'], ['nipote', 'nipote'], ['pronipote', 'pronipote']],
    uncles: [null, ['fratello', 'sorella'], ['zio', 'zia'], ['prozio', 'prozia'], ['prozio', 'prozia']],
    nephews: [null, null, ['nipote', 'nipote'], ['pronipote', 'pronipote'], ['pronipote', 'pronipote']],
    cousins: [null, null, ['cugino', 'cugina'], ['cugino di secondo grado', 'cugina di secondo grado']], half: n => ({ fratello: 'fratellastro', sorella: 'sorellastra' })[n] || n }),
  union: words({ husbandOrWife: ['marito', 'moglie', 'coniuge'], exHusbandOrWife: ['ex marito', 'ex moglie', 'ex coniuge'], partner: ['compagno', 'compagna'], exPartner: ['ex compagno', 'ex compagna'], exSpouse: ['ex compagno', 'ex compagna'] }),
  the: ilIt, your: tuoIt, possessive: (n, sx) => suoIt(n, sx), their: (n, sx) => `${fem(sx) ? 'la' : 'il'} loro ${n}`, of: p => 'di ' + p,
  by: (n, sx, you, firstName) => `, tramite ${(you ? tuoIt : suoIt)(n, sx)} ${firstName}`,
  far: (kindOf, sx, you, ofMe, n, gen) => { const x = gender(sx, ...{ ancestor: ['antenato', 'antenata'], descendant: ['discendente', 'discendente'], parent: ['lontano parente', 'lontana parente'] }[kindOf]);
    return (you ? tuoIt(x, sx, gen) : `${gen ? ilIt(x, sx, true) : x} ${ofMe}`) + (n ? ` a ${n} generazioni di distanza` : ''); },
  vague: words({ ancestor: ['antenato', 'antenata'], descendant: ['discendente', 'discendente'], parent: ['parente', 'parente'] }),
  groups: (n, you) => (you ? 'i tuoi ' : '') + ['genitori', 'nonni', 'bisnonni'][n - 1], theirParents: 'i suoi genitori', you: 'tu',
  short: t => t.replace(/ di (?!secondo grado).*$/, ''),
};

// --- German: genitive ("des Großvaters deines Großvaters Lucien"), "von" before a first name ---
const flex = (n, sx) => { if (fem(sx)) return n; const [x, ...r] = n.split(' ');
  return [/e$/.test(x) || /Vorfahr$/.test(x) ? x + (/e$/.test(x) ? 'n' : 'en') : /(mann|Mann|ohn|ind)$/.test(x) ? x + 'es' : x + 's', ...r].join(' '); };
const neutre = n => /ind$/.test(n);
const einDe = r => (n, sx, gen) => gen ? `${r}${fem(sx) ? 'er' : 'es'} ${flex(n, sx)}` : `${r}${fem(sx) ? 'e' : ''} ${n}`;
const deinDe = einDe('dein'), derDe = (n, sx, gen) => gen ? `${fem(sx) ? 'der' : 'des'} ${flex(n, sx)}` : `${fem(sx) ? 'die' : neutre(n) ? 'das' : 'der'} ${n}`;
const de_ = {
  linkName: table({
    topY: [null, ['Vater', 'Mutter', 'Elternteil'], ['Großvater', 'Großmutter', 'Großelternteil'], ['Urgroßvater', 'Urgroßmutter', 'Urgroßelternteil']],
    bottom: [null, ['Sohn', 'Tochter', 'Kind'], ['Enkel', 'Enkelin', 'Enkelkind'], ['Urenkel', 'Urenkelin', 'Urenkelkind']],
    uncles: [null, ['Bruder', 'Schwester'], ['Onkel', 'Tante'], ['Großonkel', 'Großtante'], ['Urgroßonkel', 'Urgroßtante']],
    nephews: [null, null, ['Neffe', 'Nichte'], ['Großneffe', 'Großnichte'], ['Urgroßneffe', 'Urgroßnichte']],
    cousins: [null, null, ['Cousin', 'Cousine'], ['Cousin zweiten Grades', 'Cousine zweiten Grades']], half: n => 'Halb' + n.charAt(0).toLowerCase() + n.slice(1) }),
  union: words({ husbandOrWife: ['Ehemann', 'Ehefrau', 'Ehepartner'], exHusbandOrWife: ['Ex-Mann', 'Ex-Frau', 'Ex-Partner'], partner: ['Partner', 'Partnerin'], exPartner: ['Ex-Partner', 'Ex-Partnerin'], exSpouse: ['Ex-Partner', 'Ex-Partnerin'] }),
  the: derDe, your: deinDe, possessive: (n, sx, sp) => einDe(fem(sp) ? 'ihr' : 'sein')(n, sx), their: (n, sx) => einDe('ihr')(n, sx), of: p => 'von ' + p,
  by: (n, sx, you, firstName, sm) => `, über ${you ? 'dein' : fem(sm) ? 'ihr' : 'sein'}${fem(sx) ? 'e' : neutre(n) ? '' : 'en'} ${n} ${firstName}`,
  far: (kindOf, sx, you, ofMe, n, gen) => {
    const nextPart = n ? ` vor ${n} Generationen` : '', next = n ? ` nach ${n} Generationen` : '';
    if (kindOf === 'parent') return you ? (gen ? `${fem(sx) ? 'deiner' : 'deines'} entfernten Verwandten` : fem(sx) ? 'deine entfernte Verwandte' : 'dein entfernter Verwandter')
      : `${gen ? (fem(sx) ? 'der ' : 'des ') : ''}${gen ? 'entfernten Verwandten' : fem(sx) ? 'entfernte Verwandte' : 'entfernter Verwandter'} ${ofMe}`;
    const x = gender(sx, ...(kindOf === 'ancestor' ? ['Vorfahr', 'Vorfahrin'] : ['Nachkomme', 'Nachkommin']));
    return (you ? deinDe(x, sx, gen) : `${gen ? derDe(x, sx, true) : x} ${ofMe}`) + (kindOf === 'ancestor' ? nextPart : next); },
  vague: words({ ancestor: ['Vorfahr', 'Vorfahrin'], descendant: ['Nachkomme', 'Nachkommin'], parent: ['Verwandter', 'Verwandte'] }),
  groups: (n, you) => (you ? 'deine ' : '') + ['Eltern', 'Großeltern', 'Urgroßeltern'][n - 1], theirParents: 'die Eltern', you: 'du',
  short: t => t.replace(/ von .*$/, ''),
};

// --- Spanish: the possessive does not change ("tu", "su"); "pareja" is feminine for a man too; second-degree cousins are "primos segundos" ---
const femEs = (n, sx) => /^(ex)?pareja$/.test(n) || fem(sx);
const elEs = (n, sx, gen) => (femEs(n, sx) ? (gen ? 'de la ' : 'la ') : gen ? 'del ' : 'el ') + n;
const conEs = r => (n, sx, gen) => `${gen ? 'de ' : ''}${r} ${n}`, tuEs = conEs('tu'), suEs = conEs('su');
const es = {
  linkName: table({
    topY: [null, ['padre', 'madre', 'progenitor'], ['abuelo', 'abuela'], ['bisabuelo', 'bisabuela']],
    bottom: [null, ['hijo', 'hija'], ['nieto', 'nieta'], ['bisnieto', 'bisnieta']],
    uncles: [null, ['hermano', 'hermana'], ['tío', 'tía'], ['tío abuelo', 'tía abuela'], ['tío bisabuelo', 'tía bisabuela']],
    nephews: [null, null, ['sobrino', 'sobrina'], ['sobrino nieto', 'sobrina nieta'], ['sobrino bisnieto', 'sobrina bisnieta']],
    cousins: [null, null, ['primo hermano', 'prima hermana'], ['primo segundo', 'prima segunda']], half: n => (/^\S+a( |$)/.test(n) ? 'media ' : 'medio ') + n }),
  union: words({ husbandOrWife: ['marido', 'esposa', 'cónyuge'], exHusbandOrWife: ['exmarido', 'exesposa', 'excónyuge'], partner: ['pareja', 'pareja'], exPartner: ['expareja', 'expareja'], exSpouse: ['expareja', 'expareja'] }),
  the: elEs, your: tuEs, possessive: (n, sx) => suEs(n, sx), their: (n, sx) => suEs(n, sx), of: p => 'de ' + p,
  by: (n, sx, you, firstName) => `, por parte de ${you ? 'tu' : 'su'} ${n} ${firstName}`,
  far: (kindOf, sx, you, ofMe, n, gen) => { const x = gender(sx, ...{ ancestor: ['antepasado', 'antepasada'], descendant: ['descendiente', 'descendiente'], parent: ['pariente lejano', 'pariente lejana'] }[kindOf]);
    return (you ? tuEs(x, sx, gen) : `${gen ? elEs(x, sx, true) : x} ${ofMe}`) + (n ? `, ${n} generaciones ${kindOf === 'descendant' ? 'más abajo' : 'atrás'}` : ''); },
  vague: words({ ancestor: ['antepasado', 'antepasada'], descendant: ['descendiente', 'descendiente'], parent: ['pariente', 'pariente'] }),
  groups: (n, you) => (you ? 'tus ' : '') + ['padres', 'abuelos', 'bisabuelos'][n - 1], theirParents: 'sus padres', you: 'tú',
  short: t => t.replace(/ de .*$/, ''),
};
export const GRAMMARS = { fr, en, it, de: de_, es };
// A language without a grammar uses the English one
export const grammar = l => GRAMMARS[l] || en;
