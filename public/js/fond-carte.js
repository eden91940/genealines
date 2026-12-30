// Fond des cartes (arbre, accueil, diaporama) : OpenStreetMap, avec les noms de lieux dans la langue du site.
// Tuiles vectorielles d'OpenFreeMap (gratuites, sans clé), dessinées par MapLibre dans un calque Leaflet : les noms de chaque langue
// sont dans les données, à nous de choisir. Sans WebGL ou si ce service ne répond pas : les images d'OpenStreetMap (noms locaux).
import { langue } from './langue.js';

const STYLE = 'https://tiles.openfreemap.org/styles/bright';
const CDN = 'https://unpkg.com/', ZOOM_MAX = 18;
const FICHIERS = {
  css: ['maplibre-gl@5.24.2/dist/maplibre-gl.css', 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK'],
  gl: ['maplibre-gl@5.24.2/dist/maplibre-gl.js', 'sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF'],
  pont: ['@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js', 'sha384-tXYNKOHx4T02jMP7YYCtBxPIv1B5gaA5mcVPBzqMp6d7VzWzxJgI2aWF/nJLrQdS'],
};
const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const CREDITS = `<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> ${OSM}`;

const charger = ([chemin, integrity]) => new Promise((ok, non) => {
  const css = chemin.endsWith('.css'), e = document.createElement(css ? 'link' : 'script');
  Object.assign(e, { integrity, crossOrigin: 'anonymous', onload: ok, onerror: () => non(new Error(`${chemin} : pas chargé`)) }, css ? { rel: 'stylesheet', href: CDN + chemin } : { src: CDN + chemin });
  document.head.append(e);
});

// Nom dans la langue du site ; à défaut en lettres latines (« Tūnis » plutôt que l'arabe), puis le nom local
const nomLieu = l => ['coalesce', ['get', `name:${l}`], ['get', 'name:latin'], ['get', 'name']];
function traduireStyle(style, l) {
  for (const c of style.layers) { const t = c.layout?.['text-field']; if (t && JSON.stringify(t).includes('"name')) c.layout['text-field'] = nomLieu(l); }
  return style;
}

// Couches retirées du fond : les lignes de ferries, pointillés en pleine mer que l'on prendrait pour des trajets de la famille
const MASQUEES = new Set(['ferry']);
const allegerStyle = style => ({ ...style, layers: style.layers.filter(c => !MASQUEES.has(c.id)) });

const webgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
const lireStyle = () => fetch(STYLE, { signal: AbortSignal.timeout?.(8000) }).then(r => { if (!r.ok) throw new Error(`${STYLE} : ${r.status}`); return r.json(); });

export async function poserFond(carte) {
  carte.setMaxZoom(ZOOM_MAX); // tout de suite : les regroupements de points en dépendent, le fond arrive après
  try {
    if (!webgl()) throw new Error('WebGL absent');
    const [style] = await Promise.all([lireStyle(), charger(FICHIERS.css), charger(FICHIERS.gl).then(() => charger(FICHIERS.pont))]);
    L.maplibreGL({ style: traduireStyle(allegerStyle(style), langue), attributionControl: { customAttribution: CREDITS } }).addTo(carte);
  } catch (e) {
    console.warn('Fond de carte traduit indisponible, images OpenStreetMap à la place', e);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: OSM, maxZoom: ZOOM_MAX }).addTo(carte);
  }
}
