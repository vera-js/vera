/**
 * **The docs site's pages, checked against the repository**: every link leads to a page or a heading that is there, every
 * page has what its type asks, and an example writes only attributes, slots and events its component declares. The other
 * docs tests read these pages too (imports, removed names, spelling); this one holds what only the site has.
 */
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { sep } from 'node:path';
import test from 'node:test';
import { ROOT } from '../scripts/packages.mjs';

const SITE = `${ROOT}docs/site/`;
const front = (text) => Object.fromEntries([...(/^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? '').matchAll(/^([\w-]+): (.*)$/gm)].map(([, key, value]) => [key, value]));
const addressOf = (file) => file.replace(/^content/, '').replace(/(\/_index)?\.md$/, '') || '/';
const pages = globSync('content/**/*.md', { cwd: SITE }).map((path) => {
  const file = path.split(sep).join('/');
  const text = readFileSync(`${SITE}${file}`, 'utf8');
  return { file, address: addressOf(file), data: front(text), words: text.replace(/^---\n[\s\S]*?\n---\n/, '') };
});
const withoutCode = (words) => words.replace(/^```[\s\S]*?^```$/gm, '');
/** GitHub's rule, as `pages.js` writes the ids. */
const idOf = (heading) => heading.replace(/`/g, '').toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const headingsOf = ({ words, data }) => [
  ...[...withoutCode(words).matchAll(/^#{2,3} (.+)$/gm)].map(([, heading]) => idOf(heading)),
  ...(data.package ? ['install', ...(existsSync(`${ROOT}packages/components/${data.package}/custom-elements.json`) ? ['examples', 'reference'] : [])] : []),
];

/** @returns {string[]} What is wrong with the links of `page`, given every page. */
const brokenLinks = (page, all) => {
  const at = new Map(all.map((each) => [each.address, each]));
  const wrong = [];
  for (const [, target] of withoutCode(page.words).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^https:\/\//.test(target)) continue;
    const [path, id] = target.split('#');
    /** The error pages are written by the build, one for each code. */
    if (/^\/e(\/|$)/.test(path)) continue;
    const to = path === '' ? page : at.get(path);
    if (!to) wrong.push(`${page.file}: ${target} leads to no page`);
    else if (id && !headingsOf(to).includes(id)) wrong.push(`${page.file}: ${target} names no heading of ${to.file}`);
  }
  return wrong;
};

/** What a component's own manifest declares, and what any element may carry. */
const GLOBAL = /^(?:id|class|style|title|lang|dir|hidden|tabindex|slot|part|is|name|value|data-.+|aria-.+|role|@.+|\..+|\?.+|on.+)$/;
const declaredBy = (name) => {
  const { modules } = JSON.parse(readFileSync(`${ROOT}packages/components/${name}/custom-elements.json`, 'utf8'));
  const declarations = modules.flatMap((module) => module.declarations ?? []);
  return new Map(declarations.filter(({ tagName }) => tagName).map(({ tagName, attributes = [], slots = [] }) => [tagName, { attributes: attributes.map((each) => each.name), slots: slots.map((each) => each.name) }]));
};
/** @returns {string[]} Attributes an HTML example writes on a component that its manifest does not declare. */
const undeclared = (html, declared) => {
  const wrong = [];
  for (const [, tag, rest] of html.matchAll(/<(vera-[a-z-]+)((?:\s+[^\s=>]+(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*>/g)) {
    const known = declared.get(tag);
    if (!known) continue;
    for (const [, name] of rest.matchAll(/([^\s=]+)(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?/g)) if (!GLOBAL.test(name) && !known.attributes.includes(name)) wrong.push(`<${tag} ${name}>`);
  }
  return wrong;
};
const examplesOf = ({ words }) => [...words.matchAll(/^```(?:html|js|jsx|ts|tsx)\n([\s\S]*?)^```$/gm)].map(([, code]) => code);

test('every page has a title, an id of its own, and is published', () => {
  assert.ok(pages.length >= 50, `CONTROL: ${pages.length} pages are read`);
  const ids = new Map();
  for (const { file, data } of pages) {
    assert.ok(data.title, `${file} has no title`);
    assert.match(data['entry-id'] ?? '', /^[a-z0-9]{10}$/, `${file}: its entry-id is ten lowercase letters or digits`);
    assert.equal(ids.get(data['entry-id']), undefined, `${file} and ${ids.get(data['entry-id'])} have one entry-id`);
    ids.set(data['entry-id'], file);
    assert.equal(data.status, 'published', file);
    if (file !== 'content/_index.md') assert.ok(data.summary, `${file} has no summary`);
    if (data.demo) assert.ok(data.package || existsSync(`${SITE}demos/${data.demo}.html`), `${file}: demos/${data.demo}.html is not there`);
  }
});

test('every link leads to a page, and to a heading that is on it', () => {
  assert.deepEqual(pages.flatMap((page) => brokenLinks(page, pages)), []);
  const page = { file: 'a.md', address: '/a', data: {}, words: '## Here\n[1](/b) [2](#here) [3](#there) [4](/a#here) [5](https://x.test/)\n```md\n[6](/c)\n```\n' };
  assert.deepEqual(brokenLinks(page, [page]), ['a.md: /b leads to no page', 'a.md: #there names no heading of a.md'], 'PLANT');
});

test('a component page is about a package that is here, and its examples write only attributes it declares', () => {
  const components = pages.filter(({ data }) => data['entry-type'] === 'component');
  assert.ok(components.length >= 30, `CONTROL: ${components.length} component pages are read`);
  const wrong = [];
  for (const page of components) {
    const folder = `${ROOT}packages/components/${page.data.package}/`;
    assert.ok(existsSync(`${folder}package.json`), `${page.file}: there is no package ${page.data.package}`);
    /** A package with no element is an attribute on the author's own markup. The page's first example is the one that runs. */
    if (JSON.parse(readFileSync(`${folder}package.json`, 'utf8')).vera?.kind === 'attribute') {
      const shown = /^```html\n([\s\S]*?)^```$/m.exec(page.words)?.[1] ?? '';
      if (!shown.includes(`data-vera-${page.data.package}`)) wrong.push(`${page.file}: its first html example has no data-vera-${page.data.package}`);
      continue;
    }
    for (const needed of ['custom-elements.json', `src/${page.data.package}/demo.ts`]) assert.ok(existsSync(folder + needed), `${page.file}: ${page.data.package} has no ${needed}`);
    const declared = declaredBy(page.data.package);
    for (const code of examplesOf(page)) wrong.push(...undeclared(code, declared).map((each) => `${page.file}: ${each}`));
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(undeclared('<vera-dialog placement="end" nonsense><vera-dialog\n  open>', declaredBy('dialog')), ['<vera-dialog nonsense>'], 'PLANT');
});

test('every fenced example names its language and is closed', () => {
  for (const { file, words } of pages) {
    const fences = [...words.matchAll(/^```(.*)$/gm)].map(([, language]) => language);
    assert.equal(fences.length % 2, 0, `${file}: a fence is not closed`);
    fences.forEach((language, i) => assert.equal(language !== '', i % 2 === 0, `${file}: fence ${i + 1} ${i % 2 ? 'closes with a language' : 'names no language'}`));
  }
});

/** An address is `verajs.dev/e/<code>`: written in a README, in llms.txt or on a page of the site as `/e/<code>`. */
const errorsNamed = (text) => [...text.matchAll(/(?:https:\/\/verajs\.dev|\]\()\/e\/([a-z][a-z\d-]*)/g)].map(([, code]) => code);

test('every error address written in the docs is of a code some package prints', () => {
  const codes = new Set(globSync('packages/**/diagnostics.json', { cwd: ROOT, exclude: (name) => name === 'node_modules' || name === 'dist' }).flatMap((file) => JSON.parse(readFileSync(`${ROOT}${file}`, 'utf8')).entries.map(({ code }) => code)));
  assert.ok(codes.size >= 500, `CONTROL: ${codes.size} codes are read`);
  const files = ['llms.txt', 'README.md', ...globSync(['packages/*/README.md', 'packages/components/*/README.md', 'docs/**/*.md'], { cwd: ROOT, exclude: (name) => name === 'node_modules' })];
  const named = files.flatMap((file) => errorsNamed(readFileSync(`${ROOT}${file}`, 'utf8')).map((code) => ({ file, code })));
  assert.ok(named.length >= 5, `CONTROL: ${named.length} addresses are read`);
  assert.deepEqual(named.filter(({ code }) => !codes.has(code)).map(({ file, code }) => `${file}: ${code}`), []);
  assert.deepEqual(errorsNamed('[a](/e/one) `https://verajs.dev/e/two-b`, /e/three'), ['one', 'two-b'], 'PLANT');
});
