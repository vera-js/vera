/**
 * **Every version of every pattern holds to the rules a copy cannot be mended of** (`pattern-rules.mjs` has them), each rule with a
 * planted fault it must catch by its own words. What only an engine can say (contrast, a narrow screen, two on a page) is
 * `tests/browser/patterns.test.js`'s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { LONG_WORDS, ONCE } from './browser/pattern-faults.js';
import { POINTER } from './private-pointers.mjs';
import { faults, FOLDER, hashOf, patternOf, published, OWED, tokenDefaults, versions } from './pattern-rules.mjs';
import { packageDirs, ROOT } from '../scripts/packages.mjs';

const known = { ...published(), tokens: tokenDefaults(readFileSync(`${ROOT}packages/components-utils/src/tokens.ts`, 'utf8')) };
const all = versions();

test('the folder has patterns, each version whole, and is not a package', () => {
  assert.ok(all.includes('features/1'), 'CONTROL: the first one is found');
  assert.equal(known.tokens.size, 15, 'the shared properties were read');
  assert.ok(known.elements.size > 40, 'the published data was read');
  const names = readdirSync(`${ROOT}${FOLDER}`, { withFileTypes: true }).filter((one) => one.isDirectory()).map((one) => one.name);
  const folders = names.flatMap((name) => readdirSync(`${ROOT}${FOLDER}/${name}`).map((version) => `${name}/${version}`)).sort();
  assert.deepEqual(folders, all, 'a folder with no pattern.html is no version');
  for (const id of all) assert.match(id, /^[a-z]+(?:-[a-z]+)*\/[1-9]\d*$/);
  /** npm, the publishers' check and every "each package" script ask `packageDirs`, which wants a package.json. */
  assert.equal(existsSync(`${ROOT}${FOLDER}/package.json`), false);
  assert.equal(packageDirs().some((dir) => dir.startsWith(FOLDER)), false);
  assert.doesNotMatch(readFileSync(`${ROOT}package-lock.json`, 'utf8'), /"packages\/patterns"/);
});

for (const id of all) test(`${id} holds to the rules`, () => assert.deepEqual(faults(patternOf(id), known), []));

test('no file here points at private material', () => {
  const texts = readdirSync(`${ROOT}${FOLDER}`, { recursive: true }).filter((file) => /\.(?:html|css|md)$/.test(file));
  assert.ok(texts.length >= 4, 'CONTROL: the files were found');
  for (const file of texts) assert.deepEqual(readFileSync(`${ROOT}${FOLDER}/${file}`, 'utf8').match(POINTER) ?? [], [], file);
});

/** With no network and no `origin/main`: a version that is changed or taken away is another hash, or an entry with no folder. */
test('every version is the one versions.json has the hash of', () => {
  const listed = JSON.parse(readFileSync(`${ROOT}${FOLDER}/versions.json`, 'utf8'));
  assert.deepEqual(Object.fromEntries(all.map((id) => [id, hashOf(id)])), listed, 'a version that is out does not change and does not go: a mend is the next version, with an entry of its own');
  assert.notEqual(Object.values(listed).length, 0, 'CONTROL');
});

/** The full gate's half of the rule `scripts/patterns-scope.mjs` holds: a commit that touches a component too does not pass by it. */
test('a version main has is as main has it', (t) => {
  const git = (...args) => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  let there;
  try {
    there = git('ls-tree', '-r', '--name-only', 'origin/main', `${FOLDER}/`);
  } catch {
    t.skip('this checkout has no origin/main');
    return;
  }
  const out = [...new Set([...there.matchAll(/^packages\/patterns\/([^/\n]+\/[^/\n]+)\//gm)].map(([, id]) => id))];
  if (out.length > 0) assert.equal(git('diff', '--no-renames', '--name-only', 'origin/main', '--', ...out.map((id) => `${FOLDER}/${id}/`)), '', 'somebody may have copied it: a mend is the next version');
});

test('a fault that is let stand is in a version that has a newer one', () => {
  const numbered = (id) => [id.split('/')[0], Number(id.split('/')[1])];
  const unmended = (table, ids) => Object.keys(table).filter((id) => !ids.includes(id) || !ids.some((one) => numbered(one)[0] === numbered(id)[0] && numbered(one)[1] > numbered(id)[1]));
  assert.deepEqual(Object.keys(LONG_WORDS), ['footer/1']);
  assert.deepEqual(unmended(LONG_WORDS, all), [], 'mend it in the next version first');
  assert.deepEqual(unmended({ 'footer/2': '', 'gone/1': '', 'footer/1': '' }, ['footer/1', 'footer/2']), ['footer/2', 'gone/1'], 'CONTROL: the newest, and one that is not there');
});

test('the versions that may hold ids are these, each id its own, and a button names a popover that is there', () => {
  assert.deepEqual(Object.keys(ONCE), ['header-menu/1']);
  const good = patternOf('header-menu/1');
  assert.deepEqual(faults(good, known), [], 'CONTROL');
  const said = (from, to, more = {}) => {
    const html = good.html.replaceAll(from, to);
    if (from !== '') assert.notEqual(html, good.html, `the plant for ${from} changed nothing`);
    return faults({ ...good, html }, { ...known, ...more }).join('\n');
  };
  assert.match(said('vp-header-menu-about', 'about'), /an id that does not begin with vp-header-menu-: "about"/);
  assert.match(said('popovertarget="vp-header-menu-about"', 'popovertarget="vp-header-menu-gone"'), /is the id of no popover here/);
  assert.match(said(/ (?:id|popovertarget)="[^"]*"/g, ''), /listed as once on a page, and holds no id/);
  assert.match(said('', '', { once: {} }), /put in twice, it is there twice/);
});

test('what the published data owes is still owed', () => {
  for (const [name, states] of Object.entries(OWED)) for (const state of states) assert.doesNotMatch(known.manifests.get(name), new RegExp(`(?<![\\w-])${state}(?![\\w-])`), `${name} publishes ${state} now: take it off OWED`);
});

test('PLANTS: each rule catches its fault, by its own words', () => {
  const good = patternOf('features/1');
  assert.deepEqual(faults(good, known), [], 'CONTROL');
  const css = (from, to) => ({ ...good, css: good.css.replace(from, to) });
  const html = (from, to) => ({ ...good, html: good.html.replace(from, to) });
  const last = /\}\s*$/;
  const inside = (rule) => css(last, `${rule}}\n`);
  const plants = [
    [html('version 1', 'version 2'), /does not begin with <!--/],
    [css('version 1', 'version 2'), /the CSS's first line/],
    [html('class="vp-features"', 'class="features"'), /is not one element with class="vp-features"/],
    [html('<h2>', '<h2 id="title">'), /an id \("title"\)/],
    [html('<h2>', '<h2 onclick="go()">'), /a onclick attribute/],
    [html('<h2>', '<script>go()</script><h2>'), /holds a <script>/],
    [html('<vera-tabs>', '<vera-tabz>'), /<vera-tabz> is in no package's published data/],
    [html('<vera-tabs>', '<vera-tabs activate="manual">'), /publishes no attribute activate/],
    [html('slot="tabs"', 'slot="buttons"'), /slot="buttons" is in none/],
    [html('<h2>', '<h2 data-size="big">'), /data-size is in none/],
    [html(' width="640"', ''), /an <img> with no width/],
    [html('images/plan.svg', 'https://example.com/plan.svg'), /names an address of its own/],
    [html('images/plan.svg', 'images/gone.svg'), /which is not in the version's folder/],
    [html('<h2>', '<h2><a href="/prices">Prices</a> '), /a pattern's links are "#"/],
    [html('<h2>', '<h2><a href="images/gone.svg">Plan</a> '), /or a picture in its folder/],
    [html('<h2>', '<h2><a href="pattern.css">Plan</a> '), /or a picture in its folder/],
    [{ ...good, css: `${good.css}.vp-features { margin: 0; }\n` }, /is not in @layer vera/],
    [inside('h2 { margin: 0; }'), /h2 does not begin with \.vp-features/],
    [inside('.vp-features-more { margin: 0; }'), /does not begin with \.vp-features/],
    [inside('.vp-features h2 { margin: 0 !important; }'), /an !important/],
    [inside('@import "x.css";'), /an @import/],
    [inside('@keyframes fade { to { opacity: 0; } }'), /@keyframes fade: a name the whole page shares/],
    [inside('.vp-features h2 { container: side / inline-size; }'), /container: side/],
    [inside('.vp-features h2 { background: url(https://example.com/x.png); }'), /url\(\) names an address of its own/],
    [inside('.vp-features h2[data-open] { margin: 0; }'), /reads data-open/],
    [inside('.vp-features h2[open] { margin: 0; }'), /reads open/],
    [inside('.vp-features [data-vera-part="lid"] { margin: 0; }'), /reads a part/],
    [css('section[data-value]:not([hidden])', 'section[data-value]'), /say :not\(\[hidden\]\)/],
    [inside('.vp-features h2 { gap: var(--vera-space); }'), /--vera-space is not one of the shared properties/],
    [css('#0f0f14', '#000'), /is not Vera's own default/],
    [inside('.vp-features h2 { color: #123456; }'), /a color that is not a shared property/],
    [{ ...good, css: good.css.replace(last, '') }, /does not parse/],
  ];
  for (const [plant, words] of plants) {
    assert.ok(plant.css !== good.css || plant.html !== good.html, `the plant for ${words} changed nothing`);
    const found = faults(plant, known);
    assert.ok(found.some((one) => words.test(one)), `${words} is not among:\n${found.join('\n')}`);
  }
  assert.deepEqual(faults(html('<h2>', '<h2><a href="images/plan.svg">Plan</a> '), known), [], 'CONTROL: a link to a picture of its own is let through');
  assert.deepEqual(faults(inside('@keyframes vp-features-fade { to { opacity: 0; } }'), known), [], 'CONTROL: a name of its own is let through');
  assert.deepEqual(faults(inside('.vp-features section[data-value] { display: none; }'), known), [], 'CONTROL: a display of none hides what is hidden too');
  const owing = { ...OWED, tabs: [...(OWED.tabs ?? []), 'data-open'] };
  assert.deepEqual(faults(inside('.vp-features h2[data-open] { margin: 0; }'), { ...known, owed: owing }), [], 'what is owed is let through by the list alone: the plant above is the same without it');
});
