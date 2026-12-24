/**
 * **The words people look for a component by, as one list in `llms.txt`**, made from the `keywords` of each component's `package.json`.
 *
 *   node scripts/sync-search-words.mjs           # write the block
 *   node scripts/sync-search-words.mjs --check   # fail if it is not what the packages say
 *
 * npm finds a package by its `keywords` already, so they are the one source: whoever wants a segmented control does not know that it is
 * `radio-group`. The docs site draws its own list from `searchWords` too. The first of a package's words are what every package has and
 * its own name; the rest are other people's words for what it does today, and a word for what it does not do sends a reader to the wrong one.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { packageDirs, ROOT } from './packages.mjs';

/** What every component's list has, and says nothing about it. */
const SHARED = new Set(['verajs', 'vera', 'web-components']);
/** A word that leads to more than one component says which is for what. Exactly the words that do: `problemsOf` holds it. */
export const APART = {
  'data table': { 'data-grid': 'to edit cells', table: 'to read, sort and select rows' },
  dropdown: { menu: 'of actions', select: 'to choose a value' },
  pill: { badge: 'a label', chip: 'one to remove or tick' },
  popup: { dialog: 'that asks for an answer', popover: 'beside its button, with the page still in use' },
  slider: { carousel: 'of slides', range: 'for a number' },
  splitter: { resizer: 'one bar between two elements', 'split-view': 'a set of panes' },
  tag: { badge: 'a label', chip: 'one to remove or tick' },
  toggle: { 'button-group': 'buttons that stay pressed', 'radio-group': 'one of several', switch: 'on or off' },
};

/** @returns {{ name: string, words: string[] }[]} Each public component's words, its own name and the shared ones left out. */
export const searchWords = () =>
  packageDirs()
    .filter((dir) => dir.startsWith('packages/components/'))
    .map((dir) => ({ name: dir.split('/').at(-1), manifest: JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8')) }))
    .filter(({ manifest }) => !manifest.private)
    .map(({ name, manifest }) => ({ name, words: (manifest.keywords ?? []).filter((word) => !SHARED.has(word) && word !== name.replaceAll('-', ' ')) }));

/** Every word with the components it leads to, A to Z. */
export const byWord = (list) => {
  const all = new Map();
  for (const { name, words } of list) for (const word of words) all.set(word, [...(all.get(word) ?? []), name]);
  return [...all].map(([word, names]) => ({ word, names })).sort((a, b) => a.word.localeCompare(b.word, 'en'));
};

/** @returns {string[]} What is wrong with the words, one line each. */
export const problemsOf = (list, apart = APART) => {
  const wrong = [];
  const names = new Set(list.map(({ name }) => name.replaceAll('-', ' ')));
  for (const { name, words } of list) {
    if (words.length === 0) wrong.push(`${name}: no word people look for it by, besides its own name (\`keywords\` in its package.json)`);
    for (const word of words) {
      if (word !== word.toLowerCase().trim()) wrong.push(`${name}: "${word}" is not in lower case`);
      if (words.indexOf(word) !== words.lastIndexOf(word)) wrong.push(`${name}: "${word}" twice`);
      if (names.has(word.replaceAll('-', ' '))) wrong.push(`${name}: "${word}" is another component's own name`);
    }
  }
  const shared = byWord(list).filter(({ names: each }) => each.length > 1);
  for (const { word, names: each } of shared) {
    const said = Object.keys(apart[word] ?? {}).sort();
    if (said.join() !== [...each].sort().join()) wrong.push(`"${word}" leads to ${each.join(' and ')}: APART says ${said.length ? said.join(' and ') : 'nothing'}`);
  }
  for (const word of Object.keys(apart)) if (!shared.some((each) => each.word === word)) wrong.push(`APART has "${word}", which leads to one component at most`);
  return wrong;
};

/** The block: a line for each component, then the words that lead to several. */
export const blockOf = (list) =>
  [
    ...list.map(({ name, words }) => `- \`${name}\`: ${words.join(', ')}`),
    '',
    'The same word, and which one it is:',
    '',
    ...Object.entries(APART).map(([word, each]) => `- ${word}: ${Object.entries(each).map(([name, what]) => `\`${name}\` ${what}`).join('; ')}`),
  ].join('\n');

const MARKERS = /(<!--search-words-->\n)[\s\S]*?(<!--\/search-words-->)/;
/** `text` with the block as the packages have it. */
export const withWords = (text, list) => {
  if (!MARKERS.test(text)) throw new Error('llms.txt has no <!--search-words--> block');
  return text.replace(MARKERS, (_, open, close) => `${open}${blockOf(list)}\n${close}`);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const list = searchWords();
  const wrong = problemsOf(list);
  const now = readFileSync(`${ROOT}llms.txt`, 'utf8');
  const next = withWords(now, list);
  if (wrong.length) {
    console.error(wrong.join('\n'));
    process.exitCode = 1;
  } else if (!process.argv.includes('--check')) writeFileSync(`${ROOT}llms.txt`, next);
  else if (next !== now) {
    console.error('llms.txt: the search words are not what the packages say. Run: node scripts/sync-search-words.mjs');
    process.exitCode = 1;
  }
  if (!process.exitCode) console.log(`${list.length} components, ${byWord(list).length} words`);
}
