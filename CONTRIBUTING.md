# Contributing

Pull requests are welcome, small ones included: a view, a language, a source for your country in [SOURCES.md](SOURCES.md), a fix, a clearer sentence.
For a large change, open an issue first so that we can agree on the direction.

**Never post real family data**, in an issue, a pull request or a screenshot. Use the example trees: they are all invented.

These rules apply to everyone, and to AI agents working for them.

## What the project holds to

A change that breaks one of these is declined, however good the rest:

1. **Private by default.** Nothing about a family is served without an invitation.
2. **No packages, no build step.** Someone who is not a developer can run and host the site.
3. **English is the default language**: code, comments, file names, interface keys, documentation, commits, issues and pull requests. The interface is then translated.
4. **Existing sites keep working**: data format, links, invitations. A change that needs something done by hand waits for a new major version, and comes with a way to convert.
5. **Small and readable.** Reuse what exists before adding a function, a file or an option.

## Pull requests

1. **Look first** for an open issue or pull request on the subject. Open an issue before anything large: a new view, a change of data format, access control, a new external service.
2. Fork the repository and create a branch from `main`, named after its subject: `fix/map-zoom`, `language/pt`.
3. **One topic per pull request.** No reformatting, renaming or tidying of code that the change does not need.
4. Follow the style of the file you are in. A fix comes with a test that fails without it.
5. Run `npm test` and `npm run conventions`, and `npm run test:browser` if a page changes. **Never remove or weaken a test to make it pass.**
6. Title: what the change does, in the imperative ("Fix the zoom of the map on phones"). Then fill in the template, and say what you did not check.
7. Leave `public/js/version.js` and `CHANGELOG.md` alone: the maintainer sets them when releasing.

**With an AI agent**: welcome, and say so in the pull request. You are the author: read the whole diff, try it, and be able to explain it and answer the review yourself.

**Review.** The checks must pass, then the maintainer reads the change and decides. Only the maintainer merges, as a single commit, and a merged change goes out with the next version.
A pull request may be declined because it does not fit the project, even if it works; an issue opened first avoids that. This is a spare-time project: a reply can take a while.
Changes to `server/`, `.github/` and `wrangler*.jsonc` are read with particular care. Keep them separate from the rest.

## Tests

```
npm test
npm run conventions
```

The second command checks the rules a machine can check: English, file names, no packages, access control switched on, links of the example trees.

You need Node 22.13 or later, Python 3 and Pillow (`python -m pip install Pillow`). There is nothing to install with npm.
`npm run test:browser` also runs the pages in a real Chrome; it needs an internet connection.

## Code

- No build step and no dependencies: native JavaScript modules, one file per topic in `public/js/`.
- **Any text that comes from the data goes through `esc()`** (`public/js/text.js`) before it enters HTML, map tooltips included.
- No scripts inside HTML pages. A new external service must be declared in `server/security.js`; a library needs an exact version and an `integrity` hash.
- A module added to a page is also added to its `modulepreload` list.
- A comment says why, not what. File names are in lower case.

## Interface text

English is the key: write `tr('See {0} on the map', name)` in the code, then add that sentence and its translation to every file in `public/languages/`.
The tests report anything missing or unused.

## Example trees

The trees marked `"fictional": true` are the demo: visitors open them to see what a finished tree looks like. They are the only place where facts are made up.

**The people are invented, always.** No name, date, photo or story taken from a real family, yours included, even with the names changed.

**Every tree gets the same care.** When you add something to one, look at the others. The people offered by "Who are you?", their partners and children, and everyone up to the great-grandparents have:

- at least one story, two for adults and grandparents. Two to four sentences, one precise and cheerful detail, and links between generations: an object handed down, a trade, a place;
- a journey (`events`) and `details`. Children only need a story and what they like;
- dates that agree with each other: check ages, marriages and who was alive.

Stories have the source `Story made up for this example`. Invented records start with `Fictional archives` and have no link.

**Everyone who has died links to at least one real digitised register**, in `sources` or in the `record` of an event, so that visitors see that a source can be opened. These links are examples, and say so:

- The title gives the type, the place and the year, then ends with exactly ` (real record linked as an example, unrelated to this invented family)`:
  `Birth register, Lyon, 1899 (real record linked as an example, unrelated to this invented family)`.
- It fits the person: same country and region, years as close as possible. If the archives of that place are not open online, take the nearest that are, and name the real place in the title.
- It opens for everyone, without an account or payment, on the website of the archives or a public library, if possible on a page of the register. Open it yourself and read the place and the year: a catalogue can be wrong.
- Only the link. Never copy a name, a fact or an image from the register into the tree, and do not point to the record of a particular person.
- Not a register you use for your own family: it would say where you come from.
- No getting around a CAPTCHA, an anti-robot page or terms of use, and no bulk requests to find links.

**Every example tree leads to the others.** At least one couple belongs to two trees, and each person of the couple opens the tree of the other: Grace Hayes and Simon Valmont join Chicago and Lyon.
Choose people who are easy to find, such as a brother or sister of the tree's author. A new example tree gets its bridge at the same time (`otherTree` and `meta.otherTrees`, see [DATA.md](DATA.md)), so that a visitor can go from any tree to any other.

A person who appears in two trees (`otherTree`) has the same stories, journey, details and sources in both. Every new text is translated into every language (`node tools/translations.mjs --to-translate fr <tree>`).

Then run `python tools/check.py` on each tree you changed, `npm test`, and `npm run conventions`, which checks the links, their wording, the shared people and the bridges.

## Adding a language

For Portuguese (`pt`), for example:

1. Add a line to `LANGUAGES` in `public/js/languages.js`: its name and its flag, drawn as 24 × 16 SVG.
2. List the text to translate, then save it as `{ "English text": "translation" }` in `public/languages/pt.json`:
   ```
   node tools/translations.mjs --interface pt
   ```
   Keep `{0}` and `{1}`. A `|` separates singular from plural. Anything after `#` in a key only explains the meaning; do not translate it.
3. Family relationships ("your great-aunt's grandson") need their own grammar in `public/js/kinship-grammars.js`. English is used until it exists.
4. Add the four phrases that express doubt to `public/js/certainty.js` (see [DATA.md](DATA.md#doubt)).
5. Add the names of the occupations at the end of each line of `TRADES` in `public/js/trades-list.js`, and the language to `COLUMNS`. English is used until then.
   First names that are the same from one language to another (John, Jean, Giovanni) are in `public/js/first-names.js`: add those of the language there.
   If trees are written in that language, add its words to the patterns too.
6. Translate the example trees and their places: `node tools/translations.mjs --to-translate pt valmont-keller`, and `places` in `server/trees.js`.
7. Run `npm test`.

Languages written from right to left would also need layout work.

## Releasing a version

Sites follow numbered versions (`node tools/genealines.mjs`), never the latest commit.

1. Set the new number in `public/js/version.js` and describe the changes in `CHANGELOG.md`.
2. Run `npm test`, `npm run conventions` and `npm run test:browser`, then commit.
3. Tag the commit with the same number and push it: `git tag v2.1.0`, then `git push origin main v2.1.0`. A published tag never moves.

A file that belongs to each site, not to the project, goes in the `YOURS` list of `tools/genealines.mjs`.

## Repository settings (maintainer)

The protection of `main` is described in [.github/ruleset-main.json](.github/ruleset-main.json). To switch it on: Settings → Rules → Rulesets → New ruleset → Import a ruleset.
It requires a pull request, an approval and both checks; only an administrator can go around it. Import it again after changing the file: GitHub does not read it by itself.
