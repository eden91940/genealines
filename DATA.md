# Data format

One file per tree: `public/trees/<tree>/family-<tree>.json`, in UTF-8. This guide is written for people and for AI agents alike.

> **Everything found in a record has its place.** What fits no field goes into `details` (free label → value pairs) or `notes`.
> Only `id`, `firstName` and `surname` are required. Invent nothing: mark an uncertain date with `~`, and explain doubts in `note`.

**Write the content in the language you like**, and say which one in `meta.language`; see [Translations](#translations).
A tree made before version 2.0.0 has French field names: [convert it](UPGRADING.md).

Check the file after every change:

```
python tools/check.py public/trees/<tree>/family-<tree>.json
```

It must end with `0 error(s)`. Add `--completeness` (and a family name or an id) to see what is missing.

```json
{
  "meta":      { },
  "places":     { "<place id>": { } },
  "people":     [ ],
  "unions":     [ ]
}
```

All names, places and records below are invented.

## `meta`: the tree

```json
"meta": {
  "title": "Valmont, Aubrac",
  "subtitle": "Two families, three centuries",
  "language": "en",
  "root": "valmont-camille",
  "hideLiving": true,
  "contact": "admin@example.org",
  "contactName": "Camille",
  "families": {
    "VALMONT": { "color": "#8c2f39", "description": "Winegrowers from Alsace." },
    "AUBRAC":  { "color": "#3f7d4e", "description": "Silk makers from Lyon." }
  }
}
```

| Field | Meaning |
|---|---|
| `title` | Title. Must be the same as in `server/trees.js` |
| `language` | Language of the facts and stories: `en` (default), `fr`, `it`, `de` or `es`. Visitors who read another language get the [translations](#translations) |
| `root` | id of the person the tree starts from, usually someone of the youngest generation |
| `hideLiving` | `true` or absent: facts about living people are hidden on the site (but still in the file). `false`: they are shown |
| `country` | Optional, `FR` by default: two-letter code of the family's home country. Lines shows a country code only for places elsewhere |
| `contact`, `contactName` | Your email address and first name, for the "write to…" links. **Every visitor can read them.** Leave out to remove the links |
| `families` | The main families: colour `#rrggbb` and a short description. Others get an automatic colour. `"subtle": true`: no label on the map view |
| `unclesAunts`, `partners` | Optional ids to offer as well under "Who are you?" |
| `grandchildren` | Optional. `false`: do not offer the grandchildren of the root person's parents under "Who are you?"; search still finds them |
| `otherTrees` | Neighbouring trees: `{ "<tree>": { "families": { "NAME": { "color": "#…" } } } }`, same names and colours as `names` in `server/trees.js` |
| `fictional` | `true`: everyone is invented. Never set it on a real tree: it lets a tree with living people be public |

## `places`

```json
"places": {
  "colmar": { "name": "Colmar", "detail": "Haut-Rhin", "country": "FR", "region": "Haut-Rhin", "lat": 48.0794, "lon": 7.3585 }
}
```

- One entry per town, parish, hamlet or hospital, with a short, stable id.
- `lat` and `lon` in decimal degrees. **Without them the place is not on the map.**
- `country`: two-letter ISO code of the **present-day** country. `region`: present-day county, department, state or region.
- For a place that was renamed, put the old name in `name` and the present one in `detail`.

## `people`

```json
{
  "id": "valmont-auguste-1890",
  "firstName": "Auguste",
  "middleNames": "Marie Joseph",
  "surname": "VALMONT",
  "sex": "M",
  "occupation": "Winegrower",
  "birth": { "date": "1890-04-12", "place": "riquewihr", "informant": "his father",
             "record": { "source": "Riquewihr, births 1890, no. 147", "reference": "4 E 12", "image": "57", "url": "https://…" } },
  "death": { "date": "~1961", "place": "colmar", "age": "71", "note": "From his widow's pension file." },
  "events": [
    { "type": "census", "date": "1936", "place": "colmar", "note": "With his wife and two sons." }
  ],
  "stories": [
    { "title": "The flood", "date": "1910", "text": "Two to six factual sentences.", "source": "Local newspaper, 3 February 1910" }
  ],
  "details": { "Height": "1.68 m", "Signature": "Signs" },
  "notes": "Hypotheses, contradictions between records, leads."
}
```

| Field | Rule |
|---|---|
| `id` | Unique: `surname-firstname-birthyear`, lower case, no accents or spaces. No birth year for a living person. **Never change it later**: shared links use it |
| `surname` | **Birth** surname, in CAPITALS. A married name goes into `marriedName` |
| `family` | Main family the person belongs to, for the colour. Default: `surname` |
| `sex` | `M`, `F` or `X` (unknown) |
| `nickname` | Shown in quotation marks |
| `living` | `true` for anyone who may be alive. When in doubt (born less than 100 years ago, no known death), use `true` |
| `photoConsent` | `true` once a living person, or a child's parents, agreed to their photos being shown |
| `heir`, `house` | For a house, farm or shop handed down: `true` and its name |
| `otherTree` | This person is also in another tree, **under the same `id`**. Set it on both sides |
| `gedcom` | Number of this person in the GEDCOM file, written by the import so that a later one finds them again. Leave it as it is |
| `sources` | General sources: `[{ "title": "…", "url": "…" }]`. In the example trees, these links open real registers unrelated to the invented people, and say so (`CONTRIBUTING.md`, "Example trees") |
| `photos` | Filled in by the tool, see [PHOTOS.md](PHOTOS.md) |

**Events with their own field**: `birth`, `baptism`, `death`, `burial`.

**Other events**, in `events`: with a `type`: `residence`, `census`, `occupation`, `military`, `emigration`, `naturalisation`, `other`.

**Fields allowed in any event**:

| Field | Content |
|---|---|
| `date`, `place` | Date, and id of a place |
| `note` | Short remark |
| `record` | The record that proves it: `source`, `reference` (call number), `image` (image number), `url` (the exact image) |
| `transcription` | Full text of the record |
| `witnesses` | List of witnesses |
| `godfather`, `godmother`, `informant`, `officiant`, `notary` | A name or an id |
| `age`, `cause` | For a death |

A witness, godparent or informant can be a name or the `id` of someone in the tree, which becomes a link.

### Dates

`YYYY`, `YYYY-MM` or `YYYY-MM-DD`, optionally with `~` (about), `<` (before) or `>` (after): `~1750`.
Convert other calendars to Gregorian and keep the original date in `note`.

## `unions`: couples and their children

This is the **only** place where parents and children are linked. A child belongs to one union.

```json
{
  "id": "u-valmont-auguste-1890--hertz-louise-1895",
  "partners": ["valmont-auguste-1890", "hertz-louise-1895"],
  "marriage": { "date": "1918-11-30", "place": "colmar", "witnesses": ["…"], "record": { "source": "…" } },
  "children": ["valmont-rene-1919", "valmont-lucien-1922", "valmont-jeanne-1925"]
}
```

- Children in order of birth. One union per marriage, for people who married several times.
- Unknown parent: a single id in `partners`.
- Unmarried couple: `"unmarried": true`. Separated: `"separation": { "date": "…" }`. Also `divorce` and `contract` (marriage contract, with `notary`).

## Doubt

The site shows a "?" when a note contains one of these exact phrases, so use them as they are, and only for real doubts:

| English | French | Italian | German | Spanish |
|---|---|---|---|---|
| to be checked | à vérifier | da verificare | zu überprüfen | por comprobar |
| to be reread | à relire | da rileggere | neu zu lesen | por releer |
| not proven | non prouvé | non provato | nicht bewiesen | no probado |
| according to the tree | d'après l'arbre | secondo l'albero | laut dem Stammbaum | según el árbol |

"According to the tree of X, to be checked" means the fact was copied from an online tree: the page says so, without a "?".
"Not proven" is always shown as a doubt.

## Translations

The interface is translated already. Your own text (stories, notes, occupations) is shown as written until you translate it, which is optional.

`public/trees/<tree>/translations/<language>.json` contains `{ "original text": "translation" }`. Start with `{}` for each language offered except the tree's own. For an occupation, `"Weaver": "Tejedor|Tejedora"` gives the word for a man, then for a woman.

```
node tools/translations.mjs                                what is left, per tree and language
node tools/translations.mjs --to-translate de <tree>    list the text to translate into German
node tools/translations.mjs --merge de new.json <tree>    add translations
```

- If you change the original text, its translation no longer applies: translate it again.
- There is no translation file for the tree's own language (`meta.language`): its readers see your original text.
- Labels in `details` and `region` names are translated the same way.
