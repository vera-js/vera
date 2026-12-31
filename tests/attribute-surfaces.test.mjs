/**
 * **A component with no element says every name it has, and its demo shows them** (`src/<name>/surface.ts`, an
 * `AttributeSurface`, and `demo.ts` beside it). Read from source, with nothing built:
 *
 * - what a package reads is what its entries bundle to in memory, unused code left out, so a name a shared helper reads for
 *   it (`data-vera-delay`, by hoverLayer) counts and one in a comment does not. Its sheets are run, so a selector made in a
 *   loop is read as the engine gets it;
 * - every `data-*` name, word of a `data-*` attribute, part, export and event there is in the surface, and nothing in the
 *   surface is absent there. Its tokens are held the same way by `component-tokens.test.mjs`, with every component's;
 * - every demo shows each attribute, each of its words and each part, in markup whose controls have names and whose ids
 *   are one of a kind: the preview page has every state of every component in one document.
 *
 * A component with an element and a plain form (`./plain`) says that form's names the same way, in `src/<name>/surface.plain.ts`, held here to what its `./plain` entries and the file they
 * link have. Its demo is still the tag's.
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
  'data-vera-button': "a <vera-button>'s own mark on its control, which a pressed look of ours leaves out",
  'data-vera-announce': "the announce hook's own live region",
  'data-vera-crossed': 'the mark of a popup that runs the other way than its page, for its own sheet',
  'data-vera-placed': 'the mark of a popup its sheet places by its anchor, from before it shows until it has closed',
  'data-vera-pane': "split-view's mark, which the resizer's sheet leaves alone",
  'data-vera-speaks': 'the mark of an element that says its own wait, which the announce hook reads around what it is asked to say',
  'data-vera-steps': "the list of steps' own mark, and until the next minor version what the resizer's step sizes were called",
  'data-vera-scrolls': 'the list the table keeps, on its wrapper, of what it wrote there',
};

/** Names read until the next minor version that a surface no longer has, where the new one is more than `data-vera-` before the old. Refused when no package has it any more. */
const BEFORE = { 'data-separator': 'data-vera-divider', 'data-label': 'data-vera-cell-label', 'data-vera-badge-variant': 'data-vera-appearance' };
/** Whether `name` is the one before of a name the surface has. */
const isBefore = (name, listed) => listed.has(BEFORE[name] ?? name.replace(/^data-(?!vera-)/, 'data-vera-')) && !listed.has(name);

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
  return { names: new Set(text.match(/(?<![\w/-])data-[a-z]+(?:-[a-z]+)*/g)), values };
};

/** Everything a package's source has that a surface must say. */
const sourceOf = async (name) => {
  const dir = `packages/components/${name}`;
  /** `./kit` is a file written from the sheet, held to it by `scripts/component-kit-look.mjs --check`: no source of its own to read; `./behavior` is what `.` exports, and the setup of that file's tag. */
  const entries = Object.keys(manifestOf(dir).exports).filter((entry) => !entry.endsWith('.css') && entry !== './kit' && entry !== './behavior');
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

/** What a plain form's source has: its `./plain` entries, and the sheet the page links, whose names count where the surface has them (the tag's own marks are in it too). */
const plainSourceOf = async (name) => {
  const dir = `packages/components/${name}`;
  const entries = Object.keys(manifestOf(dir).exports).filter((entry) => entry.startsWith('./plain'));
  const files = entries.map((entry) => `${dir}/src/${entry.slice(2)}.ts`);
  const { outputFiles, metafile } = bundle(files);
  const code = outputFiles.map(({ text }) => text).join('\n');
  const css = `${dir}/src/css.ts`;
  const sheet = existsSync(ROOT + css) ? (await import(`data:text/javascript;base64,${Buffer.from(bundle([css]).outputFiles[0].text).toString('base64')}`)).layered : '';
  const { names, values } = reads(code);
  for (const [attribute, words] of reads(sheet).values) for (const word of words) add(values, attribute, word);
  /** What the code finds or writes: a part of the tag's alone is in the sheet too. */
  const parts = reads(code).values.get('data-vera-part') ?? new Set();
  values.delete('data-vera-part');
  names.delete('data-vera-part');
  const exported = Object.values(metafile.outputs).flatMap((output) => (output.entryPoint === undefined ? [] : output.exports.map((each) => `${entries[files.indexOf(output.entryPoint)]} ${each}`)));
  return { text: `${code}\n${sheet}`, names, sheet: reads(sheet).names, values, parts, exported };
};

/** Names in a plain form's code that no page writes or styles by, each with what it is. Refused when none has it any more. */
const OURS = {
  'data-vera-markdown': "on a copy's HTML, never on the page: the Markdown of the words in it",
  'data-date': "the day a cell of the calendar is", 'data-range': "the calendar's own", 'data-vera-calendar': "the calendar's mark",
  'data-format': "the tag's own name for data-vera-command", 'data-keep-open': "the tag's own name for data-vera-keep-open", 'data-index': "which one an option of the editor's / list is", 'data-language': "CodeMirror's", 'data-pm-slice': "ProseMirror's", 'data-vd-untrusted': "the directives' own mark",
  'data-vera-alert-entering': 'an alert on its way in', 'data-vera-alert-in': 'an alert that was here', 'data-vera-alert-leaving': 'an alert on its way out', 'data-vera-alert-measure': 'an alert being measured', 'data-vera-alert-word': 'the word we write of its severity',
  'data-vera-avatar-fallback': 'the initials we write', 'data-vera-locked': 'the page behind a dialog', 'data-vera-scrolled': 'that page, where it had a scrollbar', 'data-vera-otp-input-host': "the tag's own box, which the look leaves out",
  'data-vera-range-end': 'which end of a pair a slider is', 'data-vera-rating-stars': 'the stars we write', 'data-fill': 'how much of a star is full', 'data-vera-sortable': "the sortable hook's own list", 'data-vera-tag-input-part': 'a part we write in a tag input', 'data-vera-file-input-part': 'a part we write in the box of a file input', 'data-vera-mention-input-part': 'a part we write in the box of a mention input', 'data-vera-date-picker-part': 'a part of a date picker, ours or served', 'data-vera-time-picker-part': 'a part of a time picker, ours or served', 'data-vera-combobox-part': 'a part of a combobox, ours or served', 'data-vera-input-host': "an input's box, looked for around a combobox's", 'data-vera-input-box': "an input's box, looked for around a combobox's", 'data-placement': 'the side taken, written by the anchor hook on a list of ours',
  'data-vera-virtual-axis': 'which way a virtual list goes', 'data-vera-virtual-rows': 'the list of its rows', 'data-vera-gradient-editor-panel': 'the panel we write in the box of a gradient editor', 'data-away': 'on its bar while a stop is dragged off it', 'data-empty': 'on its dial while the angle is a word', 'data-vera-kept': 'a row kept for its focus',
};
/** Words and names a surface has that no code names as they are, each with why. */
const UNNAMED = {
  ...Object.fromEntries(['upload', 'upload-done', 'upload-failed', 'upload-cancel', 'upload-retry', 'suggest', 'suggest-count', 'suggest-more', 'suggest-empty', 'suggest-loading'].map((name) => [`data-vera-${name}-label`, "read by the entry of its name, on the box of './plain'"])),
  ...Object.fromEntries(['saturation', 'brightness', 'hue', 'alpha', 'pick'].map((part) => [`data-vera-${part}-text`, 'made of the name of the part it is said of'])),
  'data-vera-saving-label': 'made of the state it is said for', 'data-vera-saved-label': 'made of the state it is said for', 'data-vera-failed-label': 'made of the state it is said for', 'data-vera-placement="block-end"': 'where a menu opens with no word',
  'data-vera-placement-narrow="center"': 'any word that is no edge is centered', 'data-vera-shape="square"': 'the button has equal sides by any value', 'data-vera-status="online"': 'the dot as it is with any other word', 'aria-selected="false"': 'written as the text of a boolean', 'aria-expanded="true"': 'written as the text of a boolean',
};

/** Whose words are `Intl`'s, and in no code of ours. */
const INTL = ['data-vera-local-time', 'data-vera-format-number'];

/**
 * **A plain form's surface against its source, pure.** Its names are made of the tag's with `data-vera-` before them, so one is in the source where its own word is, quoted, or an `Intl` option's
 * name is, whose words are the platform's. `"false"` is off everywhere, the word that holds with none written is named by nobody, and the sheet has the tag's parts too.
 */
export const plainDrift = (surface, source) => {
  const camel = (name) => name.replace(/-(.)/g, (_, letter) => letter.toUpperCase());
  const names = new Set([...source.names].filter((name) => name !== 'data-vera' && OURS[name] === undefined));
  for (const { name } of surface.attributes) {
    const own = name.replace(/^data-vera-/, '');
    if (UNNAMED[name] !== undefined || new RegExp(`["'\`}]${own}["'\`]`).test(source.text)) names.add(name);
    if (new RegExp(`\\b${camel(own)}\\b`).test(source.text)) names.add(name);
  }
  const values = new Map([...source.values].map(([name, words]) => [name, new Set([...words].filter((word) => word !== 'false'))]));
  const intl = INTL.includes(surface.attributes[0].name);
  const stays = (name, word, text = '') => !intl && UNNAMED[`${name}="${word}"`] === undefined && !word.startsWith('(') && !new RegExp(`[Ww]ithout (?:it|one)[^.]*\\b${word}\\b`).test(text);
  const own = {
    ...surface,
    attributes: surface.attributes.map((each) => ({ ...each, values: each.values?.filter((word) => source.values.get(each.name)?.has(word) || stays(each.name, word, each.description)) })),
    states: surface.states.map((each) => ({ ...each, values: each.values.filter((word) => stays(each.attribute, word)) })),
  };
  return drift(own, { ...source, names, values });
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
  say('attribute in the source, not in the surface', missing(source.names, new Set([...listed, ...Object.keys(NOT_THEIRS)])).filter((name) => !isBefore(name, listed)));
  const has = (name) => (name.startsWith('data-') ? source.names.has(name) || source.sheet?.has(name) : new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(source.text));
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
  if (source.events !== undefined) both('event', surface.events.map(({ name }) => name), source.events);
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
const REFERS = ['for', 'popovertarget', 'commandfor', 'aria-controls', 'aria-labelledby', 'aria-describedby', 'data-vera-copy-from', 'data-vera-hover-card'];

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

test("PLANT: a plain form's surface is held both ways, by names made with data-vera- before them", () => {
  const source = { text: '"leaf-label" `${prefix}size` "wide"', names: new Set(['data-vera-plant', 'data-vera']), values: new Map([['data-vera-plant', new Set(['false'])]]), parts: new Set(), exported: ['./plain adopt'] };
  const surface = {
    description: 'A plant.', events: [], parts: [], states: [], tokens: [], functions: [{ entry: './plain', name: 'adopt' }],
    attributes: [{ name: 'data-vera-plant', description: '' }, { name: 'data-vera-leaf-label', description: '' }, { name: 'data-vera-size', values: ['wide', 'narrow'], description: 'Without it, narrow.' }],
  };
  assert.deepEqual(plainDrift(surface, source), [], 'CONTROL: the two agree');
  assert.deepEqual(
    plainDrift({ ...surface, attributes: [...surface.attributes, { name: 'data-vera-tall', values: ['very'], description: '' }] }, { ...source, names: new Set([...source.names, 'data-vera-new']), exported: ['./plain adopt', './plain grow'] }),
    ['data-vera-new: attribute in the source, not in the surface', 'data-vera-tall: attribute in the surface, not in the source', 'data-vera-tall="very": a word in the surface, not in the source', './plain grow: export in the source, not in the surface'],
  );
});

const sources = new Map();
for (const name of packages) sources.set(name, await sourceOf(name));

test('the corpus: every package with no element, by exact count, and each name left out of a surface is still in some source', () => {
  assert.equal(packages.length, 27, `packages with no element: ${packages.join(', ')}. A new one changes this count with it`);
  const left = new Set([...sources.values()].flatMap(({ names }) => [...names]));
  assert.deepEqual(Object.keys(NOT_THEIRS).filter((name) => !left.has(name)), [], 'in no source: take it off NOT_THEIRS');
  assert.deepEqual(Object.keys(BEFORE).filter((name) => !left.has(name)), [], 'in no source: take it off BEFORE');
});

test('CONTROL: the reader follows a shared helper, runs a sheet, and reads each entry', () => {
  assert.ok(sources.get('tooltip').names.has('data-vera-delay'), "hoverLayer's data-vera-delay is read for the tooltip");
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

const plain = components.filter((dir) => manifestOf(dir).exports?.['./plain'] !== undefined && manifestOf(dir).vera?.kind !== 'attribute').map((dir) => dir.slice('packages/components/'.length));

test('the corpus: every component with a plain form, by exact count, and each name of ours is still in some source', async () => {
  const left = new Set();
  for (const name of plain) for (const each of (await plainSourceOf(name)).names) left.add(each);
  assert.deepEqual(Object.keys(OURS).filter((name) => !left.has(name)), [], 'in no source: take it off OURS');
  assert.equal(plain.length, 39, `with ./plain: ${plain.join(', ')}. A new one changes this count with it`);
});

for (const name of plain)
  test(`${name}: its plain form's surface is what its source has, and says of each attribute what holds without it`, async () => {
    const surface = await valueOf(`packages/components/${name}`, name, 'surface.plain.ts');
    assert.ok(surface !== null, `packages/components/${name}/src/${name}/surface.plain.ts is missing`);
    assert.equal(surface.tag, undefined);
    const source = await plainSourceOf(name);
    assert.deepEqual(plainDrift(surface, source), []);
    assert.deepEqual(surface.events.filter(({ name: event }) => !source.text.includes(event)), [], 'an event no source fires');
    const [mark, ...others] = surface.attributes;
    assert.ok(mark.values !== undefined || mark.description.includes('It only has to be there'), `${mark.name}: its words, or that it only has to be there`);
    assert.deepEqual(others.filter(({ description }) => !/\bWithout (it|the mark)\b/.test(description)).map((each) => each.name), [], 'what holds without it');
    assert.deepEqual(others.filter(({ values, description }) => values === undefined && !/only has to be there|any text|a number|the id of|any \w+ |one Intl|a unit Intl|names? with|characters/i.test(description)).map((each) => each.name), [], 'what goes in it, with no list of words');
  });

/** What a page writes on its own element is its own name, or HTML's: another script of the page may have a `data-value` too. */
const foreign = (surface) => surface.attributes.map(({ name }) => name).filter((name) => name.startsWith('data-') && !name.startsWith('data-vera-'));
test("a plain form reads no data- attribute of the page's that has not our name in it", async () => {
  const found = [];
  let read = 0;
  for (const name of plain) {
    const surface = await valueOf(`packages/components/${name}`, name, 'surface.plain.ts');
    read += surface.attributes.length;
    found.push(...foreign(surface).map((each) => `${name}: ${each}`));
  }
  assert.ok(read > plain.length, `CONTROL: ${read} attributes read`);
  assert.deepEqual(found, [], 'name it data-vera-…');
  assert.deepEqual(foreign({ attributes: [{ name: 'data-vera-value' }, { name: 'data-value' }, { name: 'title' }] }), ['data-value'], 'PLANT');
});

/** A plain form's mark is its tag's name with `data-` before it, so a tool that knows one knows the other. Reads `custom-elements.json`: each tag's mark that is not there, first. */
const unmarked = (manifest) => {
  const tags = manifest.modules.flatMap(({ declarations = [] }) => declarations.map(({ tagName }) => tagName)).filter(Boolean);
  const first = manifest['vera-plain']?.components[0].attributes[0].name;
  return tags.length === 1 && first === `data-${tags[0]}` ? [] : [`${tags.join(', ') || 'no tag'}: ${first}`];
};
test("a plain form's mark is data- and its tag's name", () => {
  const manifest = (name) => JSON.parse(readFileSync(`${ROOT}packages/components/${name}/custom-elements.json`, 'utf8'));
  assert.deepEqual(plain.flatMap((name) => unmarked(manifest(name))), []);
  const planted = manifest('dialog');
  planted['vera-plain'].components[0].attributes[0].name = 'data-vera-window';
  assert.deepEqual(unmarked(planted), ['vera-dialog: data-vera-window'], 'PLANT: another name is named');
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
