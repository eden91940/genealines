// Security headers of all the answers (server/access.js). tools/serve.py reads the same list, for local tests.
// A library, font or service added to the site must be listed here, otherwise the browser blocks it (checked by tools/test_security.mjs).
export const CSP = [
  "default-src 'none'",
  // No script inside the pages or from elsewhere: a text of the data cannot become code. Libraries: one precise version.
  "script-src 'self' https://unpkg.com/leaflet@1.9.4/ https://unpkg.com/leaflet.markercluster@1.5.3/ https://unpkg.com/maplibre-gl@5.24.2/ https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.1.4/ https://cdn.jsdelivr.net/npm/d3@7.9.2/ https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/",
  // 'unsafe-inline': colours of the families and places of the tiles are set through style="…"
  "style-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/ https://unpkg.com/leaflet.markercluster@1.5.3/ https://unpkg.com/maplibre-gl@5.24.2/ https://fonts.googleapis.com/",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://tile.openstreetmap.org https://tiles.openfreemap.org https://unpkg.com/leaflet@1.9.4/",
  "connect-src 'self' https://tiles.openfreemap.org",
  "worker-src blob:",                                       // MapLibre draws the maps in a "worker"
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'self'",
].join('; ');

export const HEADERS = {
  'Content-Security-Policy': CSP,
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  // Other sites receive only the address of the site, without the page; OpenStreetMap requires it (403 otherwise)
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
};
