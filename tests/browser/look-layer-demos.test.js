/**
 * **A page with no rules of its own sees no difference by the layer.** Every component's demo, in each of its states, as it stands
 * and with its popups open (`/demo-markups`, read from the packages, so a new component is in it): every computed property of every
 * element, with each sheet as the document has it (`@layer vera{…}`, its `!important` rules out of it) and with the same text and
 * no layer, which is what a shadow root gets.
 *
 * **And a page's reset in a layer named before `vera`** takes no margin, padding or box sizing that a sheet of ours gives.
 *
 * Both readings of a state are of one DOM in one task: only the sheets are swapped, so nothing a component does can come between.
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

/** Every computed value of every element, and of each pseudo-element it draws, by `node pseudo property`. */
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
/** What the page's sheets, each as `instead` gives it (null: as it is), change. */
const differences = (instead) => {
  const now = [...document.adoptedStyleSheets];
  const swapped = now.map((sheet) => {
    const text = instead(sheet);
    return text === null ? sheet : sheetOf(text);
  });
  try {
    const [ships, other] = [readAll(now), readAll(swapped)];
    /** A pseudo-element drawn in one reading alone moves the rest: named by the first that differs. */
    if (ships.length !== other.length) {
      const [longer, shorter] = ships.length > other.length ? [ships, other] : [other, ships];
      const [node, pseudo] = longer.find(([node, pseudo, property], i) => node !== shorter[i]?.[0] || pseudo !== shorter[i][1] || property !== shorter[i][2]);
      return { read: ships.length, wrong: [`${named(node)}${pseudo ?? ''} is drawn in one reading alone`] };
    }
    const wrong = ships.flatMap(([node, pseudo, property, value], i) => (value === other[i][3] ? [] : [`${named(node)}${pseudo ?? ''} ${property}: ${other[i][3]} -> ${value}`]));
    return { read: ships.length, wrong: [...new Set(wrong)] };
  } finally {
    document.adoptedStyleSheets = now;
  }
};
const unlayered = (sheet) => halves(sheet)?.join('') ?? null;

const RULES = '*{margin:0;padding:0;box-sizing:border-box}';
const RESETS = [`@layer reset, vera;@layer reset{${RULES}}`, `@layer reset{${RULES}}`];
const TAKEN = ['box-sizing', ...['margin', 'padding'].flatMap((box) => ['top', 'right', 'bottom', 'left'].map((side) => `${box}-${side}`))];
/** The sides a logical one can be, in a page whose lines go across. */
const SIDES = { 'inline-start': ['left', 'right'], 'inline-end': ['left', 'right'], 'block-start': ['top'], 'block-end': ['bottom'] };
/**
 * Whether a rule of ours gives `node` the property, by the rules themselves. Two readings of the value do not say it: in WebKit on macOS a button that
 * the engine draws has another padding than one it does not, and a change of the sheets turns that on a button no rule of ours sets a padding on.
 */
const givers = (sheets) => {
  const selectors = new Map(TAKEN.map((property) => [property, new Set()]));
  const read = (rules) => {
    for (const rule of rules) {
      if (rule.selectorText !== undefined && !rule.selectorText.includes('::'))
        for (const name of rule.style) {
          const [, edge, side] = /^(margin|padding)-(.+)$/.exec(name) ?? [];
          for (const property of edge === undefined ? [name] : (SIDES[side] ?? [side]).map((each) => `${edge}-${each}`)) selectors.get(property)?.add(rule.selectorText);
        }
      if (rule.cssRules !== undefined) read(rule.cssRules);
    }
  };
  for (const sheet of sheets) if (halves(sheet) !== null) read(sheet.cssRules);
  return (node, property) => [...selectors.get(property)].some((selector) => node.matches(selector));
};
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
    const gives = givers(now);
    return ours.flatMap(([node, property, value], i) => (value === none[i][2] || value === after[i][2] || !gives(node, property) ? [] : [`${named(node)} ${property}: ${value} -> ${after[i][2]}`]));
  } finally {
    reset.remove();
    box.style.display = '';
    document.adoptedStyleSheets = now;
  }
};

let box;
afterEach(() => box?.remove());
const show = async (markup) => {
  box?.remove();
  box = document.body.appendChild(document.createElement('div'));
  if (!document.adoptedStyleSheets.includes(sheetOf(HELD))) document.adoptedStyleSheets.push(sheetOf(HELD));
  box.innerHTML = markup;
  flush();
  await frames(2);
  flush();
};
/** Opens every popup and dialog of the state that is closed; one that cannot be opened (its page has none to anchor to) stays. */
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

it('CONTROL: a difference is seen: the rule that hides put before the look shows a hidden chip, and a reset in no layer takes its padding', async () => {
  await import('/packages/components/chip/dist/development/vera-chip.js');
  const HIDES = /:where\(\[data-vera-chip\]\[hidden\][^{]*\{display:none\}/;
  const first = (sheet) => {
    const text = texts.get(sheet);
    const rule = HIDES.exec(text ?? '')?.[0];
    return rule === undefined ? null : rule + (unlayered(sheet) ?? text).replace(rule, '');
  };
  await show('<span data-vera-chip hidden>a</span>');
  expect(differences(unlayered).wrong, `${ON}: as it ships`).to.deep.equal([]);
  const { wrong } = differences(first);
  expect(wrong.some((each) => each.includes(' display: inline-flex -> none')), `${ON}: ${wrong.slice(0, 5).join('\n')}`).to.equal(true);
  await show('<span data-vera-chip>a</span>');
  expect(RESETS.map(taken), `${ON}: a reset in its layer`).to.deep.equal([[], []]);
  expect(taken(RULES).some((each) => each.includes(' padding-left: ')), `${ON}: one in none`).to.equal(true);
});

for (const { name, modules, wires, states } of demos) {
  it(`${name}: its demo is drawn the same with the layer and without, and under a page's reset in its layer`, async function () {
    this.timeout(120000);
    for (const wired of wires) wire([(await import(`/${wired.from}`))[wired.name]]);
    for (const module of modules) await import(`/${module}`);
    expect(states.length, 'CONTROL: it has a state').to.be.above(0);
    const wrong = [];
    const compare = (state) => {
      const { read, wrong: found } = differences(unlayered);
      expect(read, 'CONTROL: values were read').to.be.above(500);
      wrong.push(...found.map((each) => `${state}, no layer: ${each}`));
      for (const reset of RESETS) wrong.push(...taken(reset).map((each) => `${state}, a reset: ${each}`));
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
