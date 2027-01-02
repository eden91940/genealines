# Changelog

Versions follow [semantic versioning](https://semver.org): the first number changes when you have something to do by hand, which is then explained here.

## 2.10.1 (2027-01-02)

- Profile on a phone: a double tap now also enlarges it to the top when it is at its default height, and the long press answers after a fifth of a second.
- Nothing to change in your trees.

## 2.10.0 (2027-01-02)

- Profile on a phone: it now takes half of the browser in the Couples view too, as in Lines and Map (it took 42%).
- **Double tap** on an enlarged profile, outside its buttons and links: it goes back to its default height. The view behind it, chart, couples or map, is framed again in the room it has, also when the profile is pulled down.
- The long press answers after a quarter of a second, and the small bar at the top turns dark as soon as the profile is held, by the bar too.
- Nothing to change in your trees.

## 2.9.2 (2027-01-02)

- Help page on a phone: the foot stays on one line. The date and the number of the deployment are only shown on a wider screen, and "Created by …" is as small as the rest.
- Nothing to change in your trees.

## 2.9.1 (2027-01-02)

- After an update of the site, a page shown again without being loaded (Back button from the help page, tab left open) kept running the old code. The tree and the home page now load again when they come back, if the site has changed since.
- Profile on a phone: the long press of 2.8.0 accepts a thumb that slides slowly while pressing; the text started scrolling instead.
- Nothing to change in your trees.

## 2.9.0 (2027-01-02)

- Help page: the foot can say **who made the site**, "Created by …", with an envelope. It opens the same message menu as the envelope of a profile, to the contact of the tree (`meta.contact`).
  To show it, add `export const AUTHOR = 'Your name';` to `public/js/site-version.js`. Without it, nothing appears.
- Nothing to change in your trees.

## 2.8.1 (2027-01-02)

- Couples view: each row carries the name of a generation, but people were placed by rank of descent alone. A child born in 2024 could therefore appear among "Generation Z".
  Children born much later than the others of their row now go down to the row of their time, with a longer line; their own descendants follow them. Brothers and sisters always stay side by side, and the ancestors of the person in the centre, with their brothers and sisters, stay just above their child.
- Nothing to change in your trees. Only years that are read or approximate move anyone: without a date of birth, a person stays on the row of their descent.

## 2.8.0 (2027-01-02)

- Profile on a phone: a **long press anywhere on it** (about a third of a second) now lets you pull it up or down with your finger, to enlarge, reduce or close it. The handle at the top still works straight away.
  A finger that moves at once scrolls the text, as before, and a tap on a button or a link still opens it.
- On a phone, a long press on a profile therefore no longer selects its text or opens the menu of a link.
- Nothing to change in your trees.

## 2.7.1 (2027-01-02)

- Couples view, "All siblings": the other partners of a parent or an ancestor now appear beside them too, as soon as one of the two is living. Centred on a child, the tree therefore shows their parent's new partner.
- Nothing to change in your trees.

## 2.7.0 (2027-01-02)

- Couples view, **"All siblings"**: the partners of the brothers and sisters now appear beside them as soon as one of the two is living, even when the couple has no children or its branch stays folded.
  Before, a partner only appeared once the branch was unfolded. Without this button, the tree is the same as before.
- Nothing to change in your trees.

## 2.6.1 (2027-01-01)

- Home page on a phone: a story now fills the height of the screen, up to 9 lines instead of 1 to 3, so "Read more" appears only for long stories or small screens. A two-line title is no longer squeezed by the text.
- Small map of the home page: place names no longer cover "Help" and "Other trees".
- Nothing to change in your trees.

## 2.6.0 (2026-12-31)

- **Email alert for an access request**: the subject and the text now give the first name and surname of the person asking, and the tree they want, instead of "someone".
  The name therefore passes through Resend, as the tree already did; the person's address and link with the family still stay in `/admin`.
  New optional variable `ALERT_NAME` in `wrangler.jsonc`: the name of your site, at the start of the subject.
- Admin page: "Send" is now on every active invitation, even one already opened, and opens Gmail with the message filled in, as accepting a request does (on a phone, the mail application).
  If the browser blocks Gmail, the message is copied. The recipient is to be filled in once the page has been reloaded: the address is erased on acceptance.
- Nothing to change in your trees.

## 2.5.0 (2026-12-31)

- **GEDCOM import**, largely rewritten. It stopped when someone had no birth date, or gave ids that `check.py` refused.
- **Living people in an import**: someone born "about 1990", or without any date, was not marked as living. Anyone without a known death who may have been born less than 100 years ago now is; for a person without dates, their relatives tell.
  **If you imported a GEDCOM file before this version**, run `check.py` and read its "add living" warnings, and look at the people without a birth date.
- The import now takes over the sources of each fact, several occupations, censuses, divorces, marriage contracts, married names and Republican and Julian dates (converted, with the original in a note).
  It reads UTF-16, ANSEL and the older character sets, and lists what it could not import.
- `--merge` keeps ids, even when a name or a date was corrected in your software, and `photoConsent`.
- The project's demo says what it is, has an image and a title for shared links, and can be found by search engines. **Your site does not change**: it stays out of search engines.
- Documentation: `UPGRADING.md` (from version 1 to 2) and a code of conduct.
- Nothing to change in your trees.

## 2.4.2 (2026-12-31)

- Example trees in French, Italian and German: occupations agree with the person, a man or a woman ("Instituteur", "Institutrice").
- Nothing to change in your trees.

## 2.4.1 (2026-12-31)

- The four example trees are now translated into **Spanish**: stories, notes, occupations and sources.
- Language menu: Spanish comes between French and Italian.
- Translations of a tree: an occupation can have one word for a man and one for a woman, `"Weaver": "Tejedor|Tejedora"` (see `DATA.md`).
- Nothing to change in your trees.

## 2.4.0 (2026-12-31)

- The interface is now in **Spanish** too, with the words used in Spain: every label, the kinship phrases, the occupations, dates ("28 de diciembre de 1918"), help and guided tour.
- A tree can be written in Spanish (`meta.language`: `es`); the phrases that express doubt are in `DATA.md`. Spanish first names are counted with the others (John, Juan).
- The stories and notes of a tree show as written until you translate them: `node tools/translations.mjs --to-translate es <tree>`. The example trees are not translated into Spanish yet.
- Map and timeline of a person: a French "à" and French quotation marks no longer appear in the other languages.
- Nothing to change in your trees.

## 2.3.2 (2026-12-31)

- Profiles: the dots between two texts have the same space on both sides. They are gone where they were not needed: before a flag, between birthplaces, and between an event and its place, now separated by a comma.
- Family, place, marriage and person profiles: the coloured shape, the flag and the text at the top are level with one another.

## 2.3.1 (2026-12-31)

- Clearer labels. English: "Reset" (Couples), "Fit to view", "Farming". French: "Simple visite", and "Désactiver" for an invitation.
- German: "Profil", "Ereignisse", "Statistik" and "Diashow" replace "Karteikarte", "Daten", "Zahlen" and "Diaschau". Italian: "Home", "Statistiche", "Luogo d'origine" and "Interscambio" replace "Inizio", "Dati", "Culla" and "Coincidenza".

## 2.3.0 (2026-12-31)

- Help: a "Stats" tab explains what each of the five subjects holds, with the figures of your own tree, and how to move around (`/help#stats`). "I'd like to…" has a new question about the family in figures.
- Guided tour: a sixth stop, on the Stats button of the map.

## 2.2.1 (2026-12-31)

- Stats: more first names are counted together across languages.

## 2.2.0 (2026-12-31)

- The Occupations button becomes **Stats**, with five subjects: ages, first names, occupations, families and travels. Each figure leads to the people behind it, for the whole family or for the ancestors only.
- First names are counted together across languages (John, Jean, Giovanni), or as written if you prefer (`public/js/first-names.js`).
- Stats is also in Couples. The tree does not move by itself there: choosing a group of siblings unfolds it, choosing a person centres the tree on them.
- A round arrow, next to the cross, goes back one step, like the Back button of the browser. Every screen has its own address (`#chart/stats/ages`); addresses of occupations do not change.
- Couples: with a profile open, the labels of the bar at the bottom shorten on medium screens, so that no button is hidden under the profile.
- Nothing to change in your trees.

## 2.1.2 (2026-12-31)

- The metro map view is now called "Lines" in English and "Linee" in Italian, instead of "Chart" and "Schema". It stays "Plan" in French and German.
- Addresses do not change (`#chart/…`): links already sent still work.

## 2.1.1 (2026-12-31)

- Places in the United States show the American flag, with its stripes, instead of a blue and red dot. Every country mark is now a small rectangular flag.
- Chart: a person who is also in another tree keeps their name and the button to that tree, even at the edge of the screen.
- Example trees: the American tree is joined to the others by a couple, Grace Hayes and Simon Valmont. All the example trees can now be reached from one another.

## 2.1.0 (2026-12-30)

- Occupations: a button on the chart and on the map lists the occupations of the tree, by number, by field, or handed down from parent to child. Choosing one lights up its people and leads to their profiles.
- In a profile, each occupation shows how many people share it and leads to them. The search finds occupations too.
- The same trade is counted once whatever the word or the language of the record (`public/js/trades-list.js`). A trade the site does not know is counted under its own words.
- Nothing to change in your trees: the `occupation` field is read as it is.

## 2.0.0 (2026-12-30)

The whole project is now in English: folders, files, code, comments, messages, tests, and the format of the trees. **Moving from version 1 takes a few steps by hand**: README, "From version 1 to 2".

- Trees: `public/trees/<tree>/family-<tree>.json`, with English field names (`DATA.md`). `node tools/convert_tree.mjs` converts yours, photos and translations included, and refuses to write anything if something would be lost.
- `meta.language`: the language a tree is written in. Its readers see the original text; the others, the translations.
- English is the source language of the interface; French is a translation like Italian and German.
- `server/`, `tools/` and `public/languages/` replace `serveur/`, `outils/` and `public/langues/`. `check.py`, `serve.py`, `add_photo.py`… replace the French names, options included.
- Emails to the admin are in English, or in the language of `ALERT_LANGUAGE`. `ALERT_TO` replaces `ALERTE_A`, which still works.
- Nothing changes for guests: links, invitations, devices and choices already made are kept.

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
