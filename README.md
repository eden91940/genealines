# Genealines

**An open-source base for your own family tree website: several views of one family, with its photos, stories and sources.**

See your family as a **metro map**, one line per family and one station per person. Or as a classic **couples chart**, or on a **map** of the places where people lived.
All the views share the same data, and every person's page leads to their relatives.

It is a small, open base to use as it is, adapt or build on: plain HTML, CSS and JavaScript, **no build step and no packages to install**, one JSON file per tree.
You can put it online for free, open to invited guests only. **[Ideas and pull requests are welcome](#contributing).**

**[Try the live demo](https://genealines.pages.dev/)** · four invented families, no sign-up

| Lines: the metro map | Couples: the classic tree |
|---|---|
| [![A family drawn as metro lines, with one person's page open](screenshots/chart.webp)](https://genealines.pages.dev/valmont-keller/tree?lang=en#chart/person/valmont-lucien-1922) | [![Ancestors, spouses, brothers and sisters, generation by generation](screenshots/couples.webp)](https://genealines.pages.dev/valmont-keller/tree?lang=en#couples/person/valmont-camille) |
| **Map** | **Home page** |
| [![Places where the family lived, and the moves between them](screenshots/map.webp)](https://genealines.pages.dev/valmont-keller/tree?lang=en#map) | [![A family story on a night map](screenshots/home.webp)](https://genealines.pages.dev/valmont-keller/?lang=en) |

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/eden91940/genealines)

- **Lines**, the metro map: the lines of descent through time, crossing at each marriage.
- **Couples**, the classic tree: ancestors, spouses, brothers and sisters, generation by generation.
- **Map**: where people lived, and their moves from place to place.
- **Stats**, in the three views: ages, first names, occupations, families and travels. Who lived longest, which names and trades were handed down, how far people moved, and who is behind each figure.
- **A page per person**: photos, stories, dated facts, sources, and how they are related to *you* ("your great-grandfather"). Parents, spouses and children are one click away.
- **Slideshow** for the TV at family gatherings, guided tour, search by name, place or year.
- **Private by default**: nobody opens a tree until the admin invites them. [How invitations work](#invitations-who-can-see-what)
- **Several trees** on one site, linked by the people they share.
- Interface in **English, French, Italian, German and Spanish**. [Adding a language](CONTRIBUTING.md#adding-a-language) takes one file and a few lines.

The four trees included here are **entirely invented**: about 290 people who never existed, in Europe and the United States. The photos are free-to-use pictures of strangers
([credits](PHOTO-CREDITS.md)).

Each tree starts from one person whose page is filled in completely: stories, dated facts, a journey on the map, details and sources. Start with
[Naomi Hayes](https://genealines.pages.dev/hayes-lindgren/tree?lang=en#chart/person/hayes-naomi), whose family came to Chicago from Mississippi, Sweden and Ireland.
**Some sources open real registers** (US censuses, passenger lists, parish books) to show what a source link looks like. Those records have **nothing to do** with the invented people
they appear next to, and the page says so on each link.

## Invitations: who can see what

**A tree is closed unless you decide otherwise.** Put the site online, and a stranger who finds the address sees one page: the entry page, with the
family names and places you chose to write there. No people, no dates, no photos. The server refuses everything else, data files included.

You are the **admin**: you alone hold the admin key, and you choose every guest by hand.

| What a stranger sees | What the admin sees |
|---|---|
| ![Entry page: choose a family, then ask to come in](screenshots/entry.webp) | ![Admin page: create an invitation, answer requests](screenshots/admin.webp) |

```mermaid
flowchart LR
  A[Admin creates an invitation] --> L[Personal link]
  V[Visitor asks for access] --> D{Admin decides}
  D -- accepts --> L
  D -- deletes --> X[Stays outside]
  L --> G[Guest sees only the trees on the invitation]
  G -. admin cuts the invitation .-> X
```

**For the admin**, everything happens on one page, `/admin`:

| You want to | What you do |
|---|---|
| Invite someone | Type a name (one person or a household), tick the trees they may see, and send the link: the page prepares the message for email or WhatsApp |
| Welcome them as themselves | Say who they are in the tree: the site then shows how each ancestor is related to them |
| Answer a request | Read who is asking and how they are related, choose the trees, then accept or delete. Accepting creates a link for you to send |
| Give more or fewer trees | Change the ticks. The guest keeps the same link |
| Know who came | See the number of devices, first visit and latest visit of each invitation |
| Shut someone out | Cut the invitation: all its devices lose access within seconds |

**For a guest**, there is no account and no password. They open their personal link (or type its 12-character code) once; the device is remembered for a year after
their last visit. Someone without a link can ask for access from the entry page, by leaving their name, email and relationship to the family.

**Good to know**

- A link works for whoever holds it. If one is passed around, the device count goes up: cut it and create another.
- Guests can look, not edit. Whoever has opened a tree could have saved a copy: cutting an invitation stops the next visit, not the past.
- One site can hold several trees, with different guests for each.
- `public: true` on a tree, in `server/trees.js`, opens it to everyone. The four examples use it, which is why the demo needs no invitation. Keep it for invented trees,
  or trees without any living person.

## 1. Try it on your computer

You need [Python 3](https://www.python.org/downloads/). Download or clone this repository, then:

```
python tools/serve.py
```

Open <http://localhost:8765>. This local server has **no** access control; only your own computer can reach it.
You can use the site this way forever, without putting anything online.

## 2. Put it online with Cloudflare

You need a free [Cloudflare](https://dash.cloudflare.com/sign-up) account.

> **Keep your family's data in a private repository.** Anyone can read a public one, including everything ever deleted from it.
> A GitHub fork of a public repository is public too: make a **new private repository** and copy the files into it.

### The quick way: one button

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/eden91940/genealines)

Cloudflare copies this project into **your own** GitHub or GitLab account, creates the invitations database and puts the site online. In the form:

- **Tick "Create private Git repository"**. The box is empty at first, and your family's data will go into that repository.
- **Select D1 database**: keep "new". It will store the invitations.
- **`ADMIN_KEY`**: choose a key of at least 20 characters, and keep it in your password manager.

Then open `/admin` on your site, enter the key, and [create invitations](#invitations-who-can-see-what). Each push to your copy updates the site.

### By hand

You need [Node](https://nodejs.org) 22.13 or later.

1. Create the database that stores invitations:
   ```
   npx wrangler d1 create genealines-access
   ```
   Copy the `database_id` it prints into `wrangler.jsonc`, replacing the zeros.
2. Put the site online:
   ```
   npx wrangler deploy
   ```
   The address is shown at the end. The tables are created on first use.
3. Choose an admin key of at least 20 characters, and keep it in your password manager:
   ```
   npx wrangler secret put ADMIN_KEY
   ```
4. Open `/admin` on your site, enter the key, and [create invitations](#invitations-who-can-see-what).

To redeploy on every push, connect your private repository in the Cloudflare dashboard (Workers, your site, Settings, Builds).

The example trees are marked `public: true`, so they open without an invitation. **Your own trees are closed unless you write that yourself.**

**Email alerts** (optional): to hear about new access requests, set `ALERT_TO` in `wrangler.jsonc` and `npx wrangler secret put RESEND_KEY`
with a free [Resend](https://resend.com) key.

### Other hosts

The access control is a Cloudflare Worker with a D1 database. Netlify, Vercel or GitHub Pages would need another version of `server/access.js`,
and a plain static host **cannot protect your data at all**. None of them works out of the box today. Contributions are welcome.

## 3. Add your own family

**With an AI agent** (Claude Code, Codex, Cursor and others): open this folder in it and copy a request from **[PROMPTS.md](PROMPTS.md)**.
The agent will find its rules in [AGENTS.md](AGENTS.md): invent nothing, check facts in public registers, cite sources, protect the living.

**Where to search**: [SOURCES.md](SOURCES.md) lists public registers and archives by country, from FamilySearch and Geneanet to national and regional archives.

**By hand**, for a tree called `smith-jones`:

1. Create `public/trees/smith-jones/family-smith-jones.json`. Start from one of the examples; the format is described in **[DATA.md](DATA.md)**.
   If you use genealogy software, export a GEDCOM file and convert it:
   ```
   python tools/gedcom2json.py my-tree.ged -o public/trees/smith-jones/family-smith-jones.json
   ```
   Add `--geocode` to look up coordinates; this sends the place names to OpenStreetMap.
2. Describe the tree in `server/trees.js`, with the same title. Set `FIRST` (default tree) and `ADMIN` (your first name).
3. Check it: `python tools/check.py public/trees/smith-jones/family-smith-jones.json`
4. Add photos: [PHOTOS.md](PHOTOS.md).
5. When you no longer need the examples, remove their folders and their entries in `server/trees.js`.

## Update your site

Your site is your own copy. To move its code to a newer version, commit your work, then:

```
node tools/genealines.mjs            # your version, and the latest one
node tools/genealines.mjs latest     # install the latest, or give a number such as 2.0.0
npm test
```

Your trees, `server/trees.js`, `public/js/settings.js` (default language), `public/js/site-version.js` (your site's own name and number, shown on the help page), icons, `wrangler.jsonc` and documents are never changed.
Look at the changes with `git diff`, then commit. If you edited other code files, the command stops and lists them.
What changed is in the [changelog](CHANGELOG.md). The help page of your site shows both versions, at the bottom.

### From version 1 to 2

Until version 1.3, folders, files and data fields had French names. Version 2 renames them all. Your site keeps its addresses, its invitations and what each guest chose; the conversion loses no data. Commit your work, then:

```
curl -L --create-dirs -o tools/genealines.mjs https://github.com/eden91940/genealines/raw/main/tools/genealines.mjs
node tools/genealines.mjs latest
node tools/convert_tree.mjs --language fr
```

The last command reads `public/arbres/` and writes `public/trees/`. `--language` is the language your facts and stories are written in: `en`, `fr`, `it`, `de`, `es`. It stops if anything would be lost. Then, by hand:

1. Copy your trees from `serveur/arbres.js` to `server/trees.js`, with the new field names shown there, your settings from `public/js/reglages.js` to `public/js/settings.js`,
   and your site's name from `public/js/version-site.js` to `public/js/site-version.js`.
2. In `wrangler.jsonc`: `"main": "server/access.js"`. `ALERTE_A` still works under its old name; new sites use `ALERT_TO`. Emails to the admin are in English, or in the language of `ALERT_LANGUAGE`.
   If you keep no copy of the code, change its paths too, as [below](#without-a-copy-of-the-code).
3. `npm test`, look at your site, then remove `public/arbres/`, `serveur/` and what is left of `outils/`.

The invitations database is updated by itself at the first visit. The old tables stay there, unused, so you can still go back to version 1.

### Without a copy of the code

Your repository can hold only your data and settings, and take the code from Genealines at each deployment, always at the exact version recorded in `genealines.json`:

1. Install a version as above, so that `genealines.json` exists. Keep `tools/genealines.mjs` in git.
2. In `.gitignore`, leave out the rest of the code:
   ```
   /public/*
   !/public/trees/
   !/public/favicon.svg
   !/public/apple-touch-icon.png
   !/public/js/
   /public/js/*
   !/public/js/settings.js
   !/public/js/site-version.js
   /server/*
   !/server/trees.js
   /tools/*
   !/tools/genealines.mjs
   !/tools/specifics.mjs
   ```
   then `git rm -r --cached public server tools` and `git add public server tools genealines.json .gitignore`.
3. In `wrangler.jsonc`, add `"build": { "command": "node tools/genealines.mjs install" }`. Nothing to change on Cloudflare.

After cloning your repository, run `node tools/genealines.mjs install` once. It refuses a version whose files are not those recorded.

## Privacy

- People marked `"living": true` have their dates, places and stories hidden, unless you set `hideLiving` to `false`.
  **They are still in the JSON file**, which every guest can download. Leave out what a guest should not have.
- Ask living people before adding their facts or photo. A photo also needs `"photoConsent": true`.
- The server keeps, for each invitation, its name, its code, visit dates and number of devices. A pending access request also holds an email address, deleted once handled.
- Visitors' browsers load libraries from unpkg and jsDelivr, fonts from Google Fonts, and maps from OpenFreeMap and OpenStreetMap.

## What is where

| Path | Content |
|---|---|
| `public/` | The site. `js/site.js`: the tree; `js/layout.js`: layout of the couples view; `js/kinship.js`: how two people are related |
| `public/trees/<tree>/` | A tree's data, photos and translations |
| `public/languages/` | The interface, one file per language |
| `server/` | Access control (`access.js`), list of trees (`trees.js`), security headers (`security.js`) |
| `tools/` | Local server, checks, GEDCOM import, photos, translations, updates, tests |

Code, file names, data fields and documentation are in English. The facts and stories of a tree stay in the family's own language, set in `meta.language`.

## Contributing

Genealines is a young project, and help of any size is welcome: a new view, a language, a source for your country, another host, a bug report, a clearer sentence.

- **An idea or a bug?** [Open an issue](https://github.com/eden91940/genealines/issues).
- **A change?** Send a pull request. For a large one, open an issue first so that we can agree on the direction.
- [CONTRIBUTING.md](CONTRIBUTING.md) gives the few rules to follow, the tests and how to add a language. English is the default language. Use the invented trees, **never real family data**.
- **With an AI agent?** It finds the same rules in [AGENTS.md](AGENTS.md). You remain the author: read and try the change before sending it.
- Automatic checks run on every pull request; the maintainer reviews and merges.

[Reporting a security problem](SECURITY.md)

## License

[MIT](LICENSE), example data included. The example photos are in the public domain or under CC0: [credits](PHOTO-CREDITS.md). Leaflet, Leaflet.markercluster, D3, MapLibre GL and qrcode-generator keep their own licenses.
Maps © [OpenStreetMap](https://www.openstreetmap.org/copyright), [OpenMapTiles](https://www.openmaptiles.org/), [OpenFreeMap](https://openfreemap.org).
