# Adding photos

Photos are added from your computer, in the project folder. Guests cannot upload any; they can send you one by email.

- Your originals stay in `prive/`, which Git ignores.
- A photo you push stays in the repository's history even after you delete it. Keep the repository private.
- **Living people: only with their consent** (a parent's for a child), recorded as `"accordPhotos": true` on that person. The tool refuses otherwise,
  but it does not recognise faces: in a group photo, check every living person yourself, or crop.

## One photo

Install Pillow once: `python -m pip install Pillow`. Find the person's id at the end of their page's address, after `/personne/`. Then:

```
python outils/ajouter_photo.py "prive/photos/lucien.jpg" valmont-lucien-1922 --legende "Lucien in his workshop" --date "~1950" --source "Family album"
```

The tool straightens the picture, reduces it to 800 px, removes hidden data (GPS position, camera) and updates the JSON file. The original is not changed.

| Option | Use |
|---|---|
| `--legende` | Caption, required |
| `--date`, `--source` | Optional. Dates as in [DATA.md](DATA.md#dates): `1936`, `1936-07-14`, `"~1936"` |
| `--principale` | Makes it the person's main photo. Otherwise the first photo added is |
| `--mariage` | Give both spouses' ids: the photo goes with their marriage |
| `--arbre <tree>` | A tree other than the default one |

Several people in the picture: list their ids one after another. HEIC photos from an iPhone must first be exported as JPEG.

## A whole batch

```
python outils/trier_photos.py prive/photos/batch-1
```

This opens a local page to straighten, crop, name and caption photos one at a time. Then place the ones you approved:

```
python outils/trier_photos.py prive/photos/batch-1 --placer
```

## Check, look, publish

```
python outils/verifier.py public/arbres/valmont-keller/famille-valmont-keller.json
python outils/servir.py
```

The check must end with `0 erreur(s)`. Look at the page on <http://localhost:8765>, then commit and deploy.

To remove a photo, delete its entry from `photos` (for every person in it) and its file.
