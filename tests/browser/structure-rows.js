/**
 * **A component's `./structure` against the whole one, over every state of its demos**: the rows of `component-structure.test.js` and
 * `component-structure-controls.test.js` and `component-structure-plain.test.js`, apart so that none nears the runner's limit for one.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';
import { until } from './until.js';

const every = await (await fetch('/demo-markups')).json();
/** The demos of `names`, one that is missing noticed. */
export const demosOf = (names) =>
  names.map((name) => {
    const found = every.find((demo) => demo.name === name);
    if (found === undefined) throw new Error(`no demo of ${name}`);
    return found;
  });
export const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
export const made = [];
/** What was placed in a row goes with it: a file's own `afterEach`. */
export const clear = () => {
  for (const node of made.splice(0)) node.remove();
};
/**
 * The markup in a shadow root, as the structure or as the whole one (its tag `whole-…`), with `css` linked in the root first: `names` are the
 * components that are both, and `links` the sheets of one whose demos hold another. With `fades` false no transition starts in the root.
 */
export const placer = (names, links = {}) => async (markup, { whole = false, off = false, css = null, fades = true } = {}) => {
  const holder = document.body.appendChild(document.createElement('div'));
  made.push(holder);
  const root = holder.attachShadow({ mode: 'open' });
  for (const name of css === null ? [] : (links[css] ?? [css])) {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `/packages/components/${name}/dist/vera-${name}.css` });
    const loaded = new Promise((resolve, reject) => Object.assign(link, { onload: resolve, onerror: () => reject(new Error(`no ${name}.css`)) }));
    root.append(link);
    await loaded;
  }
  if (!fades) root.append(Object.assign(document.createElement('style'), { textContent: '*,::before,::after,::backdrop{transition:none!important}' }));
  const box = root.appendChild(document.createElement('div'));
  /** A date picker makes its calendar by the registered tag, whichever kind it is itself: one that is written in it stays that one too. */
  const own = names.filter((name) => name !== 'calendar' || !markup.includes('<vera-date-picker')).join('|');
  box.innerHTML = markup.replaceAll(new RegExp(`<(/?)vera-(${own})(?=[\\s>])`, 'g'), (_, end, name) => `<${end}${whole ? 'whole' : 'vera'}-${name}${off && !end ? ' data-vera-look="none"' : ''}`);
  await frame();
  await frame();
  /** One dot for each screen of slides comes with the first layout. */
  for (const pages of box.querySelectorAll('[data-vera-part="pages"]')) await until(() => pages.childElementCount > 0, `${ON}: the page dots`, 2000);
  return box;
};
/** What a press opens. */
const shown = (box) => box.querySelectorAll('dialog:not([open]), [data-vera-part="list"][popover], [data-vera-part="menu"][popover], [data-vera-date-picker-part="popup"], [data-vera-time-picker-part="popup"], [data-vera-notification-center="popup"][popover]');
/**
 * Every computed value of every element and of what it draws, moves left out: they are read in their own rows. So is the mark by which a script hears that a
 * linked sheet is there (`--_vera-…-heard`): engines list a page's own properties too, and this one draws nothing.
 * By name, since Chromium lists those in no order of its own.
 */
export const read = (box) =>
  [...box.querySelectorAll('*')].map((node) => [null, '::before', '::after'].map((pseudo) => {
    const style = getComputedStyle(node, pseudo);
    if (pseudo !== null && (style.content === 'none' || style.content === 'normal')) return '';
    return [...style].filter((property) => !/^(?:-webkit-)?(?:transition|animation)|anchor|^overlay$|^--_vera-[a-z-]+-heard$/.test(property)).sort().map((property) => `${property}: ${style.getPropertyValue(property)}`);
  }));
/** The first five values in which two boxes differ, by element. */
export const apart = (one, other, box) => {
  const nodes = [...box.querySelectorAll('*')];
  const out = [];
  one.forEach((pseudos, i) => pseudos.forEach((values, k) => {
    const against = other[i]?.[k] ?? [];
    if (values.length !== against.length) out.push(`<${nodes[i].localName}> ${k}: drawn in one alone`);
    else for (let j = 0; j < values.length; j++) if (values[j] !== against[j]) out.push(`<${nodes[i].localName} ${nodes[i].getAttribute('data-vera-part') ?? ''}> ${values[j]} / ${against[j]}`);
  }));
  return out.slice(0, 5);
};

const REFERS = ['aria-activedescendant', 'aria-controls', 'aria-labelledby', 'aria-describedby', 'commandfor'];
/** What a reference points at, by its place in the box, since ids are made: `-1` for one that points at nothing there. */
const pointed = (box, node, name) => `${name}=>${node.getAttribute(name).split(' ').map((id) => [...box.querySelectorAll('*')].findIndex((each) => each.id === id && id !== ''))}`;
/** What a box is, as the reader of the page gets it: roles, states, what points at what, and which one has the focus. */
export const told = (box) =>
  [...box.querySelectorAll('*')].map((node) =>
    [node.localName.replace(/^(?:vera|whole)-/, ''), ...['role', 'aria-selected', 'aria-expanded', 'aria-modal', 'aria-label', 'hidden', 'open', 'tabindex'].filter((each) => node.hasAttribute(each)).map((each) => `${each}=${node.getAttribute(each)}`), ...REFERS.filter((each) => node.hasAttribute(each)).map((each) => pointed(box, node, each)), ...(box.getRootNode().activeElement === node ? ['FOCUS'] : [])].join(' '));

/** The platform's own switch, which the whole one takes where its look is off: the structure takes the role, so that a page may draw the input. */
const OWN_SWITCH = 'switch' in document.createElement('input');
/** A mark that turns is read at its first frame, and what a transition moves at its end. */
const still = (box) => {
  for (const each of box.getAnimations({ subtree: true }))
    if (each instanceof CSSAnimation) {
      each.pause();
      each.currentTime = 0;
    } else each.finish();
};
const moves = (box) => box.getAnimations({ subtree: true }).some((each) => !(each instanceof CSSAnimation) && each.playState !== 'finished');
/** Still for two frames together: beside other pages a fade can start a frame after what opened it. */
const settled = async (box) => {
  const started = performance.now();
  for (let quiet = 0; quiet < 2; ) {
    if (performance.now() - started > 4000) throw new Error(`${ON}: what moves never came to its end`);
    quiet = moves(box) ? 0 : quiet + 1;
    still(box);
    await frame();
  }
  /** One that began in the last frame would be read on its way. */
  still(box);
};
/** Opened, and a popover told so: a component takes the focus or draws at its `toggle`, which comes in a task of its own. */
export const opened = async (node) => {
  if (node.localName === 'dialog') return node.show();
  if (node.matches(':popover-open')) return undefined;
  let said = false;
  node.addEventListener('toggle', () => (said = true), { once: true });
  node.showPopover();
  /** One that may not open (a disabled picker's) has nothing to tell. */
  if (!node.matches(':popover-open')) return undefined;
  return until(() => said, () => `${ON}: the toggle of ${node.outerHTML.slice(0, 160)}`, 2000);
};

/** Two rows for each component: with no sheet, and with its `.css` linked. */
export const compareDemos = (names, place) => {
  for (const { name, states } of demosOf(names))
    for (const [what, options, ours] of [
      [`${name}: with no sheet it computes what the whole one does with its look off`, { whole: true, off: true }, {}],
      [`${name}: with ${name}.css linked it computes what the whole one does`, { whole: true }, { css: name }],
    ])
      (name === 'switch' && options.off && OWN_SWITCH ? it.skip : it)(what, async function () {
        this.timeout(60000);
        let values = 0;
        for (const [at, state] of states.entries()) {
          /** One at a time and in one place: an open dialog is centered in the window, and a list stands under its input. */
          const readings = [];
          let last;
          for (const each of [options, ours]) {
            /**
             * With no transition, which is left out of what is read: Firefox can go on computing an opacity from the middle of a fade on an anchored popover
             * after the fade has ended, and no wait and no finish takes that back (the browser ledger, 2026-12-06).
             */
            const box = await place(state, { ...each, fades: false });
            still(box);
            const closed = read(box);
            const words = told(box);
            const said = [];
            for (const node of shown(box)) if (node.isConnected) said.push(opened(node));
            await Promise.all(said);
            /** A viewer is made at the first opening. */
            const link = box.querySelector('[data-vera-lightbox] a');
            if (link !== null) {
              link.click();
              await until(() => box.querySelector('dialog')?.open && [...box.querySelectorAll('dialog img[src]')].every((image) => image.complete && image.naturalWidth > 0), `${ON}: the viewer and its pictures`, 4000);
              await frame();
            }
            await frame();
            /** Where nothing was opened nothing moves late, and a file has 120 s. */
            if (said.length > 0 || link !== null) await settled(box);
            else still(box);
            const fading = box.getAnimations({ subtree: true }).filter((move) => move instanceof CSSTransition);
            expect(fading.map((move) => `${move.effect.target.localName} ${move.transitionProperty}`), `${ON}: state ${at}, a transition began`).to.deep.equal([]);
            readings.push([closed, read(box), words]);
            last = box;
            made.pop().remove();
          }
          for (const k of [0, 1]) expect(apart(readings[1][k], readings[0][k], last), `${ON}: state ${at}, ${k === 0 ? 'closed' : 'open'}`).to.deep.equal([]);
          /** The platform's switch says its own role. */
          if (!options.off) expect(readings[1][2], `${ON}: state ${at}, what it says`).to.deep.equal(readings[0][2]);
          values += readings[0].slice(0, 2).flat(3).length;
        }
        expect(values, `${ON}: CONTROL, ${values} values read`).to.be.above(5000);
      });
};
