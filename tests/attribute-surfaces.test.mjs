/**
 * **A component with no element says every name it has, and its demo shows them** (`src/<name>/surface.ts`, an
 * `AttributeSurface`, and `demo.ts` beside it). Read from source, with nothing built:
 *
 * - what a package reads is what its entries bundle to in memory, unused code left out, so a name a shared helper reads for
 *   it (`data-delay`, by hoverLayer) counts and one in a comment does not. Its sheets are run, so a selector made in a
 *   loop is read as the engine gets it;
 * - every `data-*` name, word of a `data-*` attribute, part, export and event there is in the surface, and nothing in the
 *   surface is absent there. Its tokens are held the same way by `component-tokens.test.mjs`, with every component's;
 * - every demo shows each attribute, each of its words and each part, in markup whose controls have names and whose ids
 *   are one of a kind: the preview page has every state of every component in one document.
 *
 * A word is seen where a selector or a comparison with `getAttribute` has it. One the code compares later, through a variable,
 * is not found missing here; a word the surface has and the code does not is.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildSync } from 'esbuild';
import { JSDOM } from 'jsdom';
import { ROOT, packageDirs } from '../scripts/packages.mjs';
import { posix } from '../scripts/fs-path.mjs';

const manifestOf = (dir) => JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8'));
const components = packageDirs().filter((dir) => dir.startsWith('packages/components/'));
const packages = components.filter((dir) => manifestOf(dir).vera?.kind === 'attribute').map((dir) => dir.slice('packages/components/'.length));

/** Names in a package's code that no page writes or reads, or should write any more, each with whose it is. Refused when no package has it any more. */
const NOT_THEIRS = {
  'data-vera-announce': "the announce hook's own live region",
  'data-vera-crossed': 'the mark of a popup that runs the other way than its page, for its own sheet',
  'data-vera-placed': 'the mark of a popup its sheet places by its anchor, from before it shows until it has closed',
  'data-vera-pane': "split-view's mark, which the resizer's sheet leaves alone",
  'data-vera-speaks': 'the mark of an element that says its own wait, which the announce hook reads around what it is asked to say',
  'data-vera-steps': "the list of steps' own mark, and until the next minor version what the resizer's step sizes were called",
  'data-vera-scrolls': 'the list the table keeps, on its wrapper, of what it wrote there',
};

const bundle = (entryPoints) =>
  buildSync({
    absWorkingDir: ROOT, entryPoints, bundle: true, write: false, metafile: true, outdir: 'out', outbase: 'packages', format: 'esm',
    define: { __DEV__: 'false' }, minifySyntax: true, minifyWhitespace: true, charset: 'utf8', logLevel: 'silent',
  });

const add = (map, name, value) => map.set(name, (map.get(name) ?? new Set()).add(value));

/** What `text` (code, or a sheet) names: its `data-*` names, and the words it compares each with. */
const reads = (text) => {
  const values = new Map();
  for (const [, name, word] of text.matchAll(/\[(data-[a-z-]+)[~|^$*]?=["']?([^"'\]]*)/g)) if (word !== '' && !word.includes('${')) add(values, name, word);
  for (const [, name, word] of text.matchAll(/getAttribute\("(data-[a-z-]+)"\)\s*[!=]==?\s*"([^"]+)"/g)) add(values, name, word);
  return { names: new Set(text.match(/data-[a-z]+(?:-[a-z]+)*/g)), values };
};

/** Everything a package's source has that a surface must say. */
const sourceOf = async (name) => {
  const dir = `packages/components/${name}`;
  const entries = Object.keys(manifestOf(dir).exports).filter((entry) => !entry.endsWith('.css'));
  const files = entries.map((entry) => `${dir}/src/${entry === '.' ? 'index' : entry.slice(2)}.ts`);
  const { outputFiles, metafile } = bundle(files);
  const code = outputFiles.map(({ text }) => text).join('\n');
  const sheets = [];
  for (const { text } of bundle(globSync(`${dir}/src/**/sheet.ts`, { cwd: ROOT }).map(posix)).outputFiles)
    sheets.push((await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`)).LOOK);
  const { names, values } = reads(code);
  for (const [attribute, words] of reads(sheets.join('\n')).values) for (const word of words) add(values, attribute, word);
  const parts = values.get('data-vera-part') ?? new Set();
  values.delete('data-vera-part');
  names.delete('data-vera-part');
  const exported = Object.values(metafile.outputs).flatMap((output) => {
    const entry = entries[files.indexOf(output.entryPoint)];
    return output.exports.map((each) => `${entry} ${each}`);
  });
  const events = globSync(`${dir}/src/**/*.ts`, { cwd: ROOT }).flatMap((file) =>
    [...readFileSync(ROOT + file, 'utf8').matchAll(/interface GlobalEventHandlersEventMap \{([^}]*)\}/g)].flatMap(([, body]) => [...body.matchAll(/([a-z]+): CustomEvent</g)].map(([, event]) => event)));
  return { text: `${code}\n${sheets.join('\n')}`, names, values, parts, exported, events };
};

const missing = (have, from) => [...have].filter((one) => !from.has(one)).sort();
const twice = (names) => names.filter((name, i) => names.indexOf(name) !== i);

/** **What a surface and its source disagree on, pure**, as sentences; none where they agree. */
export const drift = (surface, source) => {
  const out = [];
  const say = (what, names) => names.forEach((name) => out.push(`${name}: ${what}`));
  const both = (kind, listed, found) => {
    say(`${kind} listed twice`, twice(listed));
    say(`${kind} in the source, not in the surface`, missing(found, new Set(listed)));
    say(`${kind} in the surface, not in the source`, missing(listed, new Set(found)));
  };
  /** An attribute may be both written by the page and written by us, so the two lists are read as one. */
  const written = surface.states.map(({ attribute }) => attribute);
  const authored = surface.attributes.map(({ name }) => name);
  say('attribute listed twice', twice(authored));
  const listed = new Set([...authored, ...written]);
  say('attribute in the source, not in the surface', missing(source.names, new Set([...listed, ...Object.keys(NOT_THEIRS)])));
  const has = (name) => (name.startsWith('data-') ? source.names.has(name) : new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(source.text));
  say('attribute in the surface, not in the source', [...listed].filter((name) => !has(name)).sort());

  const words = new Map();
  for (const { name, values = [] } of surface.attributes) for (const word of values) add(words, name, word);
  for (const { attribute, values } of surface.states) for (const word of values) if (word !== '') add(words, attribute, word);
  for (const [name, found] of source.values) if (listed.has(name)) say('a word in the source, not in the surface', missing(found, words.get(name) ?? new Set()).map((word) => `${name}="${word}"`));
  /** A quoted word is one the code writes or compares; an unquoted one only makes up another name. */
  const quoted = (word) => new RegExp(`["'\`]${word}["'\`]`).test(source.text) || [...source.values.values()].some((found) => found.has(word));
  for (const [name, all] of words) say('a word in the surface, not in the source', [...all].filter((word) => !(source.values.get(name)?.has(word) || quoted(word))).map((word) => `${name}="${word}"`));

  const parts = surface.parts.map(({ name }) => name);
  say('part listed twice', twice(parts));
  say('part in the source, not in the surface', missing(source.parts, new Set(parts)));
  say('part in the surface, not in the source', parts.filter((part) => !source.parts.has(part) && !quoted(part)));
  both('export', surface.functions.map(({ entry = '.', name }) => `${entry} ${name}`), source.exported);
  both('event', surface.events.map(({ name }) => name), source.events);
  return out;
};

const { document } = new JSDOM('<!doctype html><body></body>').window;

/** Each state's markup as nodes. In the document, so a label finds its field. */
const drawn = (demo) =>
  demo.states.map(({ title, markup }) => {
    const holder = document.createElement('div');
    holder.innerHTML = markup;
    return { title, holder, nodes: [...holder.querySelectorAll('*')] };
  });

/** **What a demo leaves out of its surface, pure.** */
export const unshown = (surface, demo) => {
  const nodes = drawn(demo).flatMap((state) => state.nodes);
  const words = (name) => new Set(nodes.flatMap((node) => (node.getAttribute(name) ?? '').split(/\s+/)));
  const reached = (demo.interactive ?? []).map(({ part }) => part);
  const parts = words('data-vera-part');
  return [
    ...surface.attributes.filter(({ name }) => !nodes.some((node) => node.hasAttribute(name))).map(({ name }) => `${name}: no state shows it`),
    ...surface.attributes.flatMap(({ name, values = [] }) => values.filter((word) => !words(name).has(word)).map((word) => `${name}="${word}": no state shows it`)),
    ...surface.parts.filter(({ name }) => !parts.has(name) && !reached.includes(name)).map(({ name }) => `part ${name}: no state shows it, and interactive does not say how to reach it`),
    ...reached.filter((part) => !surface.parts.some(({ name }) => name === part)).map((part) => `part ${part}: in interactive, not in the surface`),
  ];
};

/** What gives a node its name: a control with none is a demo nobody should copy. */
const NAMED = 'a[href],button,input:not([type="hidden"]),select,textarea,meter,summary,nav,table,fieldset,img,[data-vera-popover],[role="group"],[role="region"],[role="toolbar"],[role="img"],[role="separator"][tabindex]';
const REFERS = ['for', 'popovertarget', 'commandfor', 'aria-controls', 'aria-labelledby', 'aria-describedby', 'data-copy-from', 'data-vera-hover-card'];

/** **What is wrong with a demo's markup, pure**: a control with no name, an id that names nothing, a state with none of the package in it. */
export const faults = (surface, demo) => {
  const marks = surface.attributes.map(({ name }) => name).filter((name) => name.startsWith('data-vera-') && name !== 'data-vera-look');
  return drawn(demo).flatMap(({ title, holder, nodes }) => {
    document.body.replaceChildren(holder);
    const text = (node) => (node?.textContent ?? '').trim() || node?.querySelector('img[alt]')?.alt || '';
    const named = (node) =>
      node.getAttribute('aria-label')?.trim() ||
      (node.getAttribute('aria-labelledby') ?? '').split(/\s+/).some((id) => id !== '' && text(document.getElementById(id)) !== '') ||
      [...(node.labels ?? [])].some((label) => text(label) !== '') ||
      (node.matches('img') && node.hasAttribute('alt')) ||
      (node.matches('a,button,summary') && text(node) !== '') ||
      (node.matches('fieldset,table') && text(node.querySelector(':scope>legend,:scope>caption')) !== '');
    const out = nodes.filter((node) => node.matches(NAMED) && !named(node)).map((node) => `no name: ${node.cloneNode(false).outerHTML}`);
    for (const node of nodes)
      for (const name of REFERS)
        for (const id of (node.getAttribute(name) ?? '').split(/\s+/)) if (id !== '' && document.getElementById(id) === null) out.push(`${name}="${id}" names nothing`);
    if (!nodes.some((node) => marks.some((mark) => node.hasAttribute(mark)))) out.push('nothing of the package is in it');
    return out.map((fault) => `${title}: ${fault}`);
  });
};

/** A declared value of a component: its surface, or its demo. */
const valueOf = async (dir, folder, file) => {
  const path = `${ROOT}${dir}/src/${folder}/${file}`;
  return existsSync(path) ? Object.values(await import(pathToFileURL(path).href))[0] : null;
};

const plant = {
  source: {
    text: '[data-vera-plant][data-side="start"]{color:red}"leaf" aria-current', names: new Set(['data-vera-plant', 'data-side']), values: new Map([['data-side', new Set(['start'])]]),
    parts: new Set(['leaf']), exported: ['. adopt'], events: ['plantgrow'],
  },
  surface: {
    description: 'A plant.',
    attributes: [{ name: 'data-vera-plant' }, { name: 'data-side', values: ['start'] }, { name: 'aria-current' }],
    functions: [{ name: 'adopt' }], events: [{ name: 'plantgrow' }], parts: [{ name: 'leaf' }], states: [], tokens: [],
  },
};

test('PLANT: what the source has and the surface does not is named, each kind', () => {
  const { source, surface } = plant;
  assert.deepEqual(drift(surface, source), [], 'CONTROL: the two agree');
  const more = {
    ...source, names: new Set([...source.names, 'data-new', 'data-vera-crossed', 'data-vera-placed']), values: new Map([['data-side', new Set(['start', 'end'])]]),
    parts: new Set(['leaf', 'stem']), exported: ['. adopt', './part adopt'], events: ['plantgrow', 'plantdie'],
  };
  assert.deepEqual(drift(surface, more), [
    'data-new: attribute in the source, not in the surface',
    'data-side="end": a word in the source, not in the surface',
    'stem: part in the source, not in the surface',
    './part adopt: export in the source, not in the surface',
    'plantdie: event in the source, not in the surface',
  ]);
});

test('PLANT: what the surface has and the source does not is named, each kind, and what is listed twice', () => {
  const { source, surface } = plant;
  const more = {
    ...surface, attributes: [...surface.attributes, { name: 'data-sid' }, { name: 'aria-pressed' }, { name: 'data-side', values: ['end'] }],
    functions: [...surface.functions, { name: 'grow' }], events: [...surface.events, { name: 'plantdie' }], parts: [...surface.parts, { name: 'stem' }],
    states: [{ on: 'the plant', attribute: 'data-grown', values: [''] }],
  };
  assert.deepEqual(drift(more, source), [
    'data-side: attribute listed twice',
    'aria-pressed: attribute in the surface, not in the source',
    'data-grown: attribute in the surface, not in the source',
    'data-sid: attribute in the surface, not in the source',
    'data-side="end": a word in the surface, not in the source',
    'stem: part in the surface, not in the source',
    '. grow: export in the surface, not in the source',
    'plantdie: event in the surface, not in the source',
  ]);
});

test('PLANT: a demo that leaves out an attribute, a word or a part is named, and so is markup nobody should copy', () => {
  const { surface } = plant;
  const demo = (markup, interactive) => ({ ask: '', states: [{ title: 'One', markup }], interactive });
  const whole = '<ol data-vera-plant data-side="start"><li aria-current="true" data-vera-part="leaf"><button>Water</button></li></ol>';
  assert.deepEqual([unshown(surface, demo(whole)), faults(surface, demo(whole))], [[], []], 'CONTROL');
  assert.deepEqual(unshown(surface, demo('<ol data-vera-plant data-side></ol>', [{ part: 'root', how: '' }])), [
    'aria-current: no state shows it',
    'data-side="start": no state shows it',
    'part leaf: no state shows it, and interactive does not say how to reach it',
    'part root: in interactive, not in the surface',
  ]);
  assert.deepEqual(faults(surface, demo('<p><button aria-describedby="gone"></button><label>Water <input></label></p>')), [
    'One: no name: <button aria-describedby="gone"></button>',
    'One: aria-describedby="gone" names nothing',
    'One: nothing of the package is in it',
  ]);
});

const sources = new Map();
for (const name of packages) sources.set(name, await sourceOf(name));

test('the corpus: every package with no element, by exact count, and each name left out of a surface is still in some source', () => {
  assert.equal(packages.length, 27, `packages with no element: ${packages.join(', ')}. A new one changes this count with it`);
  const left = new Set([...sources.values()].flatMap(({ names }) => [...names]));
  assert.deepEqual(Object.keys(NOT_THEIRS).filter((name) => !left.has(name)), [], 'in no source: take it off NOT_THEIRS');
});

test('CONTROL: the reader follows a shared helper, runs a sheet, and reads each entry', () => {
  assert.ok(sources.get('tooltip').names.has('data-delay'), "hoverLayer's data-delay is read for the tooltip");
  assert.deepEqual([...sources.get('badge').values.get('data-vera-badge')].sort(), ['accent', 'danger', 'success', 'warning'], "the badge's tones, made by a function");
  assert.ok(sources.get('table').exported.includes('./move moveColumn'), sources.get('table').exported.join(', '));
});

for (const name of packages)
  test(`${name}: its surface is what its source has, and its demo shows it all`, async () => {
    const dir = `packages/components/${name}`;
    const surface = await valueOf(dir, name, 'surface.ts');
    const demo = await valueOf(dir, name, 'demo.ts');
    assert.ok(surface !== null, `${dir}/src/${name}/surface.ts is missing`);
    assert.ok(demo !== null, `${dir}/src/${name}/demo.ts is missing`);
    assert.equal(surface.tag, undefined, 'a component with no element has no tag');
    assert.notEqual(surface.description.trim(), '', 'it says what it is');
    assert.deepEqual(drift(surface, sources.get(name)), []);
    assert.deepEqual(unshown(surface, demo), []);
    assert.deepEqual(faults(surface, demo), []);
  });

test('every id in the demos of every component is one of a kind: the preview page is one document', async () => {
  const owners = new Map();
  for (const dir of components)
    for (const file of globSync(`${dir}/src/*/demo.ts`, { cwd: ROOT }).map(posix)) {
      const demo = await valueOf(dir, file.split('/').at(-2), 'demo.ts');
      /** A state in a frame has a document of its own. */
      for (const { title, nodes } of drawn({ states: demo.states.filter((state) => !state.framed && !state.wires?.length) }))
        for (const node of nodes) if (node.id !== '') owners.set(node.id, [...(owners.get(node.id) ?? []), `${dir.slice('packages/components/'.length)} (${title})`]);
    }
  assert.ok(owners.size > 20, `CONTROL: ${owners.size} ids read`);
  assert.deepEqual([...owners].filter(([, by]) => by.length > 1).map(([id, by]) => `${id}: ${by.join(', ')}`), []);
});
