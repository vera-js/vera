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
import { emulateMedia } from '@web/test-runner-commands';
import { ON } from './engine.js';

const demos = await (await fetch('/demo-markups')).json();
const all = demos.filter(({ kit }) => kit !== undefined);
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
/**
 * A name that a component made up (`--vera-rich-text-editor-5`) is told by its place among those read, so that who shares one is compared and its number is not:
 * the number counts the page's editors and popups before it, and one that a state's end took away before it had loaded took none.
 */
const named = (lines) => {
  const seen = new Map();
  const placeOf = (name) => seen.get(name) ?? seen.set(name, seen.size + 1).get(name);
  return lines.map(([what, value]) => [what, value.replace(/\bvera-[a-z-]+-\d+\b/g, (name) => `${name.replace(/\d+$/, '')}#${placeOf(name)}`)]);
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
    const [one, other] = [named(await readIn(tag)), named(await readIn(kit))];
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

  it('a made-up name is compared by who shares it, not by its number', () => {
    const stage = document.createElement('div');
    document.body.append(stage);
    const lines = (...names) => {
      stage.innerHTML = names.map((name) => `<i style="container-name: vera-x-${name}"></i>`).join('');
      return named(read(stage));
    };
    try {
      const told = lines(3, 3, 4);
      expect(told.filter(([what]) => what === '/div/i container-name').map(([, value]) => value), 'CONTROL: the names are read').to.deep.equal(['vera-x-#1', 'vera-x-#1', 'vera-x-#2']);
      expect(apart(told, lines(5, 5, 9)), 'other numbers').to.deep.equal([]);
      expect(apart(told, lines(3, 4, 4)), 'PLANT: another pair shares one').to.have.length.above(0);
    } finally {
      stage.remove();
    }
  });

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
          expect(apart(named(read(tag.stage)), named(read(kit.stage))), `PLANT: ${what}`).to.not.deep.equal([]);
          plant.remove();
        }
      } finally {
        tag.frame.remove();
        kit.frame.remove();
      }
    });
});

/**
 * `<vera-table>` stands in place of the wrapper that scrolls, and what a page writes on the table for its look is the tag's own: so its states are the
 * marked table's, written over.
 */
describe('<vera-table> beside the marked table', () => {
  const OWN = ['zebra', 'density', 'borders', 'sticky', 'stacked', 'sort'];
  /** `[marked, tag]`: a table with no wrapper has one in both. */
  const pair = (markup) => {
    const one = document.createElement('div');
    one.innerHTML = markup;
    for (const table of one.querySelectorAll('[data-vera-table]')) {
      if (table.parentElement.hasAttribute('data-vera-table-scroll')) continue;
      const box = document.createElement('div');
      box.setAttribute('data-vera-table-scroll', '');
      table.replaceWith(box);
      box.append(table);
    }
    const other = one.cloneNode(true);
    for (const box of other.querySelectorAll('[data-vera-table-scroll]')) {
      const tag = document.createElement('vera-table');
      const table = box.querySelector('table');
      if (box.hasAttribute('style')) tag.setAttribute('style', box.getAttribute('style'));
      table.removeAttribute('data-vera-table');
      for (const name of OWN)
        if (table.hasAttribute(`data-vera-${name}`)) {
          tag.setAttribute(name, table.getAttribute(`data-vera-${name}`));
          table.removeAttribute(`data-vera-${name}`);
        }
      tag.append(...box.childNodes);
      box.replaceWith(tag);
    }
    return [one.innerHTML, other.innerHTML];
  };
  /** A `<div>` sets its text's direction apart, which says nothing around a table: a box of its own does the same. */
  const lines = async (page) => (await readIn(page)).filter(([what]) => !/^\/div\/(?:div|vera-table) unicode-bidi$/.test(what)).map(([what, value]) => [what.replaceAll('vera-table', 'div'), value]);
  const same = async (tag, kit, what) => {
    let differ;
    for (let tries = 0; tries < 10; tries++) {
      differ = apart(await lines(tag), await lines(kit));
      if (differ.length === 0) return;
      await new Promise((next) => setTimeout(next, 30 * tries));
    }
    expect(differ, `${ON}: ${what}`).to.deep.equal([]);
  };
  const { states } = demos.find(({ name }) => name === 'table');
  /** What no demo has beside each other: no lines in forced colors, a stuck column of one with every line, a row that is hidden where it stacks. */
  const MORE = [
    '<div data-vera-table-scroll><table data-vera-table data-vera-borders="none" data-vera-zebra data-vera-density="compact"><tbody><tr><td>a</td><td data-vera-numeric>1</td></tr><tr><td>b</td><td data-vera-numeric>2</td></tr></tbody></table></div>',
    '<div data-vera-table-scroll><table data-vera-table data-vera-borders="all" data-vera-sticky="column"><thead><tr><th>A</th><th aria-sort="descending"><button type="button" data-vera-part="sort">B</button></th></tr></thead><tbody><tr><td>a</td><td><button type="button" data-vera-part="sort" hidden>b</button></td></tr></tbody></table></div>',
    '<div data-vera-table-scroll style="inline-size:18em"><table data-vera-table data-vera-stacked><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td><button type="button" data-vera-part="expand" aria-expanded="false" aria-label="More"></button></td><td>b</td></tr><tr data-vera-part="detail" hidden><td colspan="2">c</td></tr><tr hidden><td>d</td><td>e</td></tr></tbody></table></div>',
  ];

  it('its states at rest, pressed, on paper and in forced colors are as marked, and both plants are seen', async function () {
    this.timeout(60000);
    const [tag, kit] = await Promise.all([pageOf(['packages/components/table/dist/development/vera-table.js']), pageOf(['packages/components/table/kit/vera-table.js'])]);
    try {
      const { syncStacked } = await tag.win.eval("import('/packages/components/table/dist/development/vera-table.js')");
      /** An example of the README that is the tag's own has no marked one to stand beside. */
      const shown = [...states.filter((markup) => !markup.includes('data-vera-look="none"') && !markup.includes('<vera-table')), ...MORE];
      expect(shown.length, 'states').to.be.at.least(8);
      for (const [i, markup] of shown.entries()) {
        pair(markup).forEach((html, at) => void ([tag, kit][at].stage.innerHTML = html));
        /** A marked one that comes late is stacked where its page asks; the tag asks for its own. */
        for (const table of tag.stage.querySelectorAll('table')) syncStacked(table);
        await same(tag, kit, `state ${i + 1}`);
        for (const media of [{ media: 'print' }, { media: 'screen' }, { forcedColors: 'active' }, { forcedColors: 'none' }]) {
          /** WebKit has no forced colors to ask for. */
          if (ON.includes('WebKit') && media.forcedColors) continue;
          /** Stacked on paper, the shipped sheet's first header cell is static again, an empty line above the rows; the tag's stays out of the way. */
          if (media.media === 'print' && markup.includes('data-vera-stacked')) continue;
          await emulateMedia(media);
          await same(tag, kit, `state ${i + 1}, ${JSON.stringify(media)}`);
        }
        for (let at = 0; at < controls(tag.stage).length; at++) {
          for (const { win, stage } of [tag, kit]) {
            win.focus();
            press(controls(stage)[at]);
          }
          await same(tag, kit, `state ${i + 1}, control ${at + 1} pressed`);
        }
      }
      for (const rule of ['vera-table *{letter-spacing:3px!important}', 'vera-table::before{content:""!important}']) {
        const plant = kit.frame.contentDocument.head.appendChild(kit.frame.contentDocument.createElement('style'));
        plant.textContent = rule;
        expect(apart(await lines(tag), await lines(kit)), `PLANT: ${rule}`).to.not.deep.equal([]);
        plant.remove();
      }
    } finally {
      await emulateMedia({ media: 'screen' });
      tag.frame.remove();
      kit.frame.remove();
    }
  });

  it('sorts, selects and opens rows, takes a table that comes late, and gives back what it wrote', async () => {
    const { frame, stage } = await pageOf(['packages/components/table/kit/vera-table.js']);
    try {
      const TABLE = '<table><thead><tr><th><button type="button" data-vera-part="sort">A</button></th><th><input type="checkbox" data-vera-part="all-check" aria-label="All"></th></tr></thead><tbody><tr><td>b</td><td><input type="checkbox" data-vera-part="row-check" aria-label="b" checked></td></tr><tr><td>a</td><td><input type="checkbox" data-vera-part="row-check" aria-label="a"></td></tr></tbody></table>';
      const heard = [];
      for (const type of ['beforetablesort', 'tablesort', 'tableselect']) stage.addEventListener(type, () => heard.push(type));
      stage.innerHTML = `<vera-table>${TABLE}</vera-table>`;
      const tag = stage.firstElementChild;
      const table = tag.querySelector('table');
      const first = () => tag.querySelector('td').textContent;
      await frames(frame.contentWindow);
      expect(tag.querySelector('[data-vera-part="all-check"]').indeterminate, 'one of two is checked').to.equal(true);
      tag.querySelector('button').click();
      expect([first(), heard.splice(0)]).to.deep.equal(['a', ['beforetablesort', 'tablesort']]);
      tag.querySelector('[data-vera-part="all-check"]').click();
      expect([[...tag.querySelectorAll('[data-vera-part="row-check"]')].map((box) => box.checked), heard.splice(0)]).to.deep.equal([[true, true], ['tableselect']]);
      tag.setAttribute('sort', 'manual');
      await frames(frame.contentWindow);
      tag.querySelector('button').click();
      expect([first(), heard.splice(0)], 'the page sorts').to.deep.equal(['a', ['beforetablesort']]);
      table.remove();
      await frames(frame.contentWindow);
      expect([...table.attributes].map(({ name }) => name), 'taken out').to.deep.equal([]);
      tag.innerHTML = TABLE;
      await frames(frame.contentWindow);
      tag.removeAttribute('sort');
      await frames(frame.contentWindow);
      tag.querySelector('button').click();
      expect(first(), 'one that came late').to.equal('a');
      tag.remove();
      await frames(frame.contentWindow);
      expect([tag.hasAttribute('data-vera-table-scroll'), tag.querySelector('table').hasAttribute('data-vera-table')], 'out of the page').to.deep.equal([false, false]);
    } finally {
      frame.remove();
    }
  });
});
