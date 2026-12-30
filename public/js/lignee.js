// « Remonter une lignée » (vue Carte) : les personnes d'où l'on peut partir et les moments clés à suivre.
// parents : Map id -> [ids] ; vivant(id) ; famille(id) : nom de la ligne.
export function creerLignee({ parents, vivant, famille }) {
  const parentsDe = id => parents.get(id) || [];
  // Les lignées vues d'une personne : une par ancêtre défunt le plus proche (les grands-parents, si les parents vivent).
  // Chacune : ses familles, celle de cet ancêtre d'abord, puis les familles alliées dans l'ordre où on les rencontre en
  // remontant ; dans chaque famille, du plus proche au plus lointain. ch : chemin de la personne de départ à ce membre.
  function lignees(depuis) {
    const tetes = [];
    (function monter(id, avant) {
      if (avant.includes(id)) return;
      const ch = [...avant, id];
      if (avant.length && !vivant(id)) tetes.push(ch); else for (const q of parentsDe(id)) monter(q, ch);
    })(depuis, []);
    return tetes.map(tete => {
      const familles = new Map(), vus = new Set(), file = [tete];
      for (const ch of file) {
        const id = ch.at(-1); if (vus.has(id)) continue; vus.add(id); // implexe : une seule fois, par le chemin le plus court
        if (!vivant(id)) { const f = famille(id); if (!familles.has(f)) familles.set(f, []); familles.get(f).push({ id, ch }); }
        for (const q of parentsDe(id)) if (!ch.includes(q)) file.push([...ch, q]);
      }
      return { id: tete.at(-1), familles: [...familles].map(([nom, membres]) => ({ nom, membres })) };
    });
  }
  // Chemin de la personne de départ à l'un de ses ancêtres (le premier trouvé), ou null
  function chemin(depuis, id, avant = []) {
    if (avant.includes(depuis)) return null;
    const ch = [...avant, depuis]; if (depuis === id) return ch;
    for (const q of parentsDe(depuis)) { const r = chemin(q, id, ch); if (r) return r; }
    return null;
  }
  // Suite des moments d'une vie après l'autre. faitsDe(id) : ses faits dans l'ordre du temps, { cle, lieu, … } ;
  // un fait clé est toujours gardé, un autre seulement s'il change de lieu (demenage). Une vie sans rien : un moment vide.
  // n : rang de la personne ; k : rang du moment dans sa vie ; de : lieu d'où l'on vient ; passage : on arrive de la vie précédente.
  function moments(ch, faitsDe) {
    const out = []; let ou = null;
    ch.forEach((id, n) => {
      let ici = null; const gardes = [];
      for (const f of faitsDe(id)) {
        const bouge = !!f.lieu && f.lieu !== ici; if (!f.cle && !bouge) continue;
        gardes.push({ ...f, demenage: bouge && ici !== null, arrive: bouge && ici === null }); if (f.lieu) ici = f.lieu;
      }
      if (!gardes.length) gardes.push({ type: '', lieu: null });
      gardes.forEach(({ arrive, ...m }, k) => { out.push({ ...m, id, n, k, de: ou, passage: !!arrive && n > 0 }); if (m.lieu) ou = m.lieu; });
    });
    return out;
  }
  return { lignees, chemin, moments };
}
