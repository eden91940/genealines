# Contributing

Pull requests are welcome, small ones included: a view, a language, a source for your country in [SOURCES.md](SOURCES.md), a fix, a clearer sentence.
For a large change, open an issue first so that we can agree on the direction.

**Never post real family data**, in an issue, a pull request or a screenshot. Use the example trees: they are all invented.

## Tests

```
npm test
```

You need Node 22.13 or later, Python 3 and Pillow (`python -m pip install Pillow`). There is nothing to install with npm.
`npm run test:navigateur` also runs the pages in a real Chrome; it needs an internet connection.

## Code

- No build step and no dependencies: native JavaScript modules, one file per topic in `public/js/`.
- **Any text that comes from the data goes through `esc()`** (`public/js/texte.js`) before it enters HTML, map tooltips included.
- No scripts inside HTML pages. A new external service must be declared in `serveur/securite.js`; a library needs an exact version and an `integrity` hash.
- A module added to a page is also added to its `modulepreload` list.
- Existing code and comments are in French. English comments are fine in new code.

## Interface text

French is the key: write `trad('Voir {0} sur la carte', name)` in the code, then add that sentence and its translation to every file in `public/langues/`.
The tests report anything missing or unused.

## Adding a language

For Spanish (`es`), for example:

1. Add a line to `LANGUES` in `public/js/langues.js`: its name and its flag, drawn as 24 × 16 SVG.
2. List the text to translate, then save it as `{ "French text": "translation" }` in `public/langues/es.json`:
   ```
   node outils/traductions.mjs --interface es
   ```
   Keep `{0}` and `{1}`. A `|` separates singular from plural. Anything after `#` in a key only explains the meaning; do not translate it.
3. Family relationships ("your great-aunt's grandson") need their own grammar in `public/js/parente-grammaires.js`. English is used until it exists.
4. Add the four phrases that express doubt to `public/js/certitude.js` (see [DATA.md](DATA.md#doubt)).
5. Translate the example trees and their places: `node outils/traductions.mjs --a-traduire es valmont-keller`, and `lieux` in `serveur/arbres.js`.
6. Run `npm test`.

Languages written from right to left would also need layout work.

## Releasing a version

Sites follow numbered versions (`node outils/genealines.mjs`), never the latest commit.

1. Set the new number in `public/js/version.js` and describe the changes in `CHANGELOG.md`.
2. Run `npm test` and `npm run test:navigateur`, then commit.
3. Tag the commit with the same number and push it: `git tag v1.2.0`, then `git push origin main v1.2.0`. A published tag never moves.

A file that belongs to each site, not to the project, goes in the `A_VOUS` list of `outils/genealines.mjs`.
