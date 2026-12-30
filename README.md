# Genealines

**An open-source base for your own family tree website: several views of one family, with its photos, stories and sources.**

See your family as a **metro map**, one line per family and one station per person. Or as a classic **couples chart**, or on a **map** of the places where people lived.
All the views share the same data, and every person's page leads to their relatives.

It is a small, open base to use as it is, adapt or build on: plain HTML, CSS and JavaScript, **no build step and no packages to install**, one JSON file per tree.
You can put it online for free, open to invited guests only. **[Ideas and pull requests are welcome](#contributing).**

**[Try the live demo](https://genealines.pages.dev/)** · four invented families, no sign-up

| Chart: the metro map | Couples: the classic tree |
|---|---|
| [![A family drawn as metro lines, with one person's page open](screenshots/chart.webp)](https://genealines.pages.dev/valmont-keller/arbre.html?lang=en#plan/personne/valmont-lucien-1922) | [![Ancestors, spouses, brothers and sisters, generation by generation](screenshots/couples.webp)](https://genealines.pages.dev/valmont-keller/arbre.html?lang=en#couples/personne/valmont-camille) |
| **Map** | **Home page** |
| [![Places where the family lived, and the moves between them](screenshots/map.webp)](https://genealines.pages.dev/valmont-keller/arbre.html?lang=en#carte) | [![A family story on a night map](screenshots/home.webp)](https://genealines.pages.dev/valmont-keller/?lang=en) |

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/eden91940/genealines)

- **Chart**, the metro map: the lines of descent through time, crossing at each marriage.
- **Couples**, the classic tree: ancestors, spouses, brothers and sisters, generation by generation.
- **Map**: where people lived, and their moves from place to place.
- **Occupations**: a view of the family's trades, *in preparation*.
- **A page per person**: photos, stories, dated facts, sources, and how they are related to *you* ("your great-grandfather"). Parents, spouses and children are one click away.
- **Slideshow** for the TV at family gatherings, guided tour, search by name, place or year.
- **Private by default**: nobody opens a tree until the admin invites them. [How invitations work](#invitations-who-can-see-what)
- **Several trees** on one site, linked by the people they share.
- Interface in **English, French, Italian and German**. [Adding a language](CONTRIBUTING.md#adding-a-language) takes one file and a few lines.

The four trees included here are **entirely invented**: about 290 people who never existed, in Europe and the United States. The photos are free-to-use pictures of strangers
([credits](PHOTO-CREDITS.md)).

Each tree starts from one person whose page is filled in completely: stories, dated facts, a journey on the map, details and sources. Start with
[Naomi Hayes](https://genealines.pages.dev/hayes-lindgren/arbre.html?lang=en#plan/personne/hayes-naomi), whose family came to Chicago from Mississippi, Sweden and Ireland.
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
- `public: true` on a tree, in `serveur/arbres.js`, opens it to everyone. The four examples use it, which is why the demo needs no invitation. Keep it for invented trees,
  or trees without any living person.

## 1. Try it on your computer

You need [Python 3](https://www.python.org/downloads/). Download or clone this repository, then:

```
python outils/servir.py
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
   npx wrangler d1 create arbre-acces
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

**Email alerts** (optional): to hear about new access requests, set `ALERTE_A` in `wrangler.jsonc` and `npx wrangler secret put RESEND_KEY`
with a free [Resend](https://resend.com) key.

### Other hosts

The access control is a Cloudflare Worker with a D1 database. Netlify, Vercel or GitHub Pages would need another version of `serveur/acces.js`,
and a plain static host **cannot protect your data at all**. None of them works out of the box today. Contributions are welcome.

## 3. Add your own family

**With an AI agent** (Claude Code, Codex, Cursor and others): open this folder in it and copy a request from **[PROMPTS.md](PROMPTS.md)**.
The agent will find its rules in [AGENTS.md](AGENTS.md): invent nothing, check facts in public registers, cite sources, protect the living.

**Where to search**: [SOURCES.md](SOURCES.md) lists public registers and archives by country, from FamilySearch and Geneanet to national and regional archives.

**By hand**, for a tree called `smith-jones`:

1. Create `public/arbres/smith-jones/famille-smith-jones.json`. Start from one of the examples; the format is described in **[DATA.md](DATA.md)**.
   If you use genealogy software, export a GEDCOM file and convert it:
   ```
   python outils/gedcom2json.py my-tree.ged -o public/arbres/smith-jones/famille-smith-jones.json
   ```
   Add `--geocoder` to look up coordinates; this sends the place names to OpenStreetMap.
2. Describe the tree in `serveur/arbres.js`, with the same title. Set `PREMIER` (default tree) and `ADMIN` (your first name).
3. Check it: `python outils/verifier.py public/arbres/smith-jones/famille-smith-jones.json`
4. Add photos: [PHOTOS.md](PHOTOS.md).
5. When you no longer need the examples, remove their folders and their entries in `serveur/arbres.js`.

## Update your site

Your site is your own copy. To move its code to a newer version, commit your work, then:

```
node outils/genealines.mjs            # your version, and the latest one
node outils/genealines.mjs derniere   # install the latest ("derniere"), or give a number such as 1.2.0
npm test
```

Your trees, `serveur/arbres.js`, `public/js/reglages.js` (default language), `public/js/version-site.js` (your site's own name and number, shown on the help page), icons, `wrangler.jsonc` and documents are never changed.
Look at the changes with `git diff`, then commit. If you edited other code files, the command stops and lists them.
What changed is in the [changelog](CHANGELOG.md). The help page of your site shows both versions, at the bottom.

### Without a copy of the code

Your repository can hold only your data and settings, and take the code from Genealines at each deployment, always at the exact version recorded in `genealines.json`:

1. Install a version as above, so that `genealines.json` exists. Keep `outils/genealines.mjs` in git.
2. In `.gitignore`, leave out the rest of the code:
   ```
   /public/*
   !/public/arbres/
   !/public/favicon.svg
   !/public/apple-touch-icon.png
   !/public/js/
   /public/js/*
   !/public/js/reglages.js
   !/public/js/version-site.js
   /serveur/*
   !/serveur/arbres.js
   /outils/*
   !/outils/genealines.mjs
   !/outils/particularites.mjs
   ```
   then `git rm -r --cached public serveur outils` and `git add public serveur outils genealines.json .gitignore`.
3. In `wrangler.jsonc`, add `"build": { "command": "node outils/genealines.mjs installer" }`. Nothing to change on Cloudflare.

After cloning your repository, run `node outils/genealines.mjs installer` once. It refuses a version whose files are not those recorded.

## Privacy

- People marked `"vivant": true` (living) have their dates, places and stories hidden, unless you set `masquerVivants` to `false`.
  **They are still in the JSON file**, which every guest can download. Leave out what a guest should not have.
- Ask living people before adding their facts or photo. A photo also needs `"accordPhotos": true`.
- The server keeps, for each invitation, its name, its code, visit dates and number of devices. A pending access request also holds an email address, deleted once handled.
- Visitors' browsers load libraries from unpkg and jsDelivr, fonts from Google Fonts, and maps from OpenFreeMap and OpenStreetMap.

## What is where

| Path | Content |
|---|---|
| `public/` | The site. `js/site.js`: the tree; `js/disposition.js`: layout of the couples view; `js/parente.js`: how two people are related |
| `public/arbres/<tree>/` | A tree's data, photos and translations |
| `public/langues/` | The interface, one file per language |
| `serveur/` | Access control (`acces.js`), list of trees (`arbres.js`), security headers (`securite.js`) |
| `outils/` | Local server, checks, GEDCOM import, photos, translations, updates, tests |

Documentation is in English. File names, field names, code comments and command-line messages are in French, where the project started.

## Contributing

Genealines is a young project, and help of any size is welcome: a new view, a language, a source for your country, another host, a bug report, a clearer sentence.

- **An idea or a bug?** [Open an issue](https://github.com/eden91940/genealines/issues).
- **A change?** Send a pull request. For a large one, open an issue first so that we can agree on the direction.
- [CONTRIBUTING.md](CONTRIBUTING.md) explains the code, the tests and how to add a language. Use the invented trees, **never real family data**.

[Reporting a security problem](SECURITY.md)

## License

[MIT](LICENSE), example data included. The example photos are in the public domain or under CC0: [credits](PHOTO-CREDITS.md). Leaflet, Leaflet.markercluster, D3, MapLibre GL and qrcode-generator keep their own licenses.
Maps © [OpenStreetMap](https://www.openstreetmap.org/copyright), [OpenMapTiles](https://www.openmaptiles.org/), [OpenFreeMap](https://openfreemap.org).
