# Requests to copy

Open this folder in an AI agent that can read and write files (Claude Code, Codex, Cursor and others), copy a request, and replace the parts in `[brackets]`.
Write in your own language. The agent takes its rules from [AGENTS.md](AGENTS.md).

**Before you start**

- What you give an agent, documents and photos included, is **sent to the company that runs it**. Check its privacy settings, and ask living relatives first.
- Work in a **private** repository.
- Agents make mistakes, above all with old handwriting and dates. Compare what they write with the document.
- Save often: ask "commit this" after each step you are happy with.

## 1. Start from what you know

> Read AGENTS.md and DATA.md. I want to create a tree called `[smith-jones]` for my family. Interview me, a few questions at a time: first me, my parents and my grandparents,
> then further back. Create the tree as we go, check it with `verifier.py`, and start the local site so that I can look. Mark living people as living, and do not guess anything I did not tell you.

## 2. Start from genealogy software

> Read AGENTS.md and DATA.md. Convert `[my-tree.ged]` into a new tree called `[smith-jones]` with `gedcom2json.py`. Do not look up coordinates online before asking me.
> Then run `verifier.py`, explain the errors and warnings in plain words, and propose fixes. List everyone who may still be alive.

## 3. Read a record

> Read AGENTS.md and DATA.md. Here is a record: `[file or link]`. Transcribe it in full, margins included, with "(?)" after anything you cannot read with certainty.
> Then list what it says about each person, compare it with the tree, and show me the changes before you make them. Cite the record in `acte` for each fact.

## 4. Write down a relative's memories

> Here are notes from a conversation with `[my aunt Anna]` on `[date]`: `[text or file]`. Separate facts from memories. Add them with "According to `[Anna]`, `[date]`",
> turn the best moments into short `anecdotes` without embellishing, and list the contradictions with what we already have.

## 5. Find out what is missing

> Run `verifier.py --completude [JONES]` and read RESEARCH.md if it exists. What are the five most useful records to look for, direct line first?
> For each, say where it is probably kept, for which years, and what it could tell us. Do not repeat searches already noted as unsuccessful.

## 6. Check and complete a branch in the public registers

> Read AGENTS.md, SOURCES.md and DATA.md, and RESEARCH.md if it exists. Take `[the JONES family]`, direct line first. Check what we have and fill the gaps in the public registers:
> FamilySearch, Geneanet, then the national, regional and local archives of the places concerned. Read the record itself whenever it is online; an index or someone's tree is only a lead.
> Give me the pages where I must log in or pass a CAPTCHA myself. Show me what you found, with a link to each image, before changing the tree.
> Then note in RESEARCH.md what is established, what remains, and the searches that found nothing.

## 7. Prepare questions for the family

> Look through the tree for what only a living relative could know: nicknames, stories, places, who is in which photo.
> Write `QUESTIONS.md`, sorted by person to ask, with short, friendly questions.

## 8. Check the tree

> Act as a careful reviewer. Go through `[the JONES family]` and look for facts without a source, impossible dates, people who may be duplicates, and links that rest on a name alone.
> Change nothing: give me a list, most serious first.

## 9. Add photos

> Read PHOTOS.md. My photos are in `prive/photos/[batch-1]`. Start the sorting page so that I can crop and name them, then place the ones I approved.
> Do not add a photo that shows a living person unless I confirm that they agreed.

## 10. Translate

> Read the "Translations" part of DATA.md. Translate the tree `[smith-jones]` into `[German]`. Keep names, dates and references as they are,
> use the exact phrases for doubt, and use the usual local words for occupations. Then run the tests.

## 11. Put it online

> Read the README. Help me put the site online with Cloudflare, one step at a time. First check that my repository is private and that `npm test` passes.
> I will log in and type the admin key myself. After deploying, check that my tree does **not** open without an invitation.
