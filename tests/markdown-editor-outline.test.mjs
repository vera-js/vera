/**
 * **The outline of a Markdown text** (`./outline`), from source: which lines are headings, held against the editor's own parser over random texts; a section's move past
 * its neighbor; and, in jsdom, the list in the page's nav. Scrolling and a real press are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

const SOURCES = { '@verajs/components-utils': 'components-utils', '@verajs/field-editor': 'field-editor', '@verajs/shared-utils': 'shared-utils' };
registerHooks({
  resolve: (specifier, context, next) => {
    if (Object.hasOwn(SOURCES, specifier)) return next(new URL(`../packages/${SOURCES[specifier]}/src/index.ts`, import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;
const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const SRC = new URL('../packages/components/markdown-editor/src/', import.meta.url);
const { headingsOf, movedSection } = await import(new URL('outline/headings.ts', SRC).href);
const { outline } = await import(new URL('outline/outline.ts', SRC).href);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { markdownLanguage } = await import('@codemirror/lang-markdown');

const said = (text) => headingsOf(text).map(({ level, text: words }) => `${level} ${words}`);

test('headings: by signs and by the line under them, in a quote and a list; none in code or front matter', () => {
  for (const [text, headings] of [
    ['# One\n\nwords\n\n## Two ##\n#no\n### ', ['1 One', '2 Two', '3 ']],
    ['One\n===\n\nTwo\nmore\n---\n\n---\n', ['1 One', '2 more']],
    ['> # In a quote\n\n- # In a list\n  - ## deeper', ['1 In a quote', '1 In a list', '2 deeper']],
    ['```\n# no\n```\n# yes\n~~~\n## no', ['1 yes']],
    ['---\ntitle: x\n# no\n---\n# yes', ['1 yes']],
    ['    # code\n\n   # yes', ['1 yes']],
    ['# A **bold** `co*de` [link](/x "t") ![pic](p.png) 5\\*5 C#', ['1 A bold co*de link pic 5*5 C#']],
    ['', []],
  ])
    assert.deepEqual(said(text), headings, JSON.stringify(text));
});

/** `|` stands for the caret. */
const move = (text, up) => {
  const at = text.indexOf('|');
  const clean = text.replace('|', '');
  const change = movedSection({ text: clean, from: at, to: at }, up);
  if (change === null) return null;
  const out = clean.slice(0, change.from) + change.insert + clean.slice(change.to);
  return `${out.slice(0, change.select[0])}|${out.slice(change.select[0])}`;
};

test('a section goes past its neighbor with all that is under it, the caret on the same letter, and only among its own', () => {
  for (const [before, up, after] of [
    ['# a\n\n## b\n\nx\n\n## c\n\ny|\n\n### d\n\nz\n', true, '# a\n\n## c\n\ny|\n\n### d\n\nz\n\n## b\n\nx\n'],
    ['# a\n\n## b\n\nx|\n\n## c\n\ny\n\n### d\n\nz\n', false, '# a\n\n## c\n\ny\n\n### d\n\nz\n\n## b\n\nx|\n'],
    ['# a|\n## b\n# c', false, '# c\n# a|\n## b'],
    ['# a\n## b|\n# c\n## d', false, null],
    ['# a\n## b|', true, null],
    ['w|ords\n# a\n# b', false, null],
    ['# a\n\n> # q|\n\n# b', false, '# b\n\n# a\n\n> # q|'],
    ['One\n===\nx\nTwo|\n===\ny', true, 'Two|\n===\ny\n\nOne\n===\nx'],
    ['w\n\n# a\nx\n\nTwo|\n===\ny', true, 'w\n\nTwo|\n===\ny\n\n# a\nx'],
    ['# a\n\n# b|\n\n```\nopen', true, null],
  ])
    assert.equal(move(before, up), after, JSON.stringify([before, up]));
});

/** Seeded, so a red one can be run again. */
const random = (seed) => () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff), seed / 2147483648);
const PIECES = ['# a', '## b', '### c ##', 'words', 'Title\n===', 'Title\n---', '', '', '- item', '> quote', '> ## in it', '```\n# no\n```', '#no', '---', '1. one', '* * *', '**b** x'];
/** Not from a divider on: with a heading under it that is front matter to us, which the parser does not know. */
const textOf = (next) => Array.from({ length: 2 + Math.floor(next() * 10) }, () => PIECES[Math.floor(next() * PIECES.length)]).join('\n').replace(/^(?=---)/, '\n');

test('over random texts the headings are the parser\'s, and a move keeps every line and comes back', () => {
  let [headings, moves] = [0, 0];
  for (const seed of extendSeeds(Array.from({ length: 1500 }, (_, i) => i + 1))) {
    const text = textOf(random(seed));
    const theirs = [];
    markdownLanguage.parser.parse(text).iterate({
      enter: ({ name, from, to }) => {
        const level = /^(?:ATX|Setext)Heading(\d)$/.exec(name)?.[1];
        /** One of several lines is told by its last. */
        if (level !== undefined) theirs.push(`${level} ${text.slice(0, name.startsWith('S') ? text.lastIndexOf('\n', to - 1) : from).split('\n').length}`);
      },
    });
    const ours = headingsOf(text);
    assert.deepEqual(ours.map(({ at, level }) => `${level} ${text.slice(0, at).split('\n').length}`), theirs, `seed ${seed}: ${JSON.stringify(text)}`);
    headings += ours.length;
    for (const { at } of ours.filter(({ isTop }) => isTop)) {
      const change = movedSection({ text, from: at, to: at }, false);
      if (change === null) continue;
      moves++;
      const now = text.slice(0, change.from) + change.insert + text.slice(change.to);
      const linesOf = (all) => all.split('\n').filter((line) => line.trim() !== '').sort().join('\n');
      assert.equal(linesOf(now), linesOf(text), `seed ${seed}: every line is there once: ${JSON.stringify([text, now])}`);
      assert.deepEqual(said(now).sort(), said(text).sort(), `seed ${seed}: the headings are the same: ${JSON.stringify([text, now])}`);
      const back = movedSection({ text: now, from: change.select[0], to: change.select[0] }, true);
      assert.notEqual(back, null, `seed ${seed}: back`);
      const again = now.slice(0, back.from) + back.insert + now.slice(back.to);
      assert.equal(again.replace(/\n+/g, '\n'), text.replace(/\n+/g, '\n'), `seed ${seed}: as it was`);
    }
  }
  assert.ok(headings > 1000 && moves > 300, `CONTROL: ${headings} headings and ${moves} moves`);
});

const frames = async () => {
  for (let i = 0; i < 2; i++) await new Promise((resolve) => win.requestAnimationFrame(resolve));
};

test('in the nav: nested by level, the one the caret is under marked, a press goes there, and the nav is given back', async () => {
  const nav = win.document.body.appendChild(win.document.createElement('nav'));
  nav.innerHTML = '<h2>Contents</h2>';
  const host = win.document.body.appendChild(win.document.createElement('div'));
  const field = host.appendChild(win.document.createElement('textarea'));
  field.value = '# One\n\nx\n\n### Three\n\n# \n';
  const no = () => false;
  const plugin = outline(nav);
  const live = createLive({ field, label: 'Text', symbols: 'caret', rules: null, onKeyDown: no, onPaste: no, onDrop: no, onMove: no, extensions: await plugin.extensions() });
  host.append(live.view.dom);
  const items = () => [...nav.querySelectorAll('[data-vera-part="outline-item"]')];
  const now = () => nav.querySelector('[aria-current="location"]')?.textContent ?? null;
  assert.deepEqual(items().map((item) => [item.textContent, item.getAttribute('data-level')]), [['One', '1'], ['Three', '3'], ['Empty heading', '1']]);
  assert.ok(items()[0].parentElement.contains(items()[1]), 'the third level is in the first one\'s');
  live.view.dispatch({ selection: { anchor: 0 } });
  assert.equal(now(), 'One', 'on its own line');
  live.view.dispatch({ selection: { anchor: 9 } });
  assert.equal(now(), 'One');
  items()[1].click();
  assert.deepEqual([now(), live.state.from, live.view.hasFocus], ['Three', field.value.indexOf('###'), true]);
  const [first] = items();
  live.view.dispatch({ changes: { from: 7, insert: 'yy' } });
  await frames();
  assert.equal(items()[0], first, 'a letter in a paragraph writes nothing');
  live.view.dispatch({ changes: { from: 2, to: 5, insert: 'Two' } });
  await frames();
  assert.deepEqual([items()[0].textContent, now()], ['Two', 'Three']);
  live.release();
  assert.equal(nav.outerHTML, '<nav><h2>Contents</h2></nav>');
  host.remove();
  nav.remove();
});
