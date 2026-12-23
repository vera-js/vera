/**
 * **A page with no rules of its own sees no difference by the layer.** Every component's demo, in each of its states, as it stands
 * and with its popups open (`/demo-markups`, read from the packages, so a new component is in it): every computed property of every
 * element, with each sheet as the document has it (`@layer vera{…}`, its `!important` rules out of it) and with the same text and
 * no layer, which is what a shadow root gets.
 *
 * A third reading is of the texts as they stood before the layer (`fixtures/look-before-layer.json`, by the key each sheet has on
 * its root), so the order of the rules in each sheet is shown to change nothing; it is made in a shadow root too. It is for the
 * landing alone: a later change to any sheet differs from it.
 *
 * **And a page's reset in a layer named before `vera`** takes no margin, padding or box sizing that a sheet of ours gives.
 *
 * All readings of a state are of one DOM in one task: only the sheets are swapped, so nothing a component does can come between.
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
/** A document's sheet of `adoptOwnSheet`'s as its two texts, in the layer and out of it, or null for another's. No text of ours has a brace in a string. */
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
/**
 * Firefox 159 keeps the computed style of a popup that stands at a fallback of its place: one focused at its opening has no outline, and a sheet put in changes
 * nothing on it, until much else changes. So there the marked popups have no fallback, in every reading alike.
 */
const HELD = ON.startsWith('Firefox') ? '[data-vera-crossed]{position-try-fallbacks:none!important}' : '';
const MOVES = /^(?:-webkit-)?(?:transition|animation)/;
const named = (node) => `<${node.localName}${[...node.attributes].filter(({ name }) => /^data-vera|^role$/.test(name)).map(({ name, value }) => ` ${name}="${value}"`).join('')}>`;

/** Every computed value of every element in a root, and of each pseudo-element it draws, by `node pseudo property`. */
const readAll = (root, sheets) => {
  const out = [];
  for (const still of [true, false]) {
    root.adoptedStyleSheets = still ? [...sheets, sheetOf(STILL)] : sheets;
    for (const node of root.querySelectorAll(root === document ? 'body, body *' : '*'))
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
/** What a root's sheets, each as `instead` gives it (null: as it is), change. */
const differences = (root, instead) => {
  const now = [...root.adoptedStyleSheets];
  const swapped = now.map((sheet) => {
    const text = instead(sheet, root);
    return text === null ? sheet : sheetOf(text);
  });
  try {
    const [ships, other] = [readAll(root, now), readAll(root, swapped)];
    /** A pseudo-element drawn in one reading alone moves the rest: named by the first that differs. */
    if (ships.length !== other.length) {
      const [longer, shorter] = ships.length > other.length ? [ships, other] : [other, ships];
      const [node, pseudo] = longer.find(([node, pseudo, property], i) => node !== shorter[i]?.[0] || pseudo !== shorter[i][1] || property !== shorter[i][2]);
      return { read: ships.length, wrong: [`${named(node)}${pseudo ?? ''} is drawn in one reading alone`] };
    }
    const wrong = ships.flatMap(([node, pseudo, property, value], i) => (value === other[i][3] ? [] : [`${named(node)}${pseudo ?? ''} ${property}: ${other[i][3]} -> ${value}`]));
    return { read: ships.length, wrong: [...new Set(wrong)] };
  } finally {
    root.adoptedStyleSheets = now;
  }
};
const unlayered = (sheet) => halves(sheet)?.join('') ?? null;
const recorded = await (await fetch('/tests/browser/fixtures/look-before-layer.json')).json();
/** A sheet's key on its root, the one its text is recorded by; null for another's. */
const asBefore = (sheet, root) => {
  const key = Object.keys(root).find((each) => root[each] === sheet);
  if (key === undefined && (root !== document || halves(sheet) === null)) return null;
  if (recorded[key] === undefined) throw new Error(`no recorded text for ${key}`);
  return recorded[key];
};

const RULES = '*{margin:0;padding:0;box-sizing:border-box}';
const RESETS = [`@layer reset, vera;@layer reset{${RULES}}`, `@layer reset{${RULES}}`];
const TAKEN = ['box-sizing', ...['margin', 'padding'].flatMap((box) => ['top', 'right', 'bottom', 'left'].map((side) => `${box}-${side}`))];
/** An engine's own margin is in `em`, and its padding of a control goes with the control's own look: so a size or an `appearance` of ours does not read as a margin of ours. */
const PINNED = '*{font-size:16px!important;line-height:16px!important;appearance:none!important;transition:none!important;animation:none!important}';
/**
 * What the page's `css`, first in its head, takes of the values our sheets give. An element's own margin that no sheet of ours sets
 * (a heading the author wrote) is the page's to reset. Read with no box, so a value is what the cascade gave and not a length in use.
 */
const taken = (css) => {
  const now = [...document.adoptedStyleSheets];
  const read = (sheets) => {
    /** Shown while the sheets change and hidden to be read: WebKit 27 gives what is under a hidden box its styles from before the change, a frame later too. */
    box.style.display = '';
    document.adoptedStyleSheets = [...sheets, sheetOf(PINNED)];
    void getComputedStyle(box.lastElementChild ?? box).color;
    box.style.display = 'none';
    return [...box.querySelectorAll('*')].flatMap((node) => {
      const style = getComputedStyle(node);
      return TAKEN.map((property) => [node, property, style.getPropertyValue(property)]);
    });
  };
  const reset = document.createElement('style');
  reset.textContent = css;
  try {
    const [ours, none] = [read(now), read(now.filter((sheet) => halves(sheet) === null))];
    document.head.prepend(reset);
    const after = read(now);
    return ours.flatMap(([node, property, value], i) => (value === none[i][2] || value === after[i][2] ? [] : [`${named(node)} ${property}: ${value} -> ${after[i][2]}`]));
  } finally {
    reset.remove();
    box.style.display = '';
    document.adoptedStyleSheets = now;
  }
};

let box;
/** How many sheets the shadow roots of all the states had. */
let shadows = 0;
afterEach(() => box?.remove());
/** The markup in the page, or in a shadow root, where a package with no element of its own is asked to adopt its sheet. Gives the root. */
const show = async (markup, adopts = null) => {
  box?.remove();
  box = document.body.appendChild(document.createElement('div'));
  const root = adopts === null ? document : box.attachShadow({ mode: 'open' });
  for (const adopt of adopts ?? []) adopt(root);
  if (!root.adoptedStyleSheets.includes(sheetOf(HELD))) root.adoptedStyleSheets.push(sheetOf(HELD));
  (adopts === null ? box : root).innerHTML = markup;
  flush();
  await frames(2);
  flush();
  return root;
};
/** Opens every popup and dialog of the state that is closed; one that cannot be opened (its page has none to anchor to) stays. */
const open = async (root) => {
  let opened = 0;
  for (const node of (root === document ? box : root).querySelectorAll('[popover], dialog:not([open])')) {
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

it('CONTROL: a difference is seen: the rule that hides put before the look shows a hidden chip, and a reset in no layer takes its padding', async () => {
  const { adopt } = await import('/packages/components/chip/dist/development/vera-chip.js');
  const HIDES = /:where\(\[data-vera-chip\]\[hidden\][^{]*\{display:none\}/;
  const first = (sheet) => {
    const text = texts.get(sheet);
    const rule = HIDES.exec(text ?? '')?.[0];
    return rule === undefined ? null : rule + (unlayered(sheet) ?? text).replace(rule, '');
  };
  for (const adopts of [null, [adopt]]) {
    const root = await show('<span data-vera-chip hidden>a</span>', adopts);
    const where = `${ON}, ${adopts === null ? 'the page' : 'a shadow root'}`;
    expect(differences(root, unlayered).wrong, `${where}: as it ships`).to.deep.equal([]);
    expect(differences(root, asBefore).wrong, `${where}: as it was`).to.deep.equal([]);
    const { wrong } = differences(root, first);
    expect(wrong.some((each) => each.includes(' display: inline-flex -> none')), `${where}: ${wrong.slice(0, 5).join('\n')}`).to.equal(true);
  }
  await show('<span data-vera-chip>a</span>');
  expect(RESETS.map(taken), `${ON}: a reset in its layer`).to.deep.equal([[], []]);
  expect(taken(RULES).some((each) => each.includes(' padding-left: ')), `${ON}: one in none`).to.equal(true);
});

for (const { name, modules, wires, states } of demos) {
  it(`${name}: its demo is drawn the same with the layer and without, as before it, in a shadow root too, and under a page's reset in its layer`, async function () {
    this.timeout(120000);
    for (const wired of wires) wire([(await import(`/${wired.from}`))[wired.name]]);
    const adopts = [];
    for (const module of modules) {
      const { adopt } = await import(`/${module}`);
      if (typeof adopt === 'function') adopts.push(adopt);
    }
    expect(states.length, 'CONTROL: it has a state').to.be.above(0);
    const wrong = [];
    const compare = (root, state) => {
      const page = root === document;
      for (const [than, instead] of page ? [['no layer', unlayered], ['before', asBefore]] : [['before', asBefore]]) {
        const read = differences(root, instead);
        expect(read.read, 'CONTROL: values were read').to.be.above(page ? 500 : 0);
        wrong.push(...read.wrong.map((each) => `${state}, ${than}: ${each}`));
      }
      if (page) for (const reset of RESETS) wrong.push(...taken(reset).map((each) => `${state}, a reset: ${each}`));
    };
    for (const [i, markup] of states.entries())
      for (const [where, into] of [['', null], [' in a shadow root', adopts]]) {
        const root = await show(markup, into);
        compare(root, `state ${i}${where}`);
        if ((await open(root)) > 0) compare(root, `state ${i}${where}, open`);
        if (into !== null) shadows += root.adoptedStyleSheets.length;
      }
    expect(wrong.length, `${ON}:\n${wrong.slice(0, 20).join('\n')}`).to.equal(0);
  });
}

it('CONTROL: the sheets of nearly every component were read', () => {
  /** The few that are missing adopt theirs for something no demo does at load, or have none. */
  expect(document.adoptedStyleSheets.filter((sheet) => halves(sheet) !== null).length, ON).to.be.at.least(70);
  expect(shadows, `${ON}: in shadow roots`).to.be.at.least(70);
});
