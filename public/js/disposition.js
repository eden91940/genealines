// Disposition de la vue « Couples » : qui est affiché, sur quelle rangée, à quelle place. Module sans dépendance,
// partagé par le site et par outils/tester_disposition.mjs (node).
//
// g = rangée (0 = centre, négatif = ancêtres), s = position en travers, en cases.
// Un lien = une union : parents dans la rangée g, enfants affichés dans la rangée g + 1.
//
// Implexe (des cousins se sont mariés : mêmes ancêtres par deux chemins) : une branche n'est dessinée qu'une fois.
// - Ancêtres : le couple commun est placé au milieu, au-dessus des frères et sœurs dont il est parent.
// - Descendants : le couple de cousins n'a qu'une place, chacun relié à ses propres parents, avec ses enfants une seule fois.
// - Conjoints de générations différentes (oncle et nièce, 2e et 3e degrés) : tous deux sur la rangée la plus basse, avec un trait plus long ;
//   côté ancêtres, le couple commun monte au-dessus de la plus longue des deux branches.
// - Le centre a épousé un parent : les ancêtres des deux sont dessinés, jusqu'aux ancêtres communs.
// - Un descendant du centre a épousé un neveu ou une petite-nièce du centre : la branche de ce conjoint est dessinée aussi (« pont »).
// - Un conjoint marié à deux enfants de la même fratrie (veuf remarié avec la sœur de sa femme) n'a qu'une tuile, entre les deux.
// - Quand la fusion ferait se croiser les traits,
//   la seconde place porte un renvoi (node.renvoi = tuile où la branche est dessinée) au lieu d'une copie.
//
// Fratries (option fratries) : les frères et sœurs de chaque ancêtre affiché, du côté opposé à son conjoint.
// - La branche de l'un d'eux s'ouvre (« d:id ») sur le bord de l'arbre, seul endroit où elle ne croise rien : les couples qui y mènent se
//   tournent vers ce bord. Il n'y a que deux bords : la branche ouverte en dernier l'emporte, les autres sont rendues dans refuses.
// - branches() choisit celles que « Toutes les fratries » ouvre d'office (les cousins, neveux et nièces des générations récentes).

const ECART = 1.25, ECART_FRATRIE = 1.5, ECART_BORD = 1.15, PROF_DESC = 2, ENTRE_DEUX = 4, EPS = 1e-6;

// Ligne (option ligne : [centre, …, personne de « Qui es-tu ? »], le chemin de js/parente.js) : toutes les personnes entre les deux.
// - Ce qui monte ou descend tout droit depuis le centre prolonge ses ancêtres ou ses descendants, au-delà de la profondeur affichée.
// - La suite (redescendre vers un cousin, passer par un mariage) part du bord droit, où l'arbre du centre se tourne, et va toujours vers la droite :
//   prolonger(). Ses tuiles portent « ligne » ; une personne déjà affichée ailleurs y a un renvoi.
// - Si l'arbre du centre ne peut pas se tourner vers ce bord (mariages entre parents), ses branches communes ne sont plus réunies (renvois) ;
//   si cela ne suffit pas, la ligne est dessinée seule (« seule »).

// D : données ; parAge(a, b) : ordre des enfants
export function creerDisposition(D, parAge) {
  const P = new Map(D.personnes.map(p => [p.id, p])), parentsU = new Map(), unionsDe = new Map();
  for (const u of D.unions) {
    for (const e of u.enfants || []) if (P.has(e)) parentsU.set(e, u);
    for (const c of u.conjoints) if (P.has(c)) { if (!unionsDe.has(c)) unionsDe.set(c, []); unionsDe.get(c).push(u); }
  }
  const enfantsU = u => (u.enfants || []).filter(x => P.has(x));
  const anUnion = u => +(u.mariage?.date || '').match(/\d{4}/)?.[0] || 9999;
  const unionsTri = id => (unionsDe.get(id) || []).slice().sort((a, b) => anUnion(a) - anUnion(b));
  const autre = (u, id) => u.conjoints.find(x => x !== id && P.has(x));
  const conjointsDe = id => (unionsDe.get(id) || []).map(u => autre(u, id)).filter(Boolean);
  function pereMere(u) {
    const cs = u.conjoints.map(x => P.get(x)).filter(Boolean);
    let pe = cs.find(p => p.sexe === 'M'), me = cs.find(p => p.sexe === 'F');
    for (const p of cs) if (p !== pe && p !== me) { if (!pe) pe = p; else if (!me) me = p; }
    return [pe, me].filter(Boolean);
  }
  const ascendants = id => { const vus = new Set(); (function m(x) { const u = parentsU.get(x); u && u.conjoints.forEach(p => { if (P.has(p) && !vus.has(p)) { vus.add(p); m(p); } }); })(id); return vus; };
  const descendants = id => { const vus = new Set(); (function d(x) { (unionsDe.get(x) || []).forEach(u => enfantsU(u).forEach(e => { if (!vus.has(e)) { vus.add(e); d(e); } })); })(id); return vus; };

  // Chemin de descente de s à x ([s, …, x]), par les filiations ; null si x n'en descend pas
  const monter = (x, s) => { if (x === s) return [s]; for (const p of parentsU.get(x)?.conjoints || []) { const m = P.has(p) && monter(p, s); if (m) return [...m, x]; } return null; };
  // Parenté de deux personnes : [degré de x, degré de y, ancêtres communs les plus proches] ; null sans ancêtre commun
  const degres = id => { const m = new Map([[id, 0]]); for (const [x, d] of m) for (const p of parentsU.get(x)?.conjoints || []) if (P.has(p) && !m.has(p)) m.set(p, d + 1); return m; };
  function parente(x, y) {
    const A = degres(x), B = degres(y); let r = null;
    for (const [z, a] of A) { const b = B.get(z); if (b === undefined) continue;
      if (!r || a + b < r[0] + r[1]) r = [a, b, [z]]; else if (a === r[0] && b === r[1]) r[2].push(z); }
    return r;
  }
  const epouxParent = id => unionsTri(id).map(u => autre(u, id)).find(x => { const k = x && unionsDe.get(x).length === 1 && parente(id, x); return k && k[0] && k[1] && k[0] <= 4 && k[1] <= 4; });

  // Chaque personne de la ligne est affichée et reliée à la suivante
  const reliee = (L, ligne) => { const ens = L.links.map(l => new Set([...l.par, ...l.kids].map(n => n.id))); return ligne.every((x, i) => !i || ens.some(t => t.has(x) && t.has(ligne[i - 1]))); };
  // La ligne découpée en pas : 'h' vers un parent, 'b' vers un enfant, 'm' vers un conjoint, chacun avec son union.
  // i0 : fin de la montée ou de la descente directe depuis le centre ; reste : la ligne continue après.
  function tracerVoie(ids) {
    const pas = [], unions = [];
    ids.slice(1).forEach((y, i) => { const x = ids[i], ux = parentsU.get(x), uy = parentsU.get(y);
      const [t, u] = ux?.conjoints.includes(y) ? ['h', ux] : uy?.conjoints.includes(x) ? ['b', uy] : ['m', unionsDe.get(x).find(u => u.conjoints.includes(y))];
      pas.push(t); unions.push(u); });
    let i0 = 0; while (pas[0] !== 'm' && pas[i0] === pas[0]) i0++;
    return { ids, pas, unions, i0, reste: i0 < pas.length };
  }

  // Au-delà de la profondeur par défaut, une branche ouverte (« a:id » ascendants, « d:id » descendants) continue
  // dejaLa : la branche de c seule (ses descendants), à côté d'un arbre où ces personnes sont déjà affichées
  function disposer(c, options = {}, dejaLa = null) {
    const { ouverts = new Set(), toutDeplie = false, fratries = false, ligne = null, voie: V = null, jonction = null } = options;
    if (ligne) {
      const sans = { ouverts, toutDeplie, fratries };
      if (ligne[0] !== c || ligne.length < 2) return disposer(c, sans);
      // Tout le chemin est déjà là : rien à changer, sauf la fratrie de la jonction si elle manque
      const voie = tracerVoie(ligne), L = disposer(c, sans);
      if (reliee(L, ligne)) {
        const us = new Set(voie.pas.flatMap((t, i) => t === 'b' && voie.pas[i - 1] === 'h' ? [voie.unions[i - 1], voie.unions[i]] : []));
        const complet = M => [...us].every(u => enfantsU(u).every(e => M.nodes.some(n => n.id === e)));
        if (complet(L)) return { ...L, ligne };
        const M = disposer(c, { ...sans, jonction: us }); return { ...(complet(M) && reliee(M, ligne) && lisible(M.nodes, M.links) ? M : L), ligne };
      }
      for (const essai of ['reunie', 'separee', 'seule']) { const seule = essai === 'seule', M = disposer(c, { ...sans, voie: { ...voie, seule, separee: essai === 'separee' } }); if (seule || (M.ok && reliee(M, ligne))) return { ...M, ligne, seule }; }
    }
    const sortie = V && V.reste ? V.i0 : -1; // rang, dans la ligne, de la personne d'où part la suite vers la droite
    const versSortie = id => sortie >= 0 && V.pas[0] !== 'h' && V.ids.indexOf(id) <= sortie ? V.unions[V.ids.indexOf(id)] : null;
    // Sur la ligne, l'union qui mène à la suite est la dernière, donc à droite
    const unionsL = id => { const u = versSortie(id), l = unionsTri(id); return u ? [...l.filter(x => x !== u), u] : l; };
    const epouxSortie = sortie >= 0 && V.pas[sortie] === 'm' ? V.ids[sortie + 1] : null;
    const hors = new Set(sortie >= 0 ? V.ids.slice(sortie + 1) : []); // placés par prolonger()
    const copie = id => id !== c && !!dejaLa?.has(id), ailleurs = (u, id, e) => copie(e) && copie(autre(u, id));
    const reste = (cle, r, prof) => toutDeplie ? Infinity : ouverts.has(cle) ? Math.max(r, prof) : r;
    let nodes = [], links = [];
    const add = (id, g, s) => { const n = { k: nodes.length, id, g, s }; nodes.push(n); return n; };

    if (V?.seule) {
      const n = add(c, 0, 0), u = parentsU.get(c), ps = u && V.pas[0] !== 'h' ? pereMere(u) : [];
      if (ps.length) links.push({ u, par: ps.map((p, i) => { const x = add(p.id, -1, i - (ps.length - 1) / 2); x.ligne = true; x.plusA = 1; return x; }), kids: [n] }); // ses parents, faute de mieux
      prolonger(0); return finir([]);
    }

    // --- Descendants ---
    // Repérage : le chemin de chaque descendant affiché ; toute la fratrie du centre compte comme descendant d'une racine fictive ('')
    const chemins = new Map(), restes = new Map(), pont = new Set(), pleins = new Set();
    function visiter(id, ch, r) {
      r = copie(id) ? 0 : reste('d:' + id, r, PROF_DESC); const ici = [...ch, id]; pleins.add(id);
      if (!chemins.has(id)) chemins.set(id, ici); restes.set(id, Math.max(r, restes.get(id) ?? 0));
      if (r > 0) for (const u of unionsTri(id)) for (const e of enfantsU(u).sort(parAge)) if (!ailleurs(u, id, e)) visiter(e, ici, r - 1);
    }
    visiter(c, [''], PROF_DESC);
    const up = dejaLa ? null : parentsU.get(c), fr = up ? enfantsU(up).filter(x => !hors.has(x)).sort(parAge) : [], epoux = dejaLa || V ? null : epouxParent(c);
    // La ligne descend du centre : son chemin est affiché, réduit à lui-même au-delà de la profondeur par défaut
    if (V?.pas[0] === 'b') V.ids.slice(0, V.i0 + 1).forEach((z, i, m) => { pont.add(z); if (!chemins.has(z)) chemins.set(z, ['', ...m.slice(0, i + 1)]); restes.set(z, Math.max(restes.get(z) ?? 0, PROF_DESC - i)); });
    // Un descendant affiché a épousé quelqu'un qui descend aussi du centre, mais plus bas que ce qui est affiché, ou d'un de ses
    // frères et sœurs : la branche qui mène à ce conjoint est dessinée (pont), réduite à ce chemin ; sa languette « + » l'ouvre en entier.
    const sources = [c, ...(epoux ? [] : fr.filter(s => s !== c))];
    for (const [x, ch] of [...chemins]) for (const u of unionsDe.get(x) || []) {
      const y = autre(u, x), m = y && !chemins.has(y) && sources.reduce((m, s) => m || (s !== y && monter(y, s)), null);
      if (!m || Math.abs(m.length - (ch.length - 1)) > 1) continue;
      m.forEach((z, i) => { pont.add(z); if (!chemins.has(z)) chemins.set(z, ['', ...m.slice(0, i + 1)]); restes.set(z, Math.max(restes.get(z) ?? 0, PROF_DESC - i)); });
    }
    for (const z of [...pont]) if (toutDeplie ? m1(z) : ouverts.has('d:' + z)) visiter(z, chemins.get(z).slice(0, -1), restes.get(z));
    function m1(z) { return chemins.get(z).length > 2 && !unionsDe.get(z).some(u => enfantsU(u).some(e => pont.has(e))); } // bout du pont

    const avecPont = fr.some(x => pont.has(x) && x !== c);
    if (avecPont) for (const s of fr) if (!chemins.has(s) && ouverts.has('d:' + s)) visiter(s, [''], PROF_DESC);

    // Les couples dont les deux conjoints ont leur place : { u, a, b, pa, pb }
    // (les enfants vus depuis l'un le sont aussi depuis l'autre : une boucle sur une Map voit ce qu'on y ajoute)
    const couples = new Map();
    for (const [a, pa] of chemins) for (const u of unionsDe.get(a) || []) {
      const b = autre(u, a), pb = chemins.get(b);
      if (!pb || couples.has(u) || pa.includes(b) || pb.includes(a)) continue;
      couples.set(u, { u, a, b, pa, pb });
      const n = Math.max(restes.get(a), restes.get(b)); for (const [x, p] of [[a, pa], [b, pb]]) visiter(x, p.slice(0, -1), n);
    }
    // Chaque couple de cousins peut se lire dans un sens ou dans l'autre (qui est à gauche) : on essaie les combinaisons
    // jusqu'à ce qu'aucun trait n'en croise un autre
    const descendre = refus => {
      const l = [...couples.values()].filter(x => !refus.has(x.u)), n = Math.min(l.length, 8); let d;
      for (let m = 0; m < 1 << n; m++) { d = dessinerDesc(refus, l.map((x, i) => m >> i & 1 ? { ...x, a: x.b, b: x.a, pa: x.pb, pb: x.pa } : x)); if (d.ok) return d; }
      return d;
    };
    function dessinerDesc(refus, liste) {
      nodes = []; links = [];
      const cousins = new Map(liste.map(x => [x.u, x])), bord = new Map(), voisins = [];
      // Les deux branches se rapprochent : voisines sous l'ancêtre commun, puis chaque maillon du côté de l'autre
      for (const { pa, pb } of liste) {
        const i = pa.findIndex((x, j) => x !== pb[j]);
        voisins.push([pa[i], pb[i]]);
        for (const [p, v] of [[pa, 1], [pb, -1]]) for (let j = i + 1; j < p.length; j++) {
          if ((bord.get(p[j]) ?? v) !== v) return { ok: false, reunis: [...cousins.keys()] };
          bord.set(p[j], v);
        }
      }
      if (sortie > 0 && V.pas[0] === 'b') for (const z of V.ids.slice(1, sortie + 1)) { if (bord.get(z) === -1) return { ok: false, reunis: [...cousins.keys()] }; bord.set(z, 1); }
      // Rangée de chacun : sous ses parents ; des conjoints de générations différentes vont tous deux sur la rangée la plus basse
      const rangee = new Map();
      for (let bouge = true, t = 0; bouge && t < 50; t++) { bouge = false;
        const poser = (id, g) => { if (g > (rangee.get(id) ?? -1)) { rangee.set(id, g); bouge = true; } };
        for (const [id, ch] of chemins) poser(id, ch.length === 2 ? 0 : rangee.get(ch.at(-2)) + 1);
        for (const { a, b } of liste) { const g = Math.max(rangee.get(a), rangee.get(b)); poser(a, g); poser(b, g); }
      }
      // Conjoint commun : tuile partagée par deux frères ou sœurs, voisins dans leur fratrie (premier époux → conjoint, et second)
      const partages = new Map(), communs = new Set();
      for (const a of pleins) for (const u of unionsTri(a)) {
        const x = autre(u, a); if (!x || chemins.has(x) || partages.has(x)) continue;
        const v = unionsTri(x).find(w => w !== u && autre(w, x) !== a && parentsU.get(a) && parentsU.get(autre(w, x)) === parentsU.get(a) && pleins.has(autre(w, x)));
        if (!v || refus.has(u) || refus.has(v) || cousins.has(u) || cousins.has(v)) continue;
        partages.set(x, [a, autre(v, x)].sort(parAge)); communs.add(u); voisins.push(partages.get(x));
      }
      // Fratrie par âge ; les voisins imposés forment des suites, celles qui touchent une autre branche vont à ce bord
      const ordonner = l => {
        const suites = l.map(x => [x]);
        for (const [a, b] of voisins) { const i = suites.findIndex(t => t.at(-1) === a), j = suites.findIndex(t => t[0] === b);
          if (i >= 0 && j >= 0 && i !== j) { const t = [...suites[i], ...suites[j]]; suites[Math.min(i, j)] = t; suites.splice(Math.max(i, j), 1); } }
        const cle = t => t.some(x => bord.get(x) === -1) ? -1 : t.some(x => bord.get(x) === 1) ? 1 : 0;
        return suites.sort((a, b) => cle(a) - cle(b)).flat();
      };
      const places = new Map(), faites = new Map(), murs = []; // conjoint déjà placé avec son cousin ; union → sa première tuile ; traits longs
      const cadres = []; // les ancêtres en cours de placement : { id, g, start, len }
      let cur = 0;
      function desc(id, r) {
        if (places.has(id)) return places.get(id);
        const g = rangee.get(id), start = cur, us = copie(id) ? [] : unionsL(id);
        for (const u of us) if (cousins.has(u)) r = Math.max(r, restes.get(autre(u, id)) ?? 0);
        r = copie(id) ? 0 : reste('d:' + id, r, PROF_DESC);
        const plein = pleins.has(id), voir = r > 0 || us.some(u => enfantsU(u).some(e => pont.has(e)));
        const conj = us.map(u => autre(u, id));
        // Premier conjoint à gauche, les suivants à droite ; s'il y en a deux, la personne est entre eux.
        // Un conjoint cousin se met à droite, du côté de sa propre branche ; de même celui du centre, si ses ancêtres sont dessinés.
        const estCousin = (x, i) => (cousins.has(us[i]) || (id === c && x === epoux)) && unionsDe.get(x).length === 1 || (x === epouxSortie && id === V.ids[sortie]);
        const partage = x => partages.get(x)?.includes(id), dejaLa = x => partage(x) && places.has(x);
        const cote = conj.filter((x, i) => x && !dejaLa(x) && (estCousin(x, i) || partage(x))), seuls = conj.filter((x, i) => x && !estCousin(x, i) && !partage(x));
        const pile = [...seuls.slice(0, 1), id, ...seuls.slice(1), ...cote];
        cadres.push({ id, g, start, len: pile.length });
        let renvoi = null, caches = 0;
        const enf = us.map(u => {
          if (!voir) return [];
          if (faites.has(u)) { if (enfantsU(u).length) renvoi = u; return []; }
          faites.set(u, null);
          const l = ordonner(enfantsU(u).sort(parAge)).filter(e => ((plein && r > 0) || chemins.has(e)) && !ailleurs(u, id, e)); caches += enfantsU(u).length - l.length;
          return l.map((e, i) => { if (i) cur += .3; return desc(e, r - 1); });
        });
        cadres.pop();
        const tous = enf.flat();
        let top = tous.length ? (Math.min(...tous.map(n => n.s)) + Math.max(...tous.map(n => n.s))) / 2 - (pile.length - 1) / 2 : start;
        // Enfants de plusieurs lits : la personne se tient vers la limite entre deux lits, sinon leurs traits se chevauchent
        const im = pile.indexOf(id), ecart = i => conj[i] && !dejaLa(conj[i]) ? (pile.indexOf(conj[i]) - im) / 2 : 0, lits = us.map((_, i) => i).filter(i => enf[i].length);
        for (let i = 1; i < lits.length; i++) { const [p, q] = [lits[i - 1], lits[i]], bas = Math.max(...enf[p].map(n => n.s)) - ecart(q) + .1, haut = Math.min(...enf[q].map(n => n.s)) - ecart(p) - .1;
          if (bas <= haut) top = Math.min(haut, Math.max(bas, top + im)) - im; }
        if (top < start) top = start;
        // Un trait long qui traverse cette rangée : à sa gauche si possible, sinon à sa droite
        for (const m of murs) if (m.g === g && top < m.s + 1 && top + pile.length - 1 > m.s - 1) top = m.s - pile.length >= start ? m.s - pile.length : m.s + 1;
        // Le conjoint cousin d'une autre rangée s'écarte assez pour que son trait passe à côté des ascendants de sa moitié
        let x0 = top - 1;
        const pl = pile.map(x => {
          let s = x0 + 1; const ch = x !== id && cote.includes(x) && chemins.get(x);
          if (ch && cousins.size) { const nat = ch.length === 2 ? 0 : rangee.get(ch.at(-2)) + 1;
            for (const f of cadres) if (!ch.includes(f.id)) s = Math.max(s, f.start + (f.g >= nat ? f.len : (f.len - 1) / 2 + .25)); }
          x0 = s; return add(x, g, s); });
        const moi = pl[im];
        for (const n of pl) { const ch = chemins.get(n.id); if (ch && (n === moi || cote.includes(n.id))) for (let q = ch.length === 2 ? 0 : rangee.get(ch.at(-2)) + 1; q < g; q++) murs.push({ g: q, s: n.s }); }
        cote.forEach(x => places.set(x, pl[pile.indexOf(x)]));
        if ((!voir && us.some(u => enfantsU(u).length)) || caches) moi.plusD = 1;
        if (renvoi) moi.renvoiU = renvoi;
        us.forEach((u, i) => { if (faites.get(u) === null && enf[i].length) faites.set(u, enf[i][0]); });
        cur = Math.max(cur, x0 + 1);
        us.forEach((u, i) => links.push({ u, par: [moi, conj[i] && (dejaLa(conj[i]) ? places.get(conj[i]) : pl[pile.indexOf(conj[i])])].filter(Boolean).sort((a, b) => a.s - b.s), kids: enf[i] }));
        return moi;
      }
      let moi, freres = null;
      if (avecPont) {
        const l = ordonner([...fr]).map((e, i) => { if (i) cur += .15; if (chemins.has(e)) return desc(e, PROF_DESC); const n = add(e, 0, cur++); n.plusD = 1; return n; });
        moi = l.find(n => n.id === c); freres = l.filter(n => n !== moi);
      } else moi = desc(c, PROF_DESC);
      for (const n of nodes) if (n.renvoiU) { n.renvoi = faites.get(n.renvoiU); n.sens = 'd'; delete n.renvoiU; if (!n.renvoi) delete n.sens; }
      const reunis = [...cousins.keys(), ...communs];
      // Avec un pont, le trait de la fratrie du centre compte aussi
      const ls = freres ? [...links, { par: [{ g: -1, s: moi.s }], kids: [moi, ...freres] }] : links;
      const seuls = new Set(nodes.map(n => n.id)).size === nodes.length;
      return { moi, freres, reunis, ok: !reunis.length || ((refus.size || seuls) && lisible(nodes, ls)) };
    }
    let { moi, freres } = auMieux(descendre);
    if (dejaLa) return { nodes, links };

    // --- Ancêtres : deux générations au-dessus si la personne a des enfants (quatre rangées en tout), trois sinon ---
    // Conjoint parent du centre : ses ancêtres sont dessinés aussi, jusqu'à ceux que les deux ont en commun
    const prof = (unionsDe.get(c) || []).some(u => enfantsU(u).length) ? 2 : 3;
    let a = null, deux = null;
    if (epoux) { a = auMieux(refus => ancetres(c, prof, refus, epoux)); deux = nodes.find(n => n.id === epoux);
      if (!a.ok || !a.ls.some(l => l.kids.length > 1)) a = deux = null; }
    if (!a && up && pereMere(up).length) a = V?.separee ? ancetres(c, prof, { has: () => true }) : auMieux(refus => ancetres(c, prof, refus));
    if (deux) { // les ancêtres du couple peuvent l'écarter : chacun de son côté, les enfants restent au milieu
      const [x, y] = a.debut, e = y.s - x.s - (deux.s - moi.s);
      if (unionsDe.get(c).length === 1) moi.s -= e / 2, deux.s += e / 2; else deux.s += e;
    }
    const affiches = new Set([...nodes.map(n => n.id), ...fr, ...(a ? a.ns.map(n => n.id) : []), ...(a ? a.bords.flatMap(b => b.ids) : [])]);
    // --- Frères et sœurs du centre : les aînés à gauche, les cadets à droite de sa rangée (tous à gauche si le conjoint a ses parents à droite ;
    // tous à droite de la racine de l'arbre si elle n'a qu'un conjoint, placé à sa gauche : il ne la sépare pas d'eux, comme sur le Plan) ---
    if (!freres) {
      const seul = c === D.meta?.racine && conjointsDe(c).length === 1, i0 = deux || (epouxSortie && !sortie) ? fr.length : seul ? 0 : fr.indexOf(c), la = new Set(a ? a.ns.map(n => n.id) : []), libres = l => l.filter(x => x !== c && !la.has(x));
      freres = [...ranger(libres(fr.slice(0, Math.max(0, i0))), 0, -1), ...ranger(libres(fr.slice(seul && !deux && i0 === 0 ? 0 : i0 + 1)), 0, 1)];
    }
    if (a) {
      const n0 = a.debut[0], d = moi.s - n0.s, vrai = new Map([[n0, moi]]); if (deux) vrai.set(a.debut[1], deux);
      for (const n of a.ns) if (!vrai.has(n)) { const v = add(n.id, n.g, n.s + d); if (n.frere) v.plusD = 1; vrai.set(n, v); }
      for (const n of a.ns) { const v = vrai.get(n); if (n.plus) v.plusA = 1; if (n.renvoi) { v.renvoi = vrai.get(n.renvoi); v.sens = 'a'; } }
      const parU = new Map();
      for (const l of a.ls) { const m = { u: l.u, par: l.par.map(x => vrai.get(x)).sort((x, y) => x.s - y.s),
        kids: [...[...l.kids, ...l.freres].map(x => vrai.get(x)), ...(l.kids.includes(n0) ? freres : [])] }; links.push(m); parU.set(l.u, m); }
      // Du bas vers le haut : la branche ouverte d'un frère descend le long de ce qui est déjà placé
      for (const { u, ids, g, cote } of a.bords) parU.get(u).kids.push(...ranger(cote < 0 ? ids.slice().reverse() : ids, g, cote));
      for (const l of links) l.kids.sort((x, y) => x.s - y.s);
    }
    if (sortie >= 0) prolonger(sortie);
    return finir(a ? a.refuses : [], a?.bloque);

    // --- Pour finir : renvois des copies, nombre de personnes cachées sous chaque « + », branches que l'on peut refermer ---
    function finir(refuses, bloque = false) {
    const parentLien = new Map(); links.forEach(l => l.kids.forEach(k => parentLien.set(k.k, l)));
    const place = new Map(); for (const n of nodes) if (!n.copie && !place.has(n.id)) place.set(n.id, n);
    const caches = s => [...s].filter(x => !place.has(x)).length;
    for (const n of nodes) {
      if (n.copie) { n.renvoi = place.get(n.id); n.sens = parentLien.has(n.k) ? 'd' : 'a'; delete n.plusD; }
      if (n.plusD && !(n.plusD = caches(descendants(n.id)))) delete n.plusD;
      if (n.plusA && !(n.plusA = caches(ascendants(n.id)))) delete n.plusA;
      if (ouverts.has('d:' + n.id) && (!toutDeplie || n.branche || pont.has(n.id) || fr.includes(n.id)) && links.some(l => l.par.includes(n) && l.kids.length)) n.moinsD = true;
      if (ouverts.has('a:' + n.id) && !toutDeplie && !n.copie && parentLien.has(n.k)) n.moinsA = true;
    }
    return { nodes, links, parentLien, refuses, ok: !V || (!bloque && nodes.every(n => n.renvoi || place.get(n.id) === n) && lisible(nodes, links)) };
    }

    // La ligne à partir de la personne de rang i, déjà placée au bord droit de sa rangée : chaque pas se pose à droite de tout ce qui est
    // sur les rangées qu'il touche, traits compris. pas : 'h' vers un parent, 'b' vers un enfant, 'm' vers un conjoint.
    function prolonger(i) {
      const { ids, pas, unions } = V, bout = g => etendues(nodes, links).get(g)?.[1] ?? -Infinity;
      const neuf = (id, g, s) => { const la = nodes.some(n => n.id === id), n = add(id, g, s); n.ligne = true; if (la) n.copie = true; return n; };
      // À la jonction, là où la ligne redescend : les autres frères et sœurs, entre les deux qui la portent.
      // Plus de ENTRE_DEUX, et la ligne finit par cette descente : à la suite, à droite, pour ne pas l'étirer hors de l'écran
      const fratrie = l => { for (const e of enfantsU(l.u).sort(parAge)) if (!ids.includes(e) && !nodes.some(x => x.id === e)) {
        const m = neuf(e, l.par[0].g + 1, Math.max(bout(l.par[0].g + 1) + ECART_BORD, l.par.reduce((t, p) => t + p.s, 0) / l.par.length)); m.plusD = 1; m.fratrie = true; l.kids.push(m); } };
      let n = nodes.findLast(x => x.id === ids[i]);
      while (i < pas.length) {
        const u = unions[i], g = n.g;
        if (pas[i] === 'm') {
          let l = links.find(l => l.u === u && l.par.includes(n));
          if (!l) links.push(l = { u, par: [n, neuf(ids[i + 1], g, bout(g) + 1)], kids: [] });
          n = l.par.find(x => x.id === ids[i + 1]); i++;
        } else if (pas[i] === 'h') {
          const ps = pereMere(u).map(p => p.id).sort((x, y) => (x === ids[i + 1]) - (y === ids[i + 1]));
          const s = Math.max(bout(g - 1) + ECART, n.s - (ps.length - 1) / 2), par = ps.map((x, k) => { const p = neuf(x, g - 1, s + k); p.plusA = 1; return p; });
          delete n.plusA; links.push({ u, par, kids: [n] }); n = par.at(-1); i++;
        } else {
          const jonction = pas[i - 1] === 'h', venu = jonction && links.find(l => l.par.includes(n) && l.kids.some(k => k.id === ids[i - 1]));
          const apres = jonction && venu?.u === u && pas.slice(i).every(t => t === 'b') && enfantsU(u).filter(e => !ids.includes(e) && !nodes.some(x => x.id === e)).length > ENTRE_DEUX;
          if (venu && !apres) fratrie(venu);
          let l = links.find(l => l.u === u && l.par.includes(n));
          if (!l) { // enfant d'une autre union : le trait de celle-ci part à droite des enfants déjà placés
            const y = autre(u, n.id), d = bout(g + 1) + .25;
            if (!y && n.ligne) n.s = Math.max(n.s, d);
            links.push(l = { u, par: y ? [n, neuf(y, g, Math.max(bout(g) + 1, 2 * d - n.s))] : [n], kids: [] });
          }
          if (jonction && l !== venu) fratrie(l);
          // Toute la descente d'un bloc : chacun sous ses parents, les conjoints tour à tour à droite et à gauche
          const ns = [], ls = []; let s = 0, cote = 1, haut = null;
          for (let r = g + 1; pas[i] === 'b'; r++) {
            const m = { id: ids[++i], g: r, s }; ns.push(m); if (haut) haut.kids.push(m);
            if (pas[i] !== 'b') break;
            const y = autre(unions[i], m.id), e = y && { id: y, g: r, s: s + cote }; if (e) ns.push(e);
            ls.push(haut = { u: unions[i], par: e ? [m, e] : [m], kids: [] }); if (e) { s += cote / 2; cote = -cote; }
          }
          let dx = l.par.reduce((t, p) => t + p.s, 0) / l.par.length;
          for (const [r, [min]] of etendues(ns, ls)) dx = Math.max(dx, bout(r) + ECART - min);
          const vrai = new Map(ns.map(m => { const v = neuf(m.id, m.g, m.s + dx); if (ids.includes(m.id)) v.plusD = 1; return [m, v]; }));
          l.kids.push(vrai.get(ns[0]));
          for (const x of ls) links.push({ u: x.u, par: x.par.map(m => vrai.get(m)).sort((a, b) => a.s - b.s), kids: x.kids.map(m => vrai.get(m)) });
          if (apres) fratrie(l);
          n = nodes.findLast(x => x.id === ids[i]);
        }
      }
    }

    // Des frères et sœurs de l'un après l'autre vers le bord (cote : -1 à gauche, 1 à droite), au plus près de ce qui est déjà placé.
    // Une branche ouverte est un bloc rigide : elle s'écarte jusqu'à ne plus rien toucher, sur toutes ses rangées.
    function ranger(ids, g, cote) {
      let avant = ECART_BORD;
      return ids.map(id => {
        const ouvre = ouverts.has('d:' + id), b = ouvre ? disposer(id, { ouverts, toutDeplie }, new Set([...affiches, ...nodes.map(n => n.id)])) : { nodes: [{ id, g: 0, s: 0, plusD: 1 }], links: [] };
        const ici = etendues(nodes, links), bloc = etendues(b.nodes, b.links), ecart = ouvre ? ECART : avant; let s = -Infinity;
        for (const [r, [min, max]] of bloc) { const e = ici.get(g + r); if (e) s = Math.max(s, (cote > 0 ? e[1] - min : max - e[0]) + (r ? ECART : ecart)); }
        avant = ouvre ? ECART : 1;
        const vrai = new Map(b.nodes.map(n => { const v = add(n.id, g + n.g, n.s + cote * s); if (n.plusD) v.plusD = 1; if (n.id !== id && affiches.has(n.id)) v.copie = true; return [n, v]; }));
        for (const n of b.nodes) if (n.renvoi) { vrai.get(n).renvoi = vrai.get(n.renvoi); vrai.get(n).sens = n.sens; }
        for (const n of b.nodes) if (n.id !== id && !vrai.get(n).copie && nodes.some(x => x.id === n.id && x !== vrai.get(n) && !b.nodes.some(y => vrai.get(y) === x))) vrai.get(n).copie = true;
        for (const l of b.links) links.push({ u: l.u, par: l.par.map(n => vrai.get(n)), kids: l.kids.map(n => vrai.get(n)) });
        const moi = vrai.get(b.nodes.find(n => n.id === id)); moi.branche = true; return moi;
      });
    }

    // Les ancêtres de c (et de son conjoint, s'il est donné), rangée par rangée, puis leur place. Le couple commun à plusieurs
    // personnes est relié à toutes, au-dessus de la plus haute ; s'il est dans refus, à la première seulement, les autres ont un renvoi.
    function ancetres(c, prof, refus, conjoint) {
      const n0 = { id: c, g: 0, r: prof, cle: '0' }, n1 = conjoint && { id: conjoint, g: 0, r: prof, cle: '1' }, debut = n1 ? [n0, n1] : [n0];
      // Les deux lignes qui mènent aux ancêtres communs du couple montent jusqu'à eux, même au-delà de la profondeur affichée
      const voie = V?.pas[0] === 'h' ? new Set(V.ids.slice(1, V.i0)) : new Set(n1 ? parente(c, conjoint)[2].flatMap(z => debut.flatMap(n => monter(n.id, z).slice(1))) : []);
      const ns = [...debut], ls = [], vus = new Map(ns.map(n => [n.id, n])), faits = new Map();
      // Enfant fictif du centre et de son conjoint : les deux branches se placent comme celles d'un père et d'une mère
      const bas = n1 && { id: '', g: 1 }; if (bas) { bas.haut = { par: debut, kids: [bas], ids: [], freres: [] }; debut.forEach(n => n.bas = bas.haut); }
      for (let rang = debut; rang.length;) {
        const groupes = new Map(), suite = [];
        for (const n of rang) { const u = !n.renvoi && parentsU.get(n.id); if (u && pereMere(u).length) groupes.set(u, [...(groupes.get(u) || []), n]); }
        for (const [u, tous] of groupes) {
          const deja = faits.get(u);
          if (deja) { if (refus.has(u)) tous.forEach(k => k.renvoi = deja.par[0]); else tous.forEach(k => { deja.kids.push(k); k.haut = deja; }); continue; }
          const r = Math.max(...tous.map(k => k.r));
          // Au bord de ce qui est affiché, des parents communs à deux personnes sont montrés quand même
          if (r <= 0 && (tous.length < 2 || refus.has(u))) { tous.forEach(k => k.plus = true); continue; }
          const par = pereMere(u).map((p, i) => { const n = { id: p.id, g: 0, r: Math.max(reste('a:' + p.id, r - 1, prof), voie.has(p.id) ? 1 : 0), cle: tous[0].cle + i, rang: i };
            if (vus.has(p.id)) n.renvoi = vus.get(p.id); else vus.set(p.id, n); ns.push(n); suite.push(n); return n; });
          const kids = refus.has(u) ? tous.slice(0, 1) : tous, l = { u, par, kids };
          faits.set(u, l); tous.slice(kids.length).forEach(k => k.renvoi = par[0]);
          kids.forEach(k => k.haut = l); par.forEach(p => p.bas = l); ls.push(l);
        }
        rang = suite;
      }
      // Rangées : au-dessus de tous ses enfants, et les deux parents ensemble. Un trait long réserve sa place dans les rangées qu'il traverse.
      for (let bouge = true; bouge;) { bouge = false;
        for (const l of ls) { const g = Math.min(...l.kids.map(k => k.g)) - 1; for (const p of l.par) if (p.g !== g) { p.g = g; bouge = true; } } }
      for (const l of ls) l.kids.sort((a, b) => a.cle < b.cle ? -1 : 1);
      // Frères et sœurs des ancêtres ; ceux du centre sont placés à part, comme ceux déjà affichés ailleurs dans l'arbre
      const vusF = new Set([...nodes.map(n => n.id), ...fr, ...vus.keys()]), racine = bas || n0, refuses = [], chemin = { '-1': [], 1: [] };
      for (const l of ls) { l.freres = []; l.ids = [];
        if ((fratries || jonction?.has(l.u)) && !l.kids.includes(n0)) for (const e of enfantsU(l.u).sort(parAge)) if (!vusF.has(e) && !hors.has(e)) { vusF.add(e); l.ids.push(e); } }
      // Fratrie réunie : de chaque côté, le maillon de la chaîne qui y mène se tourne vers l'autre (dedans : 1 = à droite) ; là où elles se rejoignent, chacun reste de son côté (tenu)
      const chaine = n => { const t = []; for (let x = n; x; x = x.bas?.kids[0]) t.push(x); return t; }, traits = [];
      for (const l of ls) for (let i = 1; i < l.kids.length; i++) {
        const a = chaine(l.kids[i - 1]), b = chaine(l.kids[i]);
        for (const x of a) { if (b.includes(x.bas?.kids[0])) { x.tenu = -1; break; } x.dedans ??= 1; }
        for (const x of b) { if (a.includes(x.bas?.kids[0])) { x.tenu = 1; break; } x.dedans ??= -1; }
      }
      // La ligne continue à droite : ceux qui y mènent se tournent vers ce bord. Quand elle repart de la dernière par un autre mariage,
      // ses frères et sœurs, qui l'en sépareraient, ne sont pas montrés.
      let bloque = false;
      if (sortie > 0 && V.pas[0] === 'h') {
        const ch = V.ids.slice(1, sortie + 1).map(x => ns.find(n => n.id === x));
        bloque = ch.some(x => !x?.haut && x !== ch.at(-1)) || ch.some(x => x.bas.kids.length > 1 || [x.dedans, x.tenu].includes(-1) || x.bas.par.some(y => y !== x && [y.dedans, y.tenu].includes(1)));
        if (!bloque) { ch.forEach(x => x.dedans = 1); chemin[1] = ch; const der = ch.at(-1); if (V.unions[sortie] !== der.bas.u && der.haut) der.haut.ids = []; }
      }
      // Branches ouvertes, la dernière d'abord : ses ascendants jusqu'au centre se tournent vers le bord de l'arbre
      for (const cle of [...ouverts].reverse()) {
        const id = cle.slice(2), l = cle[0] === 'd' && ls.find(l => l.ids.includes(id)); if (!l) continue;
        const ch = []; for (let x = l.kids[0]; x && x !== racine; x = x.bas?.kids[0]) ch.unshift(x);
        const cote = ch[0].rang || ch[0] === n1 ? 1 : -1, pris = chemin[cote];
        // Une fratrie réunie (mariage entre parents) a déjà choisi de quel côté se tournent ses maillons : elle passe avant
        const pas = x => x.haut.kids.length > 1 || [x.dedans, x.tenu].includes(-cote) || x.bas.par.some(y => y !== x && [y.dedans, y.tenu].includes(cote));
        if (ch.some(pas) || ch.some((x, i) => pris[i] && pris[i] !== x)) { refuses.push(id); continue; }
        if (ch.length > pris.length) chemin[cote] = ch;
        ch.forEach(x => x.dedans = cote);
      }
      const ordre = ({ par: [p, q] }) => !q ? [p] : p.dedans === 1 || q.dedans === -1 ? [q, p] : [p, q];
      // Les deux bords : du centre vers le haut, toujours le parent le plus à l'extérieur. Leurs frères et sœurs sont placés à la fin.
      const auBord = new Set(), bords = [];
      if (racine.haut) for (const cote of [-1, 1]) {
        const bout = l => cote < 0 ? ordre(l)[0] : ordre(l).at(-1);
        for (let x = bout(racine.haut); x?.haut && x.haut.kids.length === 1 && !auBord.has(x); x = bout(x.haut)) { auBord.add(x);
          if (x.haut.ids.length) bords.push({ u: x.haut.u, l: x.haut, ids: x.haut.ids, g: x.g, cote }); }
      }
      bords.sort((a, b) => b.g - a.g);
      const frere = (l, id, g, s) => { const n = { id, g, frere: true }; ns.push(n); l.freres.push(n); seul(n, s); return n; };
      // Blocs rigides : chacun ses places relatives ; on les rapproche au plus près, sans chevauchement sur aucune rangée
      const seul = (n, x) => { n.s = x; n.bloc = { ns: [n] }; };
      const unir = (a, b, dx) => { if (a === b) return; for (const n of b.ns) { n.s += dx; n.bloc = a; a.ns.push(n); } };
      function placer(n) {
        if (n.bloc) return;
        const l = n.haut; if (!l) return seul(n, 0);
        l.par.forEach(placer);
        const [p, q] = l.par;
        if (q && p.bloc !== q.bloc) {
          const [g, d] = ordre(l), droite = new Map(), gauche = new Map();
          for (const x of g.bloc.ns) if (!droite.has(x.g) || x.s > droite.get(x.g).s) droite.set(x.g, x);
          for (const x of d.bloc.ns) if (!gauche.has(x.g) || x.s < gauche.get(x.g).s) gauche.set(x.g, x);
          let dx = -Infinity;
          for (const [r, x] of droite) { const y = gauche.get(r); if (y) dx = Math.max(dx, x.s - y.s + (x === g && y === d ? 1 : ECART)); }
          unir(g.bloc, d.bloc, dx);
        }
        const m = l.par.reduce((t, x) => t + x.s, 0) / l.par.length;
        // Fratrie d'un ancêtre : du côté opposé à son conjoint ; entre les deux premiers quand plusieurs branches partent de là
        const nf = auBord.has(l.kids[0]) ? 0 : l.ids.length, large = Math.max(0, nf + 1 - ECART_FRATRIE), duo = l.kids.length > 1;
        const x0 = m - ((l.kids.length - 1) * ECART_FRATRIE + (duo ? large : 0)) / 2, sens = duo || !nf || ordre(l.kids[0].bas).at(-1) === l.kids[0] ? 1 : -1, pas = duo ? (ECART_FRATRIE + large) / (nf + 1) : 1;
        l.ids.slice(0, nf).forEach((id, i) => unir(p.bloc, frere(l, id, p.g + 1, x0 + sens * pas * (sens < 0 ? nf - i : i + 1)).bloc, 0));
        l.kids.forEach((k, i) => { seul(k, x0 + i * ECART_FRATRIE + (i && large)); unir(p.bloc, k.bloc, 0);
          for (let g = p.g + 1; g < k.g; g++) { const t = { g, s: 0 }; seul(t, k.s); unir(p.bloc, t.bloc, 0); traits.push(t); } });
      }
      placer(bas || n0);
      const reunis = ls.filter(l => l.kids.length > 1).map(l => l.u);
      // Le centre reste sur la rangée juste sous ses parents : ses frères et sœurs y sont
      const droit = !n0.haut || n0.haut.par[0].g === -1;
      // Contrôle avec les fratries, celles des bords comprises
      const essai = ls.map(l => ({ par: l.par, kids: [...l.kids, ...l.freres] })), tous = [...ns];
      for (const { l, ids, g, cote } of bords) { const rang = tous.filter(n => n.g === g).map(n => n.s), s = cote < 0 ? Math.min(...rang) : Math.max(...rang);
        ids.forEach((id, i) => { const n = { id, g, s: s + cote * (i + ECART_BORD) }; tous.push(n); essai[ls.indexOf(l)].kids.push(n); }); }
      return { ns, ls, debut, reunis, bords, refuses, bloque, ok: !reunis.length || (droit && lisible(tous, bas ? [...essai, bas.haut] : essai, true)) };
    }
  }
  // Frères et sœurs du centre et de ses ancêtres dont la branche fermée peut s'ouvrir, parmi ceux que veut(tuile) retient.
  // Du plus lointain au plus proche : dans ouverts, les derniers passent avant ; ceux qui ne tiennent pas avec les autres sont écartés.
  function branches(c, { ouverts = new Set(), toutDeplie = false } = {}, veut) {
    const L = disposer(c, { ouverts, toutDeplie, fratries: true }), parents = new Set(L.links.flatMap(l => l.par));
    const ids = L.nodes.filter(n => n.id !== c && n.g <= 0 && n.plusD && L.parentLien.has(n.k) && !parents.has(n) && veut(n, L)).sort((a, b) => a.g - b.g).map(n => n.id);
    const refuses = new Set(disposer(c, { ouverts: new Set([...ids.map(x => 'd:' + x), ...ouverts]), toutDeplie, fratries: true }).refuses);
    return ids.filter(x => !refuses.has(x));
  }
  // Centrer l'arbre sur cette personne montre-t-il plus qu'elle et ses conjoints ? Il faut des parents, des frères et sœurs ou des enfants
  const centrable = id => { const u = parentsU.get(id); return !!u && (pereMere(u).length > 0 || enfantsU(u).length > 1) || (unionsDe.get(id) || []).some(v => enfantsU(v).length); };
  return { disposer, branches, centrable, parentsU, unionsDe, enfantsU, pereMere, parente };
}

// Étendue de chaque rangée : tuiles, traits de fratrie juste au-dessus, traits longs qui la traversent (rangée → [min, max])
function etendues(ns, ls) {
  const m = new Map(), mettre = (g, s) => { const e = m.get(g); if (!e) m.set(g, [s, s]); else { if (s < e[0]) e[0] = s; if (s > e[1]) e[1] = s; } };
  for (const n of ns) mettre(n.g, n.s);
  for (const l of ls) if (l.kids.length) { const g = l.par[0].g + 1; mettre(g, l.par.reduce((t, p) => t + p.s, 0) / l.par.length);
    for (const k of l.kids) for (let r = g; r <= k.g; r++) mettre(r, k.s); }
  return m;
}
// Toutes les branches communes réunies si le dessin reste lisible ; sinon une par une, celles qui le permettent
function auMieux(dessiner) {
  const tout = dessiner(new Set()); if (tout.ok) return tout;
  const refus = new Set(tout.reunis);
  // Refuser une réunion peut en faire apparaître d'autres
  for (let d = dessiner(refus); d.reunis.length; d = dessiner(refus)) d.reunis.forEach(u => refus.add(u));
  for (const u of [...refus]) { refus.delete(u); if (!dessiner(refus).ok) refus.add(u); }
  return dessiner(refus);
}
// Aucune tuile sur une autre, aucun trait de fratrie sur celui d'une autre, aucun trait long (enfant placé plus bas que sa fratrie)
// sur une tuile ou sur un autre trait ; couplesCote : conjoints toujours voisins
export function lisible(ns, ls, couplesCote) {
  const parRang = (l, g) => { const m = new Map(); for (const x of l) { if (!m.has(g(x))) m.set(g(x), []); m.get(g(x)).push(x); } return m; };
  const rangs = parRang(ns, n => n.g);
  for (const r of rangs.values()) { r.sort((a, b) => a.s - b.s); for (let i = 1; i < r.length; i++) if (!(r[i].s - r[i - 1].s >= 1 - EPS)) return false; }
  const barres = new Map(), entre = ([a, b], s) => s > a - EPS && s < b + EPS;
  for (const [g, t] of parRang(ls.filter(l => l.kids.length), l => l.par[0].g + 1)) {
    const e = t.map(l => { const xs = [l.par.reduce((a, p) => a + p.s, 0) / l.par.length, ...l.kids.map(k => k.s)]; return [Math.min(...xs), Math.max(...xs)]; }).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < e.length; i++) if (e[i][0] <= e[i - 1][1] + EPS) return false;
    barres.set(g, e);
  }
  for (const l of ls) for (const k of l.kids) for (let g = l.par[0].g + 1; g < k.g; g++) {
    if ((rangs.get(g) || []).some(n => Math.abs(n.s - k.s) < .6)) return false;
    if ((barres.get(g + 1) || []).some(e => entre(e, k.s))) return false;
    if (ls.some(m => m.par[0].g === g && m.par.length > 1 && entre([m.par[0].s, m.par[1].s].sort((a, b) => a - b), k.s))) return false;
  }
  return !couplesCote || ls.every(({ par: [p, q] }) => !q || Math.abs(rangs.get(p.g).indexOf(p) - rangs.get(p.g).indexOf(q)) === 1);
}
