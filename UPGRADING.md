# From version 1 to 2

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
   If you keep no copy of the code, change its paths too, as [in the README](README.md#without-a-copy-of-the-code).
3. `npm test`, look at your site, then remove `public/arbres/`, `serveur/` and what is left of `outils/`.

The invitations database is updated by itself at the first visit. The old tables stay there, unused, so you can still go back to version 1.
