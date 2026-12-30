// En-têtes de sécurité de toutes les réponses (serveur/acces.js). outils/servir.py lit la même liste, pour l'essai local.
// Une bibliothèque, une police ou un service ajouté au site doit figurer ici, sinon le navigateur le bloque (contrôlé par outils/tester_securite.mjs).
export const CSP = [
  "default-src 'none'",
  // Aucun script dans les pages ni venu d'ailleurs : un texte des données ne peut pas devenir du code. Bibliothèques : une version précise.
  "script-src 'self' https://unpkg.com/leaflet@1.9.4/ https://unpkg.com/leaflet.markercluster@1.5.3/ https://unpkg.com/maplibre-gl@5.24.2/ https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.1.4/ https://cdn.jsdelivr.net/npm/d3@7.9.2/ https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/",
  // 'unsafe-inline' : couleurs des familles et places des tuiles sont posées par style="…"
  "style-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/ https://unpkg.com/leaflet.markercluster@1.5.3/ https://unpkg.com/maplibre-gl@5.24.2/ https://fonts.googleapis.com/",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://tile.openstreetmap.org https://tiles.openfreemap.org https://unpkg.com/leaflet@1.9.4/",
  "connect-src 'self' https://tiles.openfreemap.org",
  "worker-src blob:",                                       // MapLibre dessine les cartes dans un « worker »
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'self'",
].join('; ');

export const ENTETES = {
  'Content-Security-Policy': CSP,
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  // Les autres sites ne reçoivent que l'adresse du site, sans la page ; OpenStreetMap l'exige (403 sinon)
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
};
