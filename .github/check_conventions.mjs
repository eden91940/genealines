// The conventions of CONTRIBUTING.md that a machine can check: npm run conventions
// Run on every pull request. Kept out of tools/ on purpose: it concerns this project, not the sites built with it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { interfaceKeys } from '../tools/interface_texts.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const errors = [], say = (file, problem) => errors.push(`${file}: ${problem}`);
// New files included, even before "git add"
const files = execFileSync('git', ['ls-files', '-z', '-c', '-o', '--exclude-standard'], { encoding: 'utf8' }).split('\0').filter(f => f && existsSync(f));
const read = f => readFileSync(f, 'utf8');

// English: two different common words of another language in one comment, paragraph or interface text. Quoted examples and tables do not count.
const FOREIGN = /(?<![\p{L}-])(les|des|une|est|pour|avec|dans|sont|cette|qui|pas|und|nicht|wird|eine|für|mit|ist|della|sono|che|gli|una|los|las|para|está)(?![\p{L}-])/giu;
const isForeign = text => new Set((text.replace(/"[^"]*"|`[^`]*`|«[^»]*»|“[^”]*”/g, '').match(FOREIGN) || []).map(w => w.toLowerCase())).size > 1;
const COMMENTS = {
  js: /(?<![:'"`\\/])\/\/.*|\/\*[\s\S]*?\*\//g, py: /(?<=^|\s)#.*|"""[\s\S]*?"""/gm, html: /<!--[\s\S]*?-->/g, css: /\/\*[\s\S]*?\*\//g, yml: /(?<=^|\s)#.*/gm,
};
Object.assign(COMMENTS, { mjs: COMMENTS.js, jsonc: COMMENTS.js });
for (const f of files) {
  const type = f.split('.').at(-1), texts = type === 'md' ? read(f).replace(/```[\s\S]*?```|^\|.*/gm, '').split(/\n\s*\n/) : COMMENTS[type] ? read(f).match(COMMENTS[type]) || [] : [];
  for (const t of texts) if (isForeign(t.replace(/^"""|"""$/g, ''))) say(f, `not in English? ${t.trim().slice(0, 100)}`);
}
for (const k of interfaceKeys()) if (isForeign(k)) say('interface', `the text in the code must be the English one: ${k.slice(0, 100)}`);

// File names: one style for the code, so that nothing breaks between Windows, macOS and Linux
for (const f of files) if (/^(public\/(js|css|languages)|server|tools)\//.test(f) && !/^[a-z0-9_./-]+$/.test(f)) say(f, 'file names are lower case, without spaces or accents');

// Nothing to install, nothing to build
const pack = JSON.parse(read('package.json'));
for (const k of Object.keys(pack)) if (/dependencies$/i.test(k)) say('package.json', `no packages ("${k}")`);
for (const f of files) if (/(^|\/)(node_modules\/|package-lock\.json$|yarn\.lock$|pnpm-lock\.yaml$|bun\.lockb?$)/.test(f)) say(f, 'no packages');

// Privacy: every request goes through the access control
for (const f of ['wrangler.jsonc', 'wrangler.demo.jsonc']) if (!/"run_worker_first"\s*:\s*true\b/.test(read(f).replace(/(^|\s)\/\/.*/gm, ''))) say(f, '"run_worker_first" must stay true: without it, private trees are public');

// Workflows run code from strangers: exact versions only, and never with the rights of the project
for (const f of files.filter(f => /^\.github\/workflows\/.+\.ya?ml$/.test(f))) {
  const s = read(f).replace(/(^|\s)#.*/gm, '');
  if (/pull_request_target|workflow_run/.test(s)) say(f, 'no pull_request_target or workflow_run: they give a pull request access to the project');
  for (const [, action] of s.matchAll(/\buses:\s*(\S+)/g)) if (!/^\.\/|@[0-9a-f]{40}$/.test(action)) say(f, `${action}: give the full commit hash`);
}

// Example trees: links to real registers that say they are examples, for everyone who has died; the same profile when a person is in two trees
const EXAMPLE = ' (real record linked as an example, unrelated to this invented family)', seen = new Map(), bridges = new Map();
for (const f of files.filter(f => /^public\/trees\/[^/]+\/family-[^/]+\.json$/.test(f))) {
  const tree = JSON.parse(read(f));
  if (!tree.meta?.fictional) continue;
  bridges.set(f.split('/')[2], tree.people.map(p => p.otherTree).filter(Boolean));
  const links = o => !o || typeof o !== 'object' ? [] : [...(typeof o.url === 'string' ? [o] : []), ...Object.values(o).flatMap(links)];
  for (const l of links([tree.people, tree.unions])) {
    if (!l.url.startsWith('https://')) say(f, `${l.url}: https links only`);
    if (!(l.title || l.source || '').endsWith(EXAMPLE)) say(f, `${l.url}: the title must end with "${EXAMPLE.trim()}"`);
  }
  for (const p of tree.people) {
    if (p.death && !links([p.sources, p.events]).length) say(f, `${p.id}: no link to a real register`);
    const record = JSON.stringify([p.stories, p.events, p.details, p.notes, p.sources]), other = seen.get(p.id);
    if (other && other.record !== record) say(f, `${p.id}: not the same stories, journey, details or sources as in ${other.f}`);
    seen.set(p.id, { f, record });
  }
}

// From one example tree, all the others can be reached
const reached = new Set([...bridges.keys()].slice(0, 1));
for (const t of reached) for (const o of bridges.get(t) || []) reached.add(o);
for (const t of bridges.keys()) if (!reached.has(t)) say(`public/trees/${t}`, 'no bridge to the other example trees ("otherTree")');

for (const e of errors) console.log(`ERROR ${e}`);
console.log(`=> ${files.length} files, ${errors.length} convention(s) broken.${errors.length ? ' See CONTRIBUTING.md.' : ''}`);
process.exit(errors.length ? 1 : 0);
