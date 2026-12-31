/**
 * **Each component's `./kit` file looks as its tag does.** The file's `static styles` are written from the sheet the tag adopts
 * (`scripts/component-kit.mjs`), and three lists there say by hand which marks stand on the tag and which on nodes in it. A component that is new,
 * or that marks another node, is wrong there with nothing to say so but the page: a dialog's border, once, only when it was open.
 *
 * So the states of every component's demos stand in two frames, one with the package's own modules and one with the kit files of all it uses, and
 * every computed value of every node is read in both: the tag's too, with its `::before` and `::after`, whichever side draws them. Each state is
 * read at rest, the first two again after a press on each of their first controls, and tabs inside tabs, and the first with the tag and all its parts hidden. PLANTS on every component: a rule on all it holds, and a box
 * drawn before the tag, in the kit's frame alone.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';

const all = (await (await fetch('/demo-markups')).json()).filter(({ kit }) => kit !== undefined);
const kitOf = new Map(all.map(({ name, kit }) => [name, kit]));
const WIRED = ["wire([renderer, lists, slots, styles]);", "import { wire } from '/packages/core/dist/development/vera.js';", "import { renderer } from '/packages/renderer/dist/development/vera-renderer.js';", "import { lists } from '/packages/renderer/dist/development/vera-renderer-keyed.js';", "import { slots } from '/packages/renderer/dist/development/vera-renderer-slots.js';", "import { styles } from '/packages/styles/dist/development/vera-styles.js';"].reverse().join('\n');
const frames = (win, count = 2) => new Promise((done) => (function next(left) { if (left === 0) done(); else win.requestAnimationFrame(() => next(left - 1)); })(count));

/** A page of its own with these modules loaded. */
const pageOf = async (modules) => {
  const frame = document.createElement('iframe');
  frame.width = '900';
  frame.height = '700';
  /** Both at one place, so what waits to be in view waits for the same in each. */
  frame.style.cssText = 'position: fixed; inset: 0 auto auto 0; border: 0';
  const loaded = new Promise((done, fail) => {
    frame.addEventListener('load', () => (frame.contentWindow.kitReady === true ? done() : fail(new Error(`${ON}: a module did not load: ${modules}`))), { once: true });
  });
  frame.srcdoc = `<!doctype html><meta name="color-scheme" content="light dark"><style>*,::before,::after,::backdrop{transition:none!important;animation:none!important}</style><div id="stage"></div><script type="module">${WIRED}\n${modules.map((path) => `await import('/${path}');`).join('\n')}\nglobalThis.kitReady = true;</script>`;
  document.body.append(frame);
  const win = frame.contentWindow;
  await loaded.catch(async (error) => {
    /** A module script with a top-level await may end after the frame's load event. */
    for (let i = 0; i < 800 && frame.contentWindow.kitReady !== true; i++) await new Promise((next) => setTimeout(next, 25));
    if (frame.contentWindow.kitReady !== true) throw error;
  });
  return { frame, win: frame.contentWindow ?? win, stage: frame.contentDocument.querySelector('#stage') };
};

const childrenOf = (node) => [...node.children, ...(node.shadowRoot?.children ?? [])].filter((child) => child.localName !== 'script' && child.localName !== 'style');
const drawn = (style) => style.content !== 'none' && style.content !== 'normal';
/** Every value of a node and of all in it, each line told by where it stands. */
const read = (node, at = '', out = [], within = false) => {
  const here = `${at}/${node.localName}`;
  /** Hidden, it is gone with all in it, and what else is said of them is seen by nobody: the kit has a part's look in one plain rule and its hiding in another. */
  const gone = within || node.hasAttribute('hidden') && node.getAttribute('hidden') !== 'until-found';
  if (gone) out.push([`${here} display`, node.ownerDocument.defaultView.getComputedStyle(node).display]);
  else for (const part of [null, '::before', '::after']) {
    const style = node.ownerDocument.defaultView.getComputedStyle(node, part);
    if (part !== null && !drawn(style)) continue;
    for (const name of style) out.push([`${here}${part ?? ''} ${name}`, style.getPropertyValue(name)]);
  }
  for (const child of childrenOf(node)) read(child, here, out, gone);
  return out;
};
/** The first lines that are not the same: a node or a box that one of them alone has moves every line after it. */
const apart = (one, other) => {
  const at = one.findIndex(([what, value], i) => what !== other[i]?.[0] || value !== other[i][1]);
  if (at < 0) return one.length === other.length ? [] : [`the kit alone: ${other[one.length][0]}`];
  return one.slice(at, at + 40).flatMap(([what, value], i) => (what === other[at + i]?.[0] && value === other[at + i][1] ? [] : [`${what}: ${value}, and by the kit ${other[at + i]?.join(': ')}`])).slice(0, 5);
};
/** One page has focus at a time, so each is read with its own. */
const readIn = async ({ win, stage }) => {
  win.focus();
  await frames(win);
  return read(stage);
};
/** Read until the two agree: their frames and observers do not come in step. An editor loads its own when it is in view. What stays apart for 3 s is the look. */
const compare = async (tag, kit) => {
  for (let tries = 0; ; tries++) {
    const [one, other] = [await readIn(tag), await readIn(kit)];
    const differ = apart(one, other);
    if (differ.length === 0 || tries === 14) return { values: one.length, differ };
    await new Promise((next) => setTimeout(next, 30 * tries));
  }
};
const controls = (stage) => [...stage.querySelectorAll(':is(button,input,select,textarea,summary,[tabindex="0"]):not([type="file"],[type="submit"])')].slice(0, 3);
/**
 * Their shipped sheet gives no look to what waits to be found (`hidden="until-found"`), the tag then an inline box, which that does not hide. Their kit file
 * gives it the look as every other component does, and the browser hides what is in it.
 */
const FOUND_APART = new Set(['alert', 'avatar', 'button', 'color-picker', 'field', 'gradient-editor', 'input', 'tag-input', 'toast']);
/** The tags, and what they mark or hold directly. */
const marked = (stage) => [...stage.querySelectorAll('*')].filter((node) => /^vera-/.test(node.localName) || /^vera-/.test(node.parentElement.localName) || [...node.attributes].some(({ name }) => name.startsWith('data-vera-')));
/** One inside another, which no demo shows: the outer's rules must leave the inner's parts alone. */
const TABS = (values, first) => `<vera-tabs${first === undefined ? ' orientation="vertical"' : ''}><div slot="tabs">${values.map((value) => `<button type="button" value="${value}">${value}</button>`).join('')}</div>${values.map((value) => `<section data-value="${value}">${first ?? value}</section>`).join('')}</vera-tabs>`;
const WITHIN = { tabs: [TABS(['a'], TABS(['x', 'y']))] };
const press = (node) => {
  node.focus();
  node.click();
};

describe('each kit file beside its tag', () => {
  it('every component with a tag of its own is read', () => expect(all.length).to.be.at.least(58));

  for (const { name, modules, states } of all)
    it(`<vera-${name}>: its states at rest and pressed, and both plants are seen`, async function () {
      this.timeout(60000);
      const kits = modules.map((path) => kitOf.get(path.split('/')[2]) ?? path);
      expect(kits, 'its own kit file is one of them').to.include(kitOf.get(name));
      const [tag, kit] = await Promise.all([pageOf(modules), pageOf(kits)]);
      try {
        /** A kit file has no switch for no look: its look is edited. */
        const within = WITHIN[name] ?? [];
        const shown = [...states.filter((markup) => !markup.includes('data-vera-look="none"')), ...within];
        expect(shown.length, 'states').to.be.above(0);
        for (const [i, markup] of shown.entries()) {
          for (const { stage } of [tag, kit]) stage.innerHTML = markup;
          const rest = await compare(tag, kit);
          expect(rest.values, 'values read').to.be.above(200);
          expect(rest.differ, `${ON}: state ${i + 1}`).to.deep.equal([]);
          if (i < 2 || within.includes(markup))
            for (let at = 0; at < controls(tag.stage).length; at++) {
              for (const { win, stage } of [tag, kit]) {
                win.focus();
                if (controls(stage)[at] !== undefined) press(controls(stage)[at]);
              }
              expect((await compare(tag, kit)).differ, `${ON}: state ${i + 1}, control ${at + 1} pressed`).to.deep.equal([]);
            }
        }
        for (const value of FOUND_APART.has(name) ? [''] : ['', 'until-found']) {
          for (const { stage } of [tag, kit]) stage.innerHTML = shown[0];
          expect((await compare(tag, kit)).differ).to.deep.equal([]);
          for (const { stage } of [tag, kit]) for (const node of marked(stage)) node.setAttribute('hidden', value);
          expect((await compare(tag, kit)).differ, `${ON}: the tag and all its marked nodes hidden="${value}"`).to.deep.equal([]);
        }
        for (const [what, rule] of [['a rule', `vera-${name},vera-${name} *{letter-spacing:3px!important}`], ['a box', `vera-${name}::before{content:""!important}`]]) {
          for (const { stage } of [tag, kit]) stage.innerHTML = shown[0];
          await frames(kit.win);
          const plant = kit.frame.contentDocument.head.appendChild(kit.frame.contentDocument.createElement('style'));
          plant.textContent = rule;
          expect(apart(read(tag.stage), read(kit.stage)), `PLANT: ${what}`).to.not.deep.equal([]);
          plant.remove();
        }
      } finally {
        tag.frame.remove();
        kit.frame.remove();
      }
    });
});
