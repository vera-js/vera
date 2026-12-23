/**
 * **A component's sheet in `@layer vera`, its `!important` rules alone outside it** (`adoptOwnSheet`), read from computed style in
 * the engines. In a document an app's own rule wins over ours, over the look and over what a component works by: one with no layer,
 * whatever its weight, and one in a layer named after `vera` (a framework's utilities, once the page states the order). A shadow
 * root has no layer, so there a rule of no weight that comes first loses, as before. tests/component-look-layer.test.mjs reads which rule
 * stands where; look-layer-demos.test.js that a page with no rules of its own sees no difference, and look-layer-app-css.test.js is
 * Tailwind's own CSS on our components.
 *
 * Each page is an iframe of its own, since an order of layers, once stated, cannot be taken back; an attribute package adopts
 * its sheet into any document it is handed.
 */
import { expect } from '@esm-bundle/chai';
import { define, effect, flush, html, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { adoptOwnSheet } from '../../packages/components-utils/dist/development/vera-components-utils.js';
import { adopt as badge } from '../../packages/components/badge/dist/development/vera-badge.js';
import { adopt as chip } from '../../packages/components/chip/dist/development/vera-chip.js';
import { adopt as table } from '../../packages/components/table/dist/development/vera-table.js';
import { adopt as textarea } from '../../packages/components/textarea/dist/development/vera-textarea.js';
import { ON } from './engine.js';
import { frames } from './until.js';

wire([renderer]);

const ORDER = '@layer theme, base, vera, components, utilities;';
const BASE = 'rgb(0, 120, 0)';
const UTILITY = 'rgb(90, 0, 90)';
const PAGE = 'rgb(0, 0, 200)';
const LOOK = 'rgb(200, 0, 0)';
/** Tailwind 4's shape: its layers' names, a rule of its reset, and utilities. */
const TAILWIND = `@layer theme, base, components, utilities; @layer base { span { color: ${BASE}; } } @layer utilities { .u { color: ${UTILITY}; } .both { resize: both; } .flex { display: flex; } }`;

const made = [];
afterEach(() => {
  for (const node of made.splice(0)) node.remove();
});
/** A page of its own with `css` as its first sheet. */
const page = async (css, body) => {
  const frame = document.createElement('iframe');
  frame.srcdoc = `<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`;
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  made.push(document.body.appendChild(frame));
  await loaded;
  return frame.contentDocument;
};
const style = (node) => node.ownerDocument.defaultView.getComputedStyle(node);

it('a class of a layer after vera wins over the look, and the look over the reset, once the order is stated', async () => {
  const body = '<span id="none">a</span><span id="own" data-vera-badge="danger">b</span><span id="util" class="u" data-vera-badge="danger">c</span>';
  const read = async (css) => {
    const doc = await page(css, body);
    badge(doc);
    return ['none', 'own', 'util'].map((id) => style(doc.getElementById(id)).color);
  };
  const [none, own, util] = await read(ORDER + TAILWIND);
  expect([none, util], ON).to.deep.equal([BASE, UTILITY]);
  expect([BASE, UTILITY], `${ON}: the look's own color, over the reset's`).to.not.include(own);
  /** CONTROL: `vera` is then named by our sheet alone, after the page's, and comes last. */
  expect(await read(TAILWIND), `${ON}: CONTROL, no order stated`).to.deep.equal([BASE, own, own]);
});

it("a rule of the page's with no layer and no weight wins over the look in a document; in a shadow root, which has no layer, it does not", async () => {
  const doc = await page(`:where(.mine) { color: ${PAGE}; }`, '<span class="mine" data-vera-badge="danger">a</span><span data-vera-badge="danger">b</span><div></div>');
  badge(doc);
  const [mine, own] = doc.querySelectorAll('span');
  expect(style(mine).color, ON).to.equal(PAGE);
  expect(style(own).color, `${ON}: CONTROL, the look is there`).to.not.equal(PAGE);
  const root = doc.querySelector('div').attachShadow({ mode: 'open' });
  root.innerHTML = `<style>:where(.mine) { color: ${PAGE}; } .heavy { color: ${PAGE}; }</style><span class="mine" data-vera-badge="danger">a</span><span class="heavy" data-vera-badge="danger">b</span>`;
  badge(root);
  const [inside, heavy] = root.querySelectorAll('span');
  expect([style(inside).color, style(heavy).color], `${ON}: a shadow root, as before`).to.deep.equal([style(own).color, PAGE]);
});

it("a table's spacing, set by the page with no layer and no weight, is the page's in a document; a badge's edge in a shadow root stays ours (CONTROL)", async () => {
  const css = ':where([data-vera-table]) { border-spacing: 5px; } :where([data-vera-badge]) { border-top-width: 5px; }';
  const body = '<table data-vera-table><tbody><tr><td>1</td></tr></tbody></table><span data-vera-badge>a</span>';
  const doc = await page(css, `${body}<div></div>`);
  const root = doc.querySelector('div').attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${css}</style>${body}`;
  const read = (at) => {
    table(at);
    badge(at);
    return [parseFloat(style(at.querySelector('table')).borderSpacing), parseFloat(style(at.querySelector('span')).borderTopWidth)];
  };
  expect(read(doc), `${ON}: in a document`).to.deep.equal([5, 5]);
  /** Table has a layer of its own in a shadow root as well, so there too any rule of the root's wins. */
  expect(read(root), `${ON}: in a shadow root`).to.deep.equal([5, 1]);
});

it('a utility after vera changes what a component works by too: a field that grows takes a handle, a hidden chip is shown (CONTROL: no order stated, ours stay)', async () => {
  const body = '<textarea class="both" data-vera-textarea data-vera-autosize></textarea><textarea class="both" data-vera-textarea></textarea><span class="flex" data-vera-chip hidden>a</span><span class="flex" data-vera-chip>b</span>';
  const read = async (css) => {
    const doc = await page(css, body);
    textarea(doc);
    chip(doc);
    return [...[...doc.querySelectorAll('textarea')].map((each) => style(each).resize), ...[...doc.querySelectorAll('span')].map((each) => style(each).display)];
  };
  expect(await read(ORDER + TAILWIND), ON).to.deep.equal(['both', 'both', 'flex', 'flex']);
  expect(await read(TAILWIND), `${ON}: CONTROL`).to.deep.equal(['none', 'vertical', 'none', 'inline-flex']);
});

it('in a shadow root what works comes after the look, so a hidden chip is hidden there too', () => {
  const box = document.body.appendChild(document.createElement('div'));
  made.push(box);
  const root = box.attachShadow({ mode: 'open' });
  root.innerHTML = '<span data-vera-chip hidden>a</span><span data-vera-chip>b</span>';
  chip(root);
  expect([...root.querySelectorAll('span')].map((each) => style(each).display), ON).to.deep.equal(['none', 'inline-flex']);
});

it('moved in one step from a document into a shadow root and back, a component has the text of the root it is in', async () => {
  define({ tag: 'x-look-layer' }, (host) => {
    effect(() => adoptOwnSheet(host, '_$testLookLayer$', `:where(x-look-layer b){color:${LOOK};padding-top:11px}`, ':where(x-look-layer b){padding-left:7px!important}'), { timing: 'layout' });
    return () => html`<b>1</b>`;
  });
  const PLAIN = `:where(b) { color: ${PAGE}; padding: 3px; }`;
  const sheet = document.createElement('style');
  sheet.textContent = PLAIN;
  document.head.append(sheet);
  const [light, dark] = [document.createElement('div'), document.createElement('div')];
  document.body.append(light, dark);
  made.push(sheet, light, dark);
  const root = dark.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${PLAIN}</style>`;
  const host = light.appendChild(document.createElement('x-look-layer'));
  flush();
  await frames(2);
  const read = () => ['color', 'paddingTop', 'paddingLeft'].map((property) => style(host.querySelector('b'))[property]);
  /** The page's `:where()` comes first: it wins over a layer, and loses to a rule beside it and to an `!important` one in either. */
  const before = document.adoptedStyleSheets.length;
  expect(read(), `${ON}: in the document`).to.deep.equal([PAGE, '3px', '7px']);
  root.append(host);
  expect(read(), `${ON}: in the shadow root`).to.deep.equal([LOOK, '11px', '7px']);
  light.append(host);
  expect(read(), `${ON}: and back`).to.deep.equal([PAGE, '3px', '7px']);
  root.append(host);
  light.append(host);
  expect([document.adoptedStyleSheets.length - before, root.adoptedStyleSheets.length], `${ON}: adopted once in each`).to.deep.equal([0, 1]);
});
