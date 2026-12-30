# Data format

One file per tree: `public/arbres/<tree>/famille-<tree>.json`, in UTF-8. This guide is written for people and for AI agents alike.

> **Everything found in a record has its place.** What fits no field goes into `details` (free label → value pairs) or `notes`.
> Only `id`, `prenom` and `nom` are required. Invent nothing: mark an uncertain date with `~`, and explain doubts in `note`.

Field names are in French and must be kept as they are. **Write the content in any language you like**; see [Translations](#translations).

Check the file after every change:

```
python outils/verifier.py public/arbres/<tree>/famille-<tree>.json
```

It must end with `0 erreur(s)`. Add `--completude` (and a family name or an id) to see what is missing.

```json
{
  "meta":      { },
  "lieux":     { "<place id>": { } },
  "personnes": [ ],
  "unions":    [ ]
}
```

All names, places and records below are invented.

## `meta`: the tree

```json
"meta": {
  "titre": "Valmont, Aubrac",
  "sousTitre": "Two families, three centuries",
  "racine": "valmont-camille",
  "masquerVivants": true,
  "contact": "admin@example.org",
  "contactNom": "Camille",
  "familles": {
    "VALMONT": { "couleur": "#8c2f39", "description": "Winegrowers from Alsace." },
    "AUBRAC":  { "couleur": "#3f7d4e", "description": "Silk makers from Lyon." }
  }
}
```

| Field | Meaning |
|---|---|
| `titre` | Title. Must be the same as in `serveur/arbres.js` |
| `racine` | id of the person the tree starts from, usually someone of the youngest generation |
| `masquerVivants` | `true` or absent: facts about living people are hidden on the site (but still in the file). `false`: they are shown |
| `pays` | Optional, `FR` by default: two-letter code of the family's home country. The chart shows a country code only for places elsewhere |
| `contact`, `contactNom` | Your email address and first name, for the "write to…" links. **Every visitor can read them.** Leave out to remove the links |
| `familles` | The main families: colour `#rrggbb` and a short description. Others get an automatic colour. `"discrete": true`: no label on the map view |
| `onclesTantes`, `conjoints` | Optional ids to offer as well under "Who are you?" |
| `petitsEnfants` | Optional. `false`: do not offer the grandchildren of the root person's parents under "Who are you?"; search still finds them |
| `autresArbres` | Neighbouring trees: `{ "<tree>": { "familles": { "NAME": { "couleur": "#…" } } } }`, same names and colours as `noms` in `serveur/arbres.js` |
| `fictif` | `true`: everyone is invented. Never set it on a real tree: it lets a tree with living people be public |

## `lieux`: places

```json
"lieux": {
  "colmar": { "nom": "Colmar", "detail": "Haut-Rhin", "pays": "FR", "region": "Haut-Rhin", "lat": 48.0794, "lon": 7.3585 }
}
```

- One entry per town, parish, hamlet or hospital, with a short, stable id.
- `lat` and `lon` in decimal degrees. **Without them the place is not on the map.**
- `pays`: two-letter ISO code of the **present-day** country. `region`: present-day county, department, state or region.
- For a place that was renamed, put the old name in `nom` and the present one in `detail`.

## `personnes`: people

```json
{
  "id": "valmont-auguste-1890",
  "prenom": "Auguste",
  "autresPrenoms": "Marie Joseph",
  "nom": "VALMONT",
  "sexe": "M",
  "profession": "Winegrower",
  "naissance": { "date": "1890-04-12", "lieu": "riquewihr", "declarant": "his father",
                 "acte": { "source": "Riquewihr, births 1890, no. 147", "cote": "4 E 12", "vue": "57", "url": "https://…" } },
  "deces":     { "date": "~1961", "lieu": "colmar", "age": "71", "note": "From his widow's pension file." },
  "evenements": [
    { "type": "recensement", "date": "1936", "lieu": "colmar", "note": "With his wife and two sons." }
  ],
  "anecdotes": [
    { "titre": "The flood", "date": "1910", "texte": "Two to six factual sentences.", "source": "Local newspaper, 3 February 1910" }
  ],
  "details": { "Height": "1.68 m", "Signature": "Signs" },
  "notes": "Hypotheses, contradictions between records, leads."
}
```

| Field | Rule |
|---|---|
| `id` | Unique: `surname-firstname-birthyear`, lower case, no accents or spaces. No birth year for a living person. **Never change it later**: shared links use it |
| `nom` | **Birth** surname, in CAPITALS. A married name goes into `nomUsage` |
| `famille` | Main family the person belongs to, for the colour. Default: `nom` |
| `sexe` | `M`, `F` or `X` (unknown) |
| `surnom` | Nickname |
| `vivant` | `true` for anyone who may be alive. When in doubt (born less than 100 years ago, no known death), use `true` |
| `accordPhotos` | `true` once a living person, or a child's parents, agreed to their photos being shown |
| `heritier`, `maison` | For a house, farm or shop handed down: `true` and its name |
| `autreArbre` | This person is also in another tree, **under the same `id`**. Set it on both sides |
| `sources` | General sources: `[{ "titre": "…", "url": "…" }]`. In the example trees, these links open real registers unrelated to the invented people |
| `photos` | Filled in by the tool, see [PHOTOS.md](PHOTOS.md) |

**Events with their own field**: `naissance` (birth), `bapteme` (baptism), `deces` (death), `inhumation` (burial).

**Other events**, in `evenements`: `residence`, `recensement` (census), `profession`, `militaire` (military), `emigration`, `naturalisation`, `autre` (other).

**Fields allowed in any event**:

| Field | Content |
|---|---|
| `date`, `lieu` | Date, and id of a place |
| `note` | Short remark |
| `acte` | The record that proves it: `source`, `cote` (reference), `vue` (image number), `url` (the exact image) |
| `transcription` | Full text of the record |
| `temoins` | List of witnesses |
| `parrain`, `marraine`, `declarant`, `officiant`, `notaire` | Godfather, godmother, informant, officiant, notary |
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
  "conjoints": ["valmont-auguste-1890", "hertz-louise-1895"],
  "mariage": { "date": "1918-11-30", "lieu": "colmar", "temoins": ["…"], "acte": { "source": "…" } },
  "enfants": ["valmont-rene-1919", "valmont-lucien-1922", "valmont-jeanne-1925"]
}
```

- Children in order of birth. One union per marriage, for people who married several times.
- Unknown parent: a single id in `conjoints`.
- Unmarried couple: `"nonMaries": true`. Separated: `"separation": { "date": "…" }`. Also `divorce` and `contrat` (marriage contract, with `notaire`).

## Doubt

The site shows a "?" when a note contains one of these exact phrases, so use them as they are, and only for real doubts:

| English | French | Italian | German |
|---|---|---|---|
| to be checked | à vérifier | da verificare | zu überprüfen |
| to be reread | à relire | da rileggere | neu zu lesen |
| not proven | non prouvé | non provato | nicht bewiesen |
| according to the tree | d'après l'arbre | secondo l'albero | laut dem Stammbaum |

"According to the tree of X, to be checked" means the fact was copied from an online tree: the page says so, without a "?".
"Not proven" is always shown as a doubt.

## Translations

The interface is translated already. Your own text (stories, notes, occupations) is shown as written until you translate it, which is optional.

`public/arbres/<tree>/traductions/<language>.json` contains `{ "original text": "translation" }`. Start with `{}` for each language offered except French.

```
node outils/traductions.mjs                              what is left, per tree and language
node outils/traductions.mjs --a-traduire de <tree>       list the text to translate into German
node outils/traductions.mjs --integrer de new.json <tree>  add translations
```

- If you change the original text, its translation no longer applies: translate it again.
- There is no translation file for French, the site's original language. If you write in another language, French readers see your original text.
- Labels in `details` and `region` names are translated the same way.
