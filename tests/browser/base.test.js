/**
 * **@vera-components/base on a page.** Beside our full look it changes nothing the look sets: every computed value of every node of every demo
 * of the components that have a `./structure`, at rest and with the focus on each control, before the file is there and after, and in forced
 * colors where the engine has them. What differs is one of the file's own three, on a control where the engine's default stood, or a size that follows. With no look, after a reset in a layer of its own, each control it names has 24 px, a ring and an
 * edge, and a page's own button is left alone.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { ENGINE, ON } from './engine.js';
import { squeezed } from './squeezed.js';
import { opened } from './structure-rows.js';
import { until } from './until.js';

wire([renderer]);
/** After the wiring, and by name, so that the runner gives each pass its own bundle. */
for (const load of [() => import('@vera-components/sortable-list'), () => import('@vera-components/tree'), () => import('@vera-components/kanban'), () => import('@vera-components/table'), () => import('@vera-components/table/move')]) await load();
/** Those with a look of their own that a page may take off: the ones that have a `./structure`, and the tree. */
const NAMES = ['button', 'calendar', 'carousel', 'checkbox', 'combobox', 'date-picker', 'dialog', 'field', 'input', 'kanban', 'lightbox', 'listbox', 'menu', 'menubar', 'radio-group', 'sortable-list', 'switch', 'tabs', 'toast', 'tree'];
const demos = (await (await fetch('/demo-markups')).json()).filter(({ name }) => NAMES.includes(name));
for (const path of new Set(demos.flatMap(({ modules }) => modules))) await import(`/${path}`);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const made = [];
afterEach(async () => {
  for (const node of made.splice(0)) node.remove();
  if (ENGINE.name !== 'WebKit') await emulateMedia({ forcedColors: 'none' });
});
const base = async () => {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/packages/base/base.css' });
  const loaded = new Promise((resolve, reject) => Object.assign(link, { onload: resolve, onerror: () => reject(new Error('no base.css')) }));
  document.head.append(link);
  made.push(link);
  await loaded;
  return link;
};
const place = async (markup) => {
  const box = document.body.appendChild(document.createElement('div'));
  made.push(box);
  box.innerHTML = markup;
  await frame();
  await frame();
  return box;
};
/** What opens is open and nothing has the focus: a reading goes through the stops, which closes a list, and the next one starts as it did. */
const ready = async (box) => {
  document.activeElement?.blur?.();
  for (const node of box.querySelectorAll('[popover]')) if (node.isConnected) await opened(node);
  await frame();
  document.activeElement?.blur?.();
  await frame();
  still();
};
const CONTROLS = 'button, a[href], select, input:not([type="hidden"]), textarea, td[tabindex], [role="option"]';
const still = () => document.getAnimations().forEach((one) => (one.effect?.getComputedTiming().endTime === Infinity ? one.cancel() : one.finish()));
/** Each node's values as one text: what differs is looked for only where two texts do. */
const read = (box) => {
  const of = (node) => {
    const style = getComputedStyle(node);
    return [...style].map((name) => `${name}: ${style.getPropertyValue(name)}`);
  };
  const out = [...box.querySelectorAll('*')].map(of);
  for (const node of box.querySelectorAll(CONTROLS)) {
    if (node.disabled || !node.checkVisibility()) continue;
    /** WebKit draws no ring on a date that is only read though it takes the focus (docs/BROWSER-LEDGER.md): the file's is the only one it has. */
    if (ENGINE.name === 'WebKit' && node.matches('input[type="date"][readonly]')) continue;
    node.focus({ preventScroll: true });
    if (document.activeElement === node) out.push(['outline-width', 'outline-style', 'outline-color', 'outline-offset'].map((name) => `focus ${name}: ${getComputedStyle(node).getPropertyValue(name)}`));
  }
  document.activeElement?.blur?.();
  return out;
};
/** What the engine says of a control nobody dressed, and what the file may put there. */
const FILLS = {
  'min-block-size': [/^(?:auto|0px)$/, /^24px$/],
  'min-height': [/^(?:auto|0px)$/, /^24px$/],
  'min-inline-size': [/^(?:auto|0px)$/, /^24px$/],
  'min-width': [/^(?:auto|0px)$/, /^24px$/],
};
for (const edge of ['top', 'right', 'bottom', 'left', 'block-start', 'block-end', 'inline-start', 'inline-end']) {
  FILLS[`border-${edge}-style`] = [/^(?:outset|inset)$/, /^solid$/];
  FILLS[`border-${edge}-width`] = [/^[12]px$/, /^1px$/];
  FILLS[`border-${edge}-color`] = [/./, /./];
}
/** Read off the layout, so it follows a control that got taller. */
const FOLLOWS = /^(?:(?:block|inline)-size|height|width|(?:perspective|transform)-origin|top|right|bottom|left|inset-(?:block|inline)-(?:start|end)|grid-template-(?:rows|columns))$/;
const RING = /^focus outline-(?:width|style|color|offset)$/;
let kept = 0;
let filled = 0;
/** What differs and may not: the first six. */
const apart = (after, before) => {
  const named = (values) => new Map(values.map((value) => [value.slice(0, value.indexOf(': ')), value.slice(value.indexOf(': ') + 2)]));
  const wrong = [];
  const followed = [];
  let grew = false;
  after.forEach((values, i) => {
    const [now, was] = [named(values), named(before[i])];
    if (/^\d/.test(was.get('min-block-size') ?? '') && was.get('min-block-size') !== '0px') kept++;
    /** The engine's ring is `auto`; one the look took away stays away, whatever its offset. A border is filled whole, or it is the look's. */
    const ring = was.get('focus outline-style') === 'auto' || (was.get('focus outline-style') === 'none' && now.get('focus outline-style') === 'none');
    for (const [name, value] of now) {
      const old = was.get(name);
      if (value === old) continue;
      const undressed = name.startsWith('border-') ? /^(?:outset|inset)$/.test(was.get(name.replace(/(?:width|color)$/, 'style'))) : true;
      if (RING.test(name) ? ring : FILLS[name] && undressed && FILLS[name][0].test(old) && FILLS[name][1].test(value)) {
        filled++;
        grew ||= !RING.test(name);
      } else (FOLLOWS.test(name) ? followed : wrong).push(`${i} ${name}: ${old} → ${value}`);
    }
  });
  return [...wrong, ...(grew ? [] : followed)].slice(0, 6);
};

const MODES = ENGINE.name === 'WebKit' ? ['none'] : ['none', 'active'];
for (const forcedColors of MODES)
  for (const { name, states } of demos)
    it(`${name}${forcedColors === 'active' ? ', in forced colors' : ''}: beside our full look it changes nothing the look sets`, async function () {
      this.timeout(30000);
      if (forcedColors === 'active') await emulateMedia({ forcedColors });
      let values = 0;
      for (const [at, state] of states.entries()) {
        /** One with its look off is the other half's. */
        if (state.includes('data-vera-look="none"')) continue;
        const box = await place(state);
        await ready(box);
        const before = read(box);
        const link = await base();
        await ready(box);
        const after = read(box);
        expect(after.length, `${ON}: state ${at}, the same nodes and stops`).to.equal(before.length);
        expect(apart(after, before), `${ON}: state ${at}`).to.deep.equal([]);
        values += before.flat().length;
        link.remove();
        box.remove();
      }
      expect(values, `${ON}: CONTROL, ${values} values read`).to.be.above(1000);
    });

it('CONTROL: the rows above met controls the look had sized, and controls it had not', () => {
  expect(kept, `${ON}: sized by the look`).to.be.above(20);
  expect(filled, `${ON}: filled by the file`).to.be.above(20);
});

/** A reset as a page writes one for our components: in a layer named before ours. */
const RESET = '<style>@layer reset, vera; @layer reset { * { margin: 0; padding: 0; border: 0; outline: none; font-size: 8px; line-height: 1; appearance: none } }</style>';
const BARE =
  '<vera-button data-vera-look="none"><button id="save">x</button></vera-button>' +
  '<vera-tabs data-vera-look="none"><div slot="tabs"><button id="tab" type="button" value="a">x</button></div><section data-value="a">x</section></vera-tabs>' +
  '<vera-dialog data-vera-look="none"><button id="opener" slot="trigger">x</button><dialog aria-label="D"><button>x</button></dialog></vera-dialog>' +
  '<vera-calendar aria-label="Day" data-vera-look="none" value="2026-12-16"></vera-calendar>' +
  '<vera-listbox aria-label="To" data-vera-look="none"><ul><li id="row">x</li></ul></vera-listbox>' +
  '<vera-input data-vera-look="none"><input id="field" aria-label="F" size="1"></vera-input>' +
  '<vera-sortable-list data-vera-look="none"><ul><li><button id="handle" type="button" data-vera-part="handle" aria-label="Move"></button>x</li></ul></vera-sortable-list>' +
  '<button id="own">x</button>';
const NAMED = ['#save', '#tab', '#opener', '#row', '#field', '[data-vera-part="previous"]', 'td[data-date="2026-12-16"]', '#handle'];
const bare = async () => {
  document.head.insertAdjacentHTML('afterbegin', RESET);
  made.push(document.head.firstElementChild);
  return place(BARE);
};
const high = (node) => node.getBoundingClientRect().height;
const wide = (node) => node.getBoundingClientRect().width;

it('with no look, after a reset: 24 px high and a ring on each, 24 wide where it has no words, and a button of the page as it was (CONTROL: without the file, none has them)', async () => {
  const box = await bare();
  const own = high(box.querySelector('#own'));
  const rings = () => NAMED.map((name) => {
    const node = box.querySelector(name);
    node.focus({ preventScroll: true });
    expect(document.activeElement === node, `${ON}: ${name} takes the focus`).to.equal(true);
    const { outlineStyle, outlineWidth } = getComputedStyle(node);
    return `${name} ${outlineStyle} ${outlineWidth}`;
  });
  for (const name of NAMED.filter((one) => one !== '#row' && one !== '#field')) expect(high(box.querySelector(name)), `${ON}: CONTROL, ${name}`).to.be.below(24);
  expect(rings().filter((one) => one.endsWith('solid 2px')), `${ON}: CONTROL`).to.deep.equal([]);
  await base();
  for (const name of NAMED) expect(high(box.querySelector(name)), `${ON}: ${name}`).to.be.at.least(24);
  for (const name of ['#handle', 'td[data-date="2026-12-16"]']) expect(wide(box.querySelector(name)), `${ON}: ${name}, its width`).to.be.at.least(24);
  expect(rings(), ON).to.deep.equal(NAMED.map((name) => `${name} solid 2px`));
  expect(high(box.querySelector('#own')), `${ON}: the page's own`).to.equal(own);
});

(ENGINE.name === 'WebKit' ? it.skip : it)('with no look, in forced colors: an edge on each control (CONTROL: none without the file, and none outside forced colors)', async () => {
  const box = await bare();
  const edges = () => ['#save', '#tab', '#opener', '#field', '[data-vera-part="previous"]'].map((name) => getComputedStyle(box.querySelector(name)).borderTopWidth);
  await emulateMedia({ forcedColors: 'active' });
  expect(edges(), `${ON}: CONTROL`).to.deep.equal(['0px', '0px', '0px', '0px', '0px']);
  await base();
  expect(edges(), ON).to.deep.equal(['1px', '1px', '1px', '1px', '1px']);
  await emulateMedia({ forcedColors: 'none' });
  expect(edges(), `${ON}: CONTROL, any other mode`).to.deep.equal(['0px', '0px', '0px', '0px', '0px']);
});

const MARKS = (look) =>
  `<vera-tree aria-label="Files" selection="multiple" ${look}><ul><li id="chosen" aria-selected="true"><span>chosen</span></li><li id="other"><span>other</span></li><li id="into" aria-expanded="true"><span>into</span><ul><li id="page" aria-current="page"><span>page</span></li></ul></li></ul></vera-tree>` +
  `<vera-sortable-list aria-label="Steps" ${look}><ul><li id="row"><button type="button" data-vera-part="handle" aria-label="Move"></button>row</li></ul></vera-sortable-list>` +
  `<vera-kanban aria-label="Work" ${look}><section><h3>Now</h3><ul data-column="now"><li id="card"><button type="button" data-vera-part="handle" aria-label="Move"></button>card</li></ul></section></vera-kanban>` +
  `<div ${look}><table data-vera-table><thead><tr><th id="column" scope="col" data-movable>Column</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table></div>`;
/** What a drag writes, written by hand. */
const mark = (box) => {
  box.querySelector('#into').setAttribute('data-vera-drop', '');
  box.querySelector('#other').setAttribute('data-vera-drop', 'before');
  box.querySelector('#page').setAttribute('data-vera-drop', 'after');
  box.querySelector('#column').setAttribute('data-vera-drop', 'left');
  for (const id of ['#row', '#card']) box.querySelector(id).setAttribute('data-vera-lifted', '');
};
const label = (box, id) => box.querySelector(`${id} > [data-vera-part="label"]`);
const ring = (node) => {
  const { outlineStyle, outlineWidth } = getComputedStyle(node);
  return `${outlineStyle} ${outlineWidth}`;
};

it('a tree with no look, after a reset: the ring is on the label of the row with the focus and not on the row (CONTROL: none without the file)', async () => {
  document.head.insertAdjacentHTML('afterbegin', RESET);
  made.push(document.head.firstElementChild);
  const box = await place(MARKS('data-vera-look="none"'));
  box.querySelector('#into').focus({ focusVisible: true });
  expect(box.querySelector('#into').matches(':focus-visible'), `${ON}: CONTROL, the row has it`).to.equal(true);
  expect(ring(label(box, '#into')), `${ON}: CONTROL`).to.not.contain('solid');
  await base();
  expect([ring(label(box, '#into')), ring(box.querySelector('#into')).split(' ')[0], ring(label(box, '#other')).split(' ')[0]], ON).to.deep.equal(['solid 2px', 'none', 'none']);
  document.head.querySelector('style').remove();
  label(box, '#into').removeAttribute('data-vera-part');
  expect(ring(box.querySelector('#into')).split(' ')[0], `${ON}: a row with no label keeps the engine's own`).to.equal('auto');
});

(ENGINE.name === 'WebKit' ? it.skip : it)('with no look, in forced colors: what is chosen, held and dropped on is marked, and no row moves as it is chosen (CONTROL: nothing without the file, nor outside forced colors)', async () => {
  const box = await place(MARKS('data-vera-look="none"'));
  mark(box);
  const tint = (color) => {
    const probe = box.appendChild(document.createElement('i'));
    probe.style.color = color;
    const { color: is } = getComputedStyle(probe);
    probe.remove();
    return is;
  };
  const bar = (id) => {
    const { borderInlineStartWidth, borderInlineStartColor } = getComputedStyle(label(box, id));
    return borderInlineStartWidth === '0px' ? 'none' : `${borderInlineStartWidth} ${borderInlineStartColor === tint('Highlight') ? 'chosen' : borderInlineStartColor === tint('Canvas') ? 'page' : borderInlineStartColor}`;
  };
  const line = (id, pseudo) => {
    const { content, borderBlockStartStyle, borderBlockStartWidth } = getComputedStyle(box.querySelector(id), pseudo);
    return content === 'none' ? 'none' : `${borderBlockStartStyle} ${borderBlockStartWidth}`;
  };
  const marks = () => ({
    bars: ['#chosen', '#other', '#into', '#page'].map(bar),
    into: ring(label(box, '#into')).split(' ')[0],
    lines: [line('#other', '::before'), line('#page', '::after'), line('#chosen', '::before')],
    held: ['#row', '#card', '#column'].map((id) => ring(box.querySelector(id)).split(' ')[0]),
  });
  const NONE = { bars: ['none', 'none', 'none', 'none'], into: 'none', lines: ['none', 'none', 'none'], held: ['none', 'none', 'none'] };
  await emulateMedia({ forcedColors: 'active' });
  expect(tint('Highlight'), `${ON}: CONTROL, two colors`).to.not.equal(tint('Canvas'));
  expect(marks(), `${ON}: CONTROL`).to.deep.equal(NONE);
  await base();
  expect(marks(), ON).to.deep.equal({
    bars: ['4px chosen', '4px page', '4px page', '4px chosen'],
    into: 'solid',
    lines: ['solid 2px', 'solid 2px', 'none'],
    held: ['solid', 'solid', 'solid'],
  });
  const textAt = () => {
    const range = document.createRange();
    range.selectNodeContents(label(box, '#other'));
    return range.getBoundingClientRect().left;
  };
  const before = textAt();
  box.querySelector('#other').setAttribute('aria-selected', 'true');
  expect([bar('#other'), textAt()], `${ON}: chosen, where it was`).to.deep.equal(['4px chosen', before]);
  box.dir = 'rtl';
  expect([getComputedStyle(label(box, '#other')).borderRightWidth, getComputedStyle(label(box, '#other')).borderLeftWidth], `${ON}: from right to left`).to.deep.equal(['4px', '0px']);
  box.insertAdjacentHTML('beforeend', '<style>[data-vera-part="label"] { border-inline-start: 1px dotted }</style>');
  expect(getComputedStyle(label(box, '#chosen')).borderInlineStartStyle, `${ON}: a border of the page wins`).to.equal('dotted');
  box.lastElementChild.remove();
  await emulateMedia({ forcedColors: 'none' });
  expect(marks(), `${ON}: CONTROL, any other mode`).to.deep.equal(NONE);
});

(ENGINE.name === 'WebKit' ? it.skip : it)('beside our full look, in forced colors, it changes none of these marks', async () => {
  const box = await place(MARKS(''));
  mark(box);
  await emulateMedia({ forcedColors: 'active' });
  still();
  const values = () =>
    [...box.querySelectorAll('li, li > [data-vera-part="label"], th')].flatMap((node) =>
      [null, '::before', '::after'].map((pseudo) => {
        const style = getComputedStyle(node, pseudo);
        return [...style].map((name) => `${name}: ${style.getPropertyValue(name)}`).join('; ');
      }),
    );
  const before = values();
  await base();
  still();
  const after = values();
  expect(after.flatMap((text, i) => (text === before[i] ? [] : text.split('; ').filter((one, k) => one !== before[i].split('; ')[k]))).slice(0, 6), ON).to.deep.equal([]);
  expect(before.length, `${ON}: CONTROL`).to.be.above(20);
});

it('in a row too narrow for it a button keeps its icon and its words, as one of the page does (CONTROL: with a least width of 24 px it does not)', async () => {
  const inside = '<svg width="16" height="16" aria-hidden="true"></svg>Download';
  const box = await place(`<div style="display:flex;inline-size:40px"><vera-button data-vera-look="none"><button id="save">${inside}</button></vera-button><button id="own">${inside}</button></div>`);
  await base();
  expect(getComputedStyle(box.querySelector('#save')).minBlockSize, `${ON}: CONTROL, the file is read`).to.equal('24px');
  expect(squeezed(box.querySelector('#own')), `${ON}: CONTROL, the page's own`).to.equal(false);
  expect(squeezed(box.querySelector('#save')), ON).to.equal(false);
  box.querySelector('#save').style.minInlineSize = '24px';
  expect(squeezed(box.querySelector('#save')), `${ON}: CONTROL`).to.equal(true);
});

it('our look wins over it wherever it stands; imported with a layer() of the page it is in another layer, and wins (the README says not to)', async () => {
  const box = await place('<vera-button><button id="save">Save</button></vera-button>');
  const size = () => getComputedStyle(box.querySelector('#save')).minBlockSize;
  const ours = size();
  expect(parseFloat(ours), `${ON}: CONTROL, the look's own least size is not the file's`).to.be.above(24);

  const first = await base();
  document.head.prepend(first);
  await until(() => first.sheet !== null, `${ON}: read again at the head`, 2000);
  expect(size(), `${ON}: before every sheet`).to.equal(ours);
  first.remove();

  const last = new CSSStyleSheet();
  last.replaceSync(await (await fetch('/packages/base/base.css')).text());
  const adopted = [...document.adoptedStyleSheets];
  document.adoptedStyleSheets = [...adopted, last];
  expect(size(), `${ON}: after every sheet`).to.equal(ours);
  document.adoptedStyleSheets = adopted;

  const style = document.createElement('style');
  const loaded = new Promise((resolve) => style.addEventListener('load', resolve, { once: true }));
  style.textContent = '@layer vera, app; @import url("/packages/base/base.css") layer(app);';
  document.head.prepend(style);
  made.push(style);
  await loaded;
  expect(size(), `${ON}: in app.vera`).to.equal('24px');
});

it('a rule of the page wins over it, in no layer and in a layer after vera', async () => {
  const box = await bare();
  await base();
  const button = box.querySelector('#save');
  for (const css of ['#save { min-block-size: 10px }', '@layer app { #save { min-block-size: 10px } }']) {
    expect(getComputedStyle(button).minBlockSize, `${ON}: CONTROL`).to.equal('24px');
    const style = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
    expect(getComputedStyle(button).minBlockSize, `${ON}: ${css}`).to.equal('10px');
    style.remove();
  }
});
