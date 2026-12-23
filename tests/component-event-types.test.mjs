/**
 * **Every event a component sends is typed, and no two packages claim one name.** A package merges its events into the
 * DOM library's `GlobalEventHandlersEventMap`, so `addEventListener('tabchange', (e) => e.detail)` compiles. Those names
 * are global: two packages that declare one name with different details do not compile together, and under `skipLibCheck`
 * (most apps, and this repo's own config) nobody is told; one detail wins in silence. So one owner a name, held here.
 *
 * A name two packages send, a native one, or one an app may well use itself (`create`) is declared on its element as the
 * type-only `'~events'`, which claims nothing (packages/jsx/README.md).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import { posix } from '../scripts/fs-path.mjs';
import { withoutComments } from './source-comments.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = globSync('packages/{components/*,hooks/*,hooks,motion,directives,components-utils}/src/**/*.ts', { cwd: root })
  .map(posix)
  .filter((file) => !/(?:demo|surface|\.d)\.ts$/.test(file))
  .sort();
const sources = files.map((file) => ({ file, text: readFileSync(new URL(`../${file}`, import.meta.url), 'utf8') }));

/** The package a file is in: `packages/components/tabs/src/register.ts` is `components/tabs`. */
const owner = (file) => file.slice('packages/'.length, file.indexOf('/src/'));

/** The names in each `interface GlobalEventHandlersEventMap { … }` and each `'~events'?: { … }` of a source. */
const declared = (text) => {
  const names = (pattern) => [...text.matchAll(pattern)].flatMap(([, body]) => [...body.matchAll(/(?:^|[;{\s])([a-z]+): CustomEvent</g)].map(([, name]) => name));
  return { global: names(/interface GlobalEventHandlersEventMap \{([^}]*)\}/g), own: names(/'~events'\?: \{((?:[^{}]|\{[^{}]*\})*)\}/g) };
};

/** The names a source sends, where the name is written at the send: a `CustomEvent`, or a local `fire(…)` or `send(…)` that makes one. */
const sent = (text, file) =>
  [...withoutComments(text, file).matchAll(/(?:\bCustomEvent\)?(?:<\w+>)?|\b(?:fire|send))\((?:table, )?'([a-z]+)'/g)].map(([, name]) => name);

/** Every name more than one package claims, as `name: owner, owner`. Two entries of one package may both type a name: they compile together, so the compiler holds them to one detail. */
const clashes = (all) => {
  const owners = new Map();
  for (const { file, text } of all) for (const name of declared(text).global) owners.set(name, (owners.get(name) ?? new Set()).add(owner(file)));
  return [...owners].filter(([, by]) => by.size > 1).map(([name, by]) => `${name}: ${[...by].join(', ')}`);
};

/** Every name sent that its own package declares nowhere, as `owner: name`. */
const untyped = (all) => {
  const types = new Map();
  for (const { file, text } of all) {
    const { global, own } = declared(text);
    types.set(owner(file), new Set([...(types.get(owner(file)) ?? []), ...global, ...own]));
  }
  return [...new Set(all.flatMap(({ file, text }) => sent(text, file).filter((name) => !types.get(owner(file)).has(name)).map((name) => `${owner(file)}: ${name}`)))].sort();
};

test('no two packages claim one event name', () => {
  assert.deepEqual(clashes(sources), []);
  /** The scan reads them all: a reader that found none would find no clash either. */
  assert.equal(sources.reduce((sum, { text }) => sum + declared(text).global.length, 0), GLOBAL);
});

/** Motion types its own through a namespace, `vd:motion:active`. The scan above reads plain names, so the two sets are kept apart by the colon. */
test('motion\'s event names are apart from every component\'s by their namespace', () => {
  const motion = sources.find(({ file }) => file === 'packages/motion/src/events.ts').text;
  const [, namespace] = /const NAMESPACE = '([^']+)'/.exec(motion);
  assert.ok(namespace.includes(':'), namespace);
  /** Every member of every map is one the scan can read: none is quoted, computed or hyphened past it. */
  for (const { file, text } of sources)
    for (const [, body] of text.matchAll(/interface GlobalEventHandlersEventMap \{([^}]*)\}/g))
      assert.equal(body.split(';').filter((line) => line.trim() !== '').length, [...body.matchAll(/^\s*[a-z]+: CustomEvent</gm)].length, file);
});

test('a planted second owner of tabchange is named', () => {
  const planted = { file: 'packages/components/planted/src/register.ts', text: 'interface GlobalEventHandlersEventMap {\n  tabchange: CustomEvent<{ index: number }>;\n}' };
  assert.deepEqual(clashes([...sources, planted]), ['tabchange: components/tabs, components/planted']);
});

test('every event a component sends has its detail typed', () => {
  assert.deepEqual(untyped(sources), []);
  assert.equal(new Set(sources.flatMap(({ file, text }) => sent(text, file).map((name) => `${owner(file)}: ${name}`))).size, SENT);
});

test('a planted event with no type is named, and one with a type of its own is not', () => {
  const text = "host.dispatchEvent(new win.CustomEvent('plantedchange', { bubbles: true }));";
  const file = 'packages/components/planted/src/element.ts';
  assert.deepEqual(untyped([...sources, { file, text }]), ['components/planted: plantedchange']);
  assert.deepEqual(untyped([...sources, { file, text: `${text}\nreadonly '~events'?: { plantedchange: CustomEvent<null> };` }]), []);
});

test('every typed name is sent: a declaration left behind by a removed event is named', () => {
  const by = new Map();
  for (const { file, text } of sources) by.set(owner(file), new Set([...(by.get(owner(file)) ?? []), ...sent(text, file)]));
  const stale = sources.flatMap(({ file, text }) => {
    const { global, own } = declared(text);
    return [...global, ...own].filter((name) => !by.get(owner(file)).has(name)).map((name) => `${relative('packages', file)}: ${name}`);
  });
  assert.deepEqual(stale, []);
});

/** Exact, so an event added, removed or missed by the scan is seen: names in the global map, and names sent. */
const GLOBAL = 87;
const SENT = 91;
