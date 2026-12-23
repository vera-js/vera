/**
 * **A page with no rules of its own sees no difference by the layer.** Every component's demo, in each of its states, as it stands
 * and with its popups open (`/demo-markups`, read from the packages, so a new component is in it): every computed property of every
 * element, with each sheet as the document has it (`@layer vera{look}works`) and with the same text and no layer, look then
 * works, which is what a shadow root gets. A difference is a property that a rule of the look and a rule outside it both
 * set on one element, where weight or order used to decide and the layer now does.
 *
 * A third reading is of the texts as they stood before the layer (`fixtures/look-before-layer.json`, by the key each sheet has on
 * its root), so the split itself is shown to change nothing. It is for the landing alone: a later change to any sheet differs from it.
 *
 * All readings are of one DOM in one task: only the adopted sheets are swapped, so nothing a component does can come between.
 */
import { expect } from '@esm-bundle/chai';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { lists } from '../../packages/renderer/dist/development/vera-renderer-keyed.js';
import { slots } from '../../packages/renderer/dist/development/vera-renderer-slots.js';
import { styles } from '../../packages/styles/dist/development/vera-styles.js';
import { ON } from './engine.js';
import { frames } from './until.js';

/** Each sheet's text as it was written, since an engine does not give a rule back letter for letter. Before any component loads. */
const texts = new Map();
const { replaceSync } = CSSStyleSheet.prototype;
CSSStyleSheet.prototype.replaceSync = function (text) {
  texts.set(this, text);
  return replaceSync.call(this, text);
};
wire([renderer, lists, slots, styles]);
const demos = await (await fetch('/demo-markups')).json();

const OPENS = '@layer vera{';
/** A sheet of `adoptOwnSheet`'s as its two texts, or null for another's. No text of ours has a brace in a string. */
const halves = (sheet) => {
  const text = texts.get(sheet);
  if (!text?.startsWith(OPENS)) return null;
  let depth = 1;
  let at = OPENS.length;
  for (; depth > 0; at++) depth += text[at] === '{' ? 1 : text[at] === '}' ? -1 : 0;
  return [text.slice(OPENS.length, at - 1), text.slice(at)];
};
const made = new Map();
const sheetOf = (text) => {
  if (!made.has(text)) {
    const sheet = new CSSStyleSheet();
    replaceSync.call(sheet, text);
    made.set(text, sheet);
  }
  return made.get(text);
};

/** Without it a changed value would start a transition, and read as the old one. What it covers is read without it. */
const STILL = '*,::before,::after,::backdrop{transition:none!important;animation:none!important}';
const MOVES = /^(?:-webkit-)?(?:transition|animation)/;
const named = (node) => `<${node.localName}${[...node.attributes].filter(({ name }) => /^data-vera|^role$/.test(name)).map(({ name, value }) => ` ${name}="${value}"`).join('')}>`;

/** Every computed value of every element under the body, and of each pseudo-element it draws, by `node pseudo property`. */
const readAll = (sheets) => {
  const out = [];
  for (const still of [true, false]) {
    document.adoptedStyleSheets = still ? [...sheets, sheetOf(STILL)] : sheets;
    for (const node of document.querySelectorAll('body, body *'))
      for (const pseudo of [null, '::before', '::after', '::backdrop', '::placeholder']) {
        if (pseudo === '::placeholder' && !node.placeholder) continue;
        if (pseudo === '::backdrop' && !node.matches('dialog[open], :popover-open')) continue;
        const style = getComputedStyle(node, pseudo);
        if ((pseudo === '::before' || pseudo === '::after') && (style.content === 'none' || style.content === 'normal')) {
          if (still) out.push([node, pseudo, 'content', style.content]);
          continue;
        }
        for (const property of style) if (MOVES.test(property) !== still) out.push([node, pseudo, property, style.getPropertyValue(property)]);
      }
  }
  return out;
};
/** What `instead` changes, given each own sheet's two texts. */
const differences = (instead) => {
  const now = [...document.adoptedStyleSheets];
  const swapped = now.map((sheet) => (halves(sheet) === null ? sheet : sheetOf(instead(...halves(sheet), sheet))));
  try {
    const [layered, flat] = [readAll(now), readAll(swapped)];
    /** A pseudo-element drawn in one reading alone moves the rest: named by the first that differs. */
    if (layered.length !== flat.length) {
      const [longer, shorter] = layered.length > flat.length ? [layered, flat] : [flat, layered];
      const [node, pseudo] = longer.find(([node, pseudo, property], i) => node !== shorter[i]?.[0] || pseudo !== shorter[i][1] || property !== shorter[i][2]);
      return { read: layered.length, wrong: [`${named(node)}${pseudo ?? ''} is drawn in one reading alone`] };
    }
    const wrong = layered.flatMap(([node, pseudo, property, value], i) => (value === flat[i][3] ? [] : [`${named(node)}${pseudo ?? ''} ${property}: ${flat[i][3]} -> ${value}`]));
    return { read: layered.length, wrong: [...new Set(wrong)] };
  } finally {
    document.adoptedStyleSheets = now;
  }
};
const unlayered = (look, works) => look + works;
const recorded = await (await fetch('/tests/browser/fixtures/look-before-layer.json')).json();
/** Meant: a listbox's own height and this one tied, and the sheet adopted last won, so it depended on what the page had drawn before. */
const before = recorded['_$veraFileBrowser$'];
recorded['_$veraFileBrowser$'] = before.replace(';max-block-size:70vh}', '}');
const asBefore = (look, works, sheet) => {
  const key = Object.keys(document).find((each) => document[each] === sheet);
  if (recorded[key] === undefined) throw new Error(`no recorded text for ${key}`);
  return recorded[key];
};

let box;
afterEach(() => box?.remove());
const show = async (markup) => {
  box?.remove();
  box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = markup;
  flush();
  await frames(2);
  flush();
};
/** Every popup and dialog in the box that is closed; one that cannot be opened (its page has none to anchor to) stays. */
const open = async () => {
  let opened = 0;
  for (const node of box.querySelectorAll('[popover], dialog:not([open])')) {
    try {
      if (node.localName === 'dialog') node.show();
      else node.showPopover();
      opened++;
    } catch {
      /* open already, or refused */
    }
  }
  if (opened > 0) await frames(2);
  return opened;
};

it('CONTROL: a difference is seen: what works put before the look shows a hidden chip', async () => {
  await import('/packages/components/chip/dist/development/vera-chip.js');
  await show('<span data-vera-chip hidden>a</span>');
  expect(differences(unlayered).wrong, `${ON}: as it ships`).to.deep.equal([]);
  expect(differences(asBefore).wrong, `${ON}: as it was`).to.deep.equal([]);
  expect(recorded['_$veraFileBrowser$'] === before, 'the one change meant is made').to.equal(false);
  const { wrong } = differences((look, works) => works + look);
  expect(wrong.some((each) => each.includes(' display: inline-flex -> none')), `${ON}: ${wrong.slice(0, 5).join('\n')}`).to.equal(true);
});

for (const { name, modules, wires, states } of demos) {
  it(`${name}: its demo is drawn the same with the layer and without`, async function () {
    this.timeout(60000);
    for (const wired of wires) wire([(await import(`/${wired.from}`))[wired.name]]);
    for (const module of modules) await import(`/${module}`);
    expect(states.length, 'CONTROL: it has a state').to.be.above(0);
    const wrong = [];
    const compare = (state) => {
      for (const [than, instead] of [['no layer', unlayered], ['before', asBefore]]) {
        const read = differences(instead);
        expect(read.read, 'CONTROL: values were read').to.be.above(500);
        wrong.push(...read.wrong.map((each) => `${state}, ${than}: ${each}`));
      }
    };
    for (const [i, markup] of states.entries()) {
      await show(markup);
      compare(`state ${i}`);
      if ((await open()) > 0) compare(`state ${i}, open`);
    }
    expect(wrong.length, `${ON}:\n${wrong.slice(0, 20).join('\n')}`).to.equal(0);
  });
}

it('CONTROL: the sheets of nearly every component were read', () => {
  /** The few that are missing adopt theirs for something no demo does at load, or have none. */
  expect(document.adoptedStyleSheets.filter((sheet) => halves(sheet) !== null).length, ON).to.be.at.least(70);
});
