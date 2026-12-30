// Background of the maps (tree, home page, slideshow): OpenStreetMap, with place names in the language of the site.
// Vector tiles from OpenFreeMap (free, without a key), drawn by MapLibre in a Leaflet layer: the names in each language
// are in the data, ours to choose. Without WebGL or if this service does not answer: the OpenStreetMap images (local names).
import { language } from './language.js';

const STYLE = 'https://tiles.openfreemap.org/styles/bright';
const CDN = 'https://unpkg.com/', ZOOM_MAX = 18;
const FILES = {
  css: ['maplibre-gl@5.24.2/dist/maplibre-gl.css', 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK'],
  gl: ['maplibre-gl@5.24.2/dist/maplibre-gl.js', 'sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF'],
  bridge: ['@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js', 'sha384-tXYNKOHx4T02jMP7YYCtBxPIv1B5gaA5mcVPBzqMp6d7VzWzxJgI2aWF/nJLrQdS'],
};
const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const CREDITS = `<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> ${OSM}`;

const load = ([path, integrity]) => new Promise((ok, no) => {
  const css = path.endsWith('.css'), e = document.createElement(css ? 'link' : 'script');
  Object.assign(e, { integrity, crossOrigin: 'anonymous', onload: ok, onerror: () => no(new Error(`${path}: not loaded`)) }, css ? { rel: 'stylesheet', href: CDN + path } : { src: CDN + path });
  document.head.append(e);
});

// Name in the language of the site; failing that in Latin letters ("Tūnis" rather than the Arabic), then the local name
const placeName = l => ['coalesce', ['get', `name:${l}`], ['get', 'name:latin'], ['get', 'name']];
function translateStyle(style, l) {
  for (const c of style.layers) { const t = c.layout?.['text-field']; if (t && JSON.stringify(t).includes('"name')) c.layout['text-field'] = placeName(l); }
  return style;
}

// Layers removed from the background: ferry lines, dashes out at sea that could be taken for the family's journeys
const HIDDEN_NODES = new Set(['ferry']);
const lightenStyle = style => ({ ...style, layers: style.layers.filter(c => !HIDDEN_NODES.has(c.id)) });

const webgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
const readStyle = () => fetch(STYLE, { signal: AbortSignal.timeout?.(8000) }).then(r => { if (!r.ok) throw new Error(`${STYLE} : ${r.status}`); return r.json(); });

export async function setUpBackdrop(map) {
  map.setMaxZoom(ZOOM_MAX); // straight away: the clusters of points depend on it, the background comes later
  try {
    if (!webgl()) throw new Error('WebGL absent');
    const [style] = await Promise.all([readStyle(), load(FILES.css), load(FILES.gl).then(() => load(FILES.bridge))]);
    L.maplibreGL({ style: translateStyle(lightenStyle(style), language), attributionControl: { customAttribution: CREDITS } }).addTo(map);
  } catch (e) {
    console.warn('Translated map background not available, OpenStreetMap images instead', e);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: OSM, maxZoom: ZOOM_MAX }).addTo(map);
  }
}
