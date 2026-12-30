# Changelog

Versions follow [semantic versioning](https://semver.org): the first number changes when you have something to do by hand, which is then explained here.

## 1.3.0 (2026-12-30)

- Addresses in English: `/tree`, `/slideshow`, `/help`, `/enter`, and `#chart/person/…`, `#couples/…`, `#map`. The French ones still work: links and invitations already sent open the right page.
- The pages in `public/` have English file names.

## 1.2.0 (2026-12-30)

- `NOM` in `public/js/version-site.js`: your site's name, shown before its number on the help page.
- `SOURCES.md`: public registers and archives by country, with a matching request in `PROMPTS.md` and a rule for agents.
- README: the project presented as an open base with several views; contributions welcome.
- Tests: language chosen on a first visit.

## 1.1.0 (2026-12-30)

- A site's repository can hold only its data and settings: `node outils/genealines.mjs installer` brings the code back at the recorded version, during deployment too (README, "Without a copy of the code").
- `public/js/version-site.js`: a number for your own site, shown on the help page next to the version of Genealines.
- An update now stops only for unsaved changes in the files it replaces.

## 1.0.0 (2026-12-30)

First numbered version.

- Chart, couples, map, slideshow, help and guided tour, in English, French, Italian and German.
- Private by default, with invitations and access requests (Cloudflare Workers and D1).
- Four invented example trees.
- `node outils/genealines.mjs`: follow and update the version a site runs on.
- The help page shows the version of Genealines and the date of the site's last deployment.
