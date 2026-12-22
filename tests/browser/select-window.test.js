/**
 * **A long select in the three engines** (`@vera-components/select/window`): the rows drawn, the end reached by scrolling,
 * the view held still while rows above it change size, and no drift through a grouped list. Booleans and numbers only.
 */
import { expect } from '@esm-bundle/chai';
import { microtask, setRenderScheduler, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '../../packages/components/select/dist/development/vera-select.js';
import { fontOptions, quoteFamily } from '../../packages/components/select/dist/development/vera-select-fonts.js';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer, styles]);

const many = (count, groups = 0) =>
  Array.from({ length: count }, (_, i) => ({
    label: `Option ${i}`,
    value: `v${i}`,
    ...(groups > 0 ? { group: `Group ${Math.floor(i / (count / groups))}` } : {}),
  }));

/**
 * Rows of a fractional height, as Linux's fonts draw them (29.29 px on CI): every case below that ran only on rows of the
 * built-in 32 px also runs on these, where 11 search results overflow the view by a few pixels and Firefox's observer
 * and rect give a row's size as different fractions. The padding is through `::part`, so it adds to whatever the
 * element writes. null: the built-in size.
 */
const HEIGHTS = [null, '4.355px'];
const padded = async (pad, run) => {
  const style = pad === null ? null : document.head.appendChild(document.createElement('style'));
  if (style !== null) style.textContent = `vera-select::part(option) { padding-block: ${pad} }`;
  try {
    await run();
  } finally {
    style?.remove();
  }
};
const sized = (pad) => (pad === null ? '' : `, rows of a fractional height (padded ${pad}, as Linux draws them)`);

let box;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());

/** `how`: the element's own trigger in its shadow root (the default), the page's `<button slot="trigger">`, or light mode. */
const place = async (options, how = 'own') => {
  const made = document.createElement('vera-select');
  if (how === 'light') made.setAttribute('light', '');
  if (how === 'slotted') made.innerHTML = '<button slot="trigger">Pick</button>';
  const select = box.appendChild(made);
  select.options = options;
  const root = how === 'light' ? select : select.shadowRoot;
  await until(() => root.querySelector('[part="gap"]') !== null, 'the window drew', 4000);
  const list = root.querySelector('[part="list"]');
  const drawn = () => [...root.querySelectorAll('[part="option"]')];
  const row = (index) => root.querySelector(`[part="option"][data-index="${index}"]`);
  /**
   * Where a row is in the view: from the list's top edge, as the reader sees it, not from the page's. The menu may still be
   * settling on the page a few frames after it opens: on WebKit its top read 48.2 px, then 49, while no row moved in the
   * list, and a row read from the page's top "moved" 0.78 px with the view held still (Windows, rows of a fractional height).
   */
  const inView = (option) => option.getBoundingClientRect().top - list.getBoundingClientRect().top;
  return { select, root, list, drawn, row, inView };
};

it('1,500 options: the first open draws a window, and the list is as tall as every row', async () => {
  const { select, list, drawn } = await place(many(1500));
  select.open();
  await frames(1);
  const first = drawn().length;
  await frames(3);
  expect(first > 0 && first <= 100, `${ON}: drew ${first} rows on the first frame`).to.equal(true);
  expect(drawn().length <= 100, `${ON}: drew ${drawn().length} rows`).to.equal(true);
  /** CONTROL: the gaps stand for the rows not drawn. */
  expect(list.scrollHeight > 1500 * 10, `${ON}: scrollHeight ${list.scrollHeight}`).to.equal(true);
});

it('scrolling to the end draws the last row, in view', async () => {
  const { select, list, row } = await place(many(1500));
  select.open();
  await frames(2);
  for (let i = 0; i < 10 && row(1499) === null; i++) {
    list.scrollTop = list.scrollHeight;
    await frames(3);
  }
  const last = row(1499);
  expect(last !== null, `${ON}: the last row is drawn`).to.equal(true);
  const r = last.getBoundingClientRect();
  const l = list.getBoundingClientRect();
  expect(r.bottom <= l.bottom + 1 && r.top >= l.top - 1, `${ON}: in view (${r.top}..${r.bottom} in ${l.top}..${l.bottom})`).to.equal(true);
});

it('rows above the view grow: the row at the top edge of the view stays within 1 px', async () => {
  const { select, list, drawn, inView } = await place(many(1500));
  select.open();
  await frames(2);
  list.scrollTop = 8000;
  await frames(4);
  const l = list.getBoundingClientRect();
  /** The row the top edge cuts, as scroll anchoring keeps it: its own growth moves the rows below it, not it. */
  const seen = drawn().find((option) => option.getBoundingClientRect().bottom > l.top);
  const index = Number(seen.getAttribute('data-index'));
  const above = drawn().filter((option) => Number(option.getAttribute('data-index')) < index);
  expect(above.length > 0, `${ON}: CONTROL: drawn rows above the view`).to.equal(true);
  const at = inView(seen);
  for (const option of above) option.style.minHeight = '80px';
  await frames(4);
  /** CONTROL: they did grow. */
  expect(above[0].getBoundingClientRect().height >= 79, `${ON}: grew`).to.equal(true);
  const now = seen.isConnected ? inView(seen) : Number.NaN;
  expect(Math.abs(now - at) <= 1, `${ON}: moved from ${at} to ${now}`).to.equal(true);
});

it('rows above the view grow in five steps: the row at the top edge stays within 1 px (WebKit scrolls in whole pixels)', async () => {
  const { select, list, drawn, inView } = await place(many(1500));
  select.open();
  await frames(2);
  list.scrollTop = 8000;
  await frames(4);
  const l = list.getBoundingClientRect();
  const seen = drawn().find((option) => option.getBoundingClientRect().bottom > l.top);
  const index = Number(seen.getAttribute('data-index'));
  const above = drawn().filter((option) => Number(option.getAttribute('data-index')) < index);
  expect(above.length > 0, `${ON}: CONTROL: drawn rows above the view`).to.equal(true);
  const at = inView(seen);
  const base = above[0].getBoundingClientRect().height;
  /** Fractional steps, so each correction has a fraction for a whole-pixel scroll to round. */
  for (let step = 1; step <= 5; step++) {
    for (const option of above) option.style.minHeight = `${base + step * 10.3}px`;
    await frames(3);
  }
  expect(above[0].getBoundingClientRect().height >= base + 50, `${ON}: CONTROL: grew`).to.equal(true);
  const now = seen.isConnected ? inView(seen) : Number.NaN;
  expect(Math.abs(now - at) <= 1, `${ON}: moved from ${at} to ${now} over five steps`).to.equal(true);
});

for (const pad of HEIGHTS)
it(`a search from far down the list starts the results at their top; with no search the view stays${sized(pad)}`, () => padded(pad, async () => {
  const { select, list, row, root } = await place(many(1500));
  select.setAttribute('searchable', '');
  select.open();
  await frames(2);
  /** Far enough for a three-digit row at the top edge on rows from 25 px to 44 px (indexes 100 to 999 give an 11-row query). */
  list.scrollTop = 20000;
  await frames(4);
  const l = list.getBoundingClientRect();
  const held = [...root.querySelectorAll('[part="option"]')].find((option) => option.getBoundingClientRect().bottom > l.top);
  const index = Number(held.getAttribute('data-index'));
  expect(index >= 100 && index < 1000, `${ON}: CONTROL: a row far down is at the top edge (${index})`).to.equal(true);
  const far = list.scrollTop;
  expect(far > 10000, `${ON}: CONTROL: far down (${far})`).to.equal(true);
  await frames(6);
  expect(Math.abs(list.scrollTop - far) <= 1, `${ON}: CONTROL: no search, the view stays (${far} -> ${list.scrollTop})`).to.equal(true);
  /** The held row's label less its last digit: "Option 82" and "Option 820" to "Option 829", 11 rows, the held one among them. */
  const query = `Option ${Math.floor(index / 10)}`;
  const search = root.querySelector('[part="search"]');
  search.value = query;
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await until(() => root.querySelectorAll('[part="option"]').length === 11, 'the 11 matches', 4000);
  await frames(4);
  expect(list.scrollTop, `${ON}: at the top`).to.equal(0);
  expect(row(0) !== null && row(0).textContent.includes(query), `${ON}: the first match drawn`).to.equal(true);
}));

it('a second search with as many matches as the first starts its results at their top too', async () => {
  const { select, list, row, root } = await place(many(1500));
  select.setAttribute('searchable', '');
  select.open();
  await frames(2);
  const search = root.querySelector('[part="search"]');
  const ask = async (query) => {
    search.value = query;
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await frames(4);
  };
  /** "Option 1" matches 1, 10-19, 100-199 and 1000-1499: 612. "Option 2" matches 2, 20-29 and 200-299: 111. */
  await ask('Option 1');
  const first = root.querySelectorAll('[part="option"][aria-setsize]')[0]?.getAttribute('aria-setsize');
  list.scrollTop = 6000;
  await frames(4);
  expect(list.scrollTop > 5000, `${ON}: CONTROL: scrolled into the first results`).to.equal(true);
  /** "Option 3" matches as many as "Option 2"; the scroll is in "Option 2"'s results. */
  await ask('Option 2');
  list.scrollTop = 2000;
  await frames(4);
  const size = root.querySelectorAll('[part="option"][aria-setsize]')[0]?.getAttribute('aria-setsize');
  await ask('Option 3');
  expect(root.querySelectorAll('[part="option"][aria-setsize]')[0]?.getAttribute('aria-setsize'), `${ON}: CONTROL: as many matches`).to.equal(size);
  expect(first !== size, `${ON}: CONTROL: the first search had another count`).to.equal(true);
  expect(list.scrollTop, `${ON}: at the top`).to.equal(0);
  expect(row(0) !== null && row(0).textContent.includes('Option 3'), `${ON}: the first match drawn`).to.equal(true);
});

it('options added at the end, as a list that loads more does: the view stays where the reader is', async () => {
  const { select, list, root, inView } = await place(many(1500));
  select.open();
  await frames(2);
  list.scrollTop = 20000;
  await frames(4);
  const l = list.getBoundingClientRect();
  const held = [...root.querySelectorAll('[part="option"]')].find((option) => option.getBoundingClientRect().bottom > l.top);
  const at = inView(held);
  select.options = many(1600);
  await frames(6);
  expect(held.isConnected, `${ON}: CONTROL: the held row is still drawn`).to.equal(true);
  expect(Math.abs(inView(held) - at) <= 1, `${ON}: moved from ${at} to ${inView(held)}`).to.equal(true);
});

it('options added at the end, rows taller than the built-in estimate (as Linux draws them): the view stays where the reader is', async () => {
  /** Rows of the estimate's own size pass whatever a new count does to the sizes measured: these are not that size. */
  const tall = document.head.appendChild(document.createElement('style'));
  tall.textContent = 'vera-select::part(option) { min-height: 40px }';
  try {
    const { select, list, root, inView } = await place(many(1500));
    select.open();
    await frames(2);
    list.scrollTop = 20000;
    await frames(4);
    const l = list.getBoundingClientRect();
    const held = [...root.querySelectorAll('[part="option"]')].find((option) => option.getBoundingClientRect().bottom > l.top);
    expect(held.getBoundingClientRect().height >= 39, `${ON}: CONTROL: rows are taller (${held.getBoundingClientRect().height})`).to.equal(true);
    const at = inView(held);
    select.options = many(1600);
    await frames(6);
    expect(held.isConnected, `${ON}: the held row is still drawn`).to.equal(true);
    expect(Math.abs(inView(held) - at) <= 1, `${ON}: moved from ${at} to ${inView(held)}`).to.equal(true);
  } finally {
    tall.remove();
  }
});

it('grouped: down to the end and back, the first row is at the top again, and a group has its heading where its first row is drawn', async () => {
  const { select, list, row, root } = await place(many(1500, 3));
  select.open();
  await frames(2);
  for (let top = 0; top < list.scrollHeight; top += 3000) {
    list.scrollTop = top;
    await frames(2);
    for (const group of root.querySelectorAll('[part="group"]')) {
      const first = group.querySelector('[part="option"]');
      const starts = Number(first.getAttribute('data-index')) % 500 === 0;
      expect((group.querySelector('[part="group-label"]') !== null) === starts, `${ON}: the heading at ${top}`).to.equal(true);
    }
  }
  list.scrollTop = 0;
  await until(() => row(0) !== null, 'the first row again', 4000);
  await frames(2);
  const first = row(0).getBoundingClientRect().top;
  const label = root.querySelector('[part="group-label"]').getBoundingClientRect().bottom;
  expect(Math.abs(first - label) <= 1, `${ON}: the first row sits under its heading (${first} vs ${label})`).to.equal(true);
});

for (const pad of HEIGHTS)
it(`a scroll redraw measures once or twice, and an idle list not at all${sized(pad)}`, () => padded(pad, async () => {
  const { select, list } = await place(many(1500));
  select.open();
  await frames(4);
  let settles = 0;
  const own = list.querySelectorAll.bind(list);
  list.querySelectorAll = (selector) => {
    if (selector.includes('data-index')) settles++;
    return own(selector);
  };
  await frames(10);
  expect(settles, `${ON}: idle`).to.equal(0);
  list.scrollTop = 12000;
  await frames(6);
  /** CONTROL: the scroll drew other rows, so it measured. */
  expect(settles >= 1 && settles <= 2, `${ON}: ${settles} settles`).to.equal(true);
  delete list.querySelectorAll;
}));

/** Whether `option` lies in the list's view, within a pixel. */
const within = (list, option) => {
  const r = option.getBoundingClientRect();
  const l = list.getBoundingClientRect();
  return r.top >= l.top - 1 && r.bottom <= l.bottom + 1;
};

it('a scroll to the end in the open\'s first frame is the reader\'s: the last row is drawn in view, not the list\'s top again', async () => {
  /**
   * The open's place is written in the settle after it, which the window queues as a microtask: a scroll made in between,
   * as soon as the first row shows, was written over, the list went back to its top and its last row was never drawn
   * (Chromium and Firefox, macOS: every windowed build). No frame passes between the first row and the scroll.
   */
  const { select, list, row } = await place(many(1500));
  select.open();
  await until(() => row(0)?.checkVisibility() === true, 'the first row', 4000);
  list.scrollTop = list.scrollHeight;
  await until(() => row(1499)?.checkVisibility() === true, 'the last row after the reader scrolled to the end', 2000);
  await frames(3);
  expect(within(list, row(1499)), `${ON}: the last row is in view (scrollTop ${list.scrollTop} of ${list.scrollHeight})`).to.equal(true);
});

/**
 * A small scroll in the open's first frames, the row the open shows still in view: the reader's too, so it holds. The
 * reader scrolls the moment the row the open shows is drawn, before the window's settle has placed it, and nothing is
 * written over the reader's place afterwards.
 */
const holds = async (select, list, row, index, by) => {
  select.open();
  await until(() => row(index)?.checkVisibility() === true, `row ${index}`, 4000);
  list.scrollTop += by;
  const read = list.scrollTop;
  const r = row(index).getBoundingClientRect();
  const l = list.getBoundingClientRect();
  expect(r.bottom > l.top && r.top < l.bottom, `${ON}: CONTROL: the list scrolled to ${read} and row ${index} is still in view`).to.equal(true);
  await frames(6);
  expect(Math.abs(list.scrollTop - read) <= 1, `${ON}: the reader's place holds (${list.scrollTop}, scrolled to ${read})`).to.equal(true);
};

/**
 * **A key that moves the active row far from the end, after the reader scrolled to the end, brings the row into view.**
 * The end is kept as rows near it change size; a move the reader's key made is not the window's, and is where the list
 * is now. Kept at the end instead, the list stayed there and the active row was 11,645 px above the view (Chromium, macOS,
 * a list of fonts; every engine). The row is checked by its rect against the list's, since a row clipped by the list's
 * scroll still reads as visible.
 */
for (const [key, target, label] of [['z', 1200, 'type-ahead'], ['Home', 0, 'Home']])
  it(`scrolled to the end, then ${label}: the active row is in the list's view`, async () => {
    const options = many(1500).map((option, i) => (i === 1200 ? { ...option, label: 'Zeta' } : option));
    const { select, root, list, row } = await place(options);
    select.open();
    await frames(2);
    /** The active row off row 0 first, so Home moves it; Home on the row already active is the next row's case. */
    root.querySelector('[part="trigger"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    await frames(2);
    for (let i = 0; i < 10 && row(1499) === null; i++) {
      list.scrollTop = list.scrollHeight;
      await frames(3);
    }
    expect(row(1499) !== null && row(target)?.hasAttribute('data-active') !== true, `${ON}: CONTROL: at the end, the last row drawn, row ${target} not active yet`).to.equal(true);
    root.querySelector('[part="trigger"]').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await until(() => row(target)?.hasAttribute('data-active') === true, `row ${target} active`, 4000);
    await frames(6);
    const r = row(target)?.getBoundingClientRect();
    const l = list.getBoundingClientRect();
    expect(r !== undefined && r.bottom <= l.bottom + 1 && r.top >= l.top - 1, `${ON}: row ${target} in view (${r?.top}..${r?.bottom} in ${l.top}..${l.bottom}, scrollTop ${list.scrollTop})`).to.equal(true);
  });

/**
 * **Home and End show the first and last row when it is already the active one.** Setting the active row to the row it
 * was is no change, so the reveal that follows the active row did not run: scrolled to the end with nothing chosen, Home
 * left the list at the end, row 0 active and out of view. End is the mirror: the last row active, the reader back at the
 * top. Each key goes to the trigger, which keeps focus while a list with no search line is open: the element's own, the
 * page's slotted one (its key is handled on the page's button, then passes the trigger's slot), and light mode's.
 */
for (const [key, target, how] of [['Home', 0, 'own'], ['End', 1499, 'own'], ['Home', 0, 'slotted'], ['Home', 0, 'light']])
  it(`${key} on the row already active (${how} trigger): row ${target} is in the list's view`, async () => {
    const { select, root, list, row } = await place(many(1500), how);
    const trigger = how === 'slotted' ? select.querySelector('[slot="trigger"]') : root.querySelector('[part="trigger"]');
    select.open();
    await frames(2);
    if (key === 'End') {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
      await until(() => row(1499)?.hasAttribute('data-active') === true, 'row 1499 active', 4000);
      for (let i = 0; i < 10 && list.scrollTop > 0; i++) {
        list.scrollTop = 0;
        await frames(3);
      }
    } else
      for (let i = 0; i < 10 && row(1499) === null; i++) {
        list.scrollTop = list.scrollHeight;
        await frames(3);
      }
    const far = key === 'End' ? list.scrollTop === 0 : row(1499) !== null;
    expect(far && row(target)?.hasAttribute('data-active') === true && !within(list, row(target)), `${ON}: CONTROL: row ${target} active and out of view (scrollTop ${list.scrollTop})`).to.equal(true);
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await frames(6);
    const r = row(target)?.getBoundingClientRect();
    const l = list.getBoundingClientRect();
    expect(r !== undefined && r.bottom <= l.bottom + 1 && r.top >= l.top - 1, `${ON}: row ${target} in view (${r?.top}..${r?.bottom} in ${l.top}..${l.bottom}, scrollTop ${list.scrollTop})`).to.equal(true);
  });

/**
 * **The whole last row, not all but a fraction of it.** An engine keeps a scroll to whole pixels in its own way (WebKit
 * truncates, Chromium rounds), so a reveal by the exact distance left the row cut at the list's edge: by 0.625 px here on
 * WebKit, by 0.25 px on Chromium, and by up to 1 px on rows of the built-in size, where the row above failed now and then.
 */
for (const pad of ['4.3px', '4.355px'])
  it(`End shows the whole last row${sized(pad)}`, () =>
    padded(pad, async () => {
      const { select, root, list, row } = await place(many(1500));
      select.open();
      await frames(2);
      const past = () => row(1499).getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
      const end = () => root.querySelector('[part="trigger"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
      end();
      await until(() => row(1499)?.hasAttribute('data-active') === true, 'row 1499 active', 4000);
      for (let i = 0; i < 10 && list.scrollTop > 0; i++) {
        list.scrollTop = 0;
        await frames(3);
      }
      expect(past() > 1000, `${ON}: CONTROL: row 1499 far below the view (${past()})`).to.equal(true);
      end();
      await frames(6);
      /** 0.02: a rect's own rounding, 45,000 px down the list. */
      expect(past() <= 0.02 && past() > -2, `${ON}: row 1499 ends ${past()} px past the list's edge`).to.equal(true);
    }));

/**
 * **An arrow to a row out of the view shows the whole row, whichever edge it comes in by.** Twelve rows each way, so the
 * gaps end in many fractions: Chromium rounds a scroll to a pixel, which cut some at either edge, and WebKit truncates it,
 * which cut them at the bottom. No window here (120 options), so the reveal is the only thing that scrolls.
 */
for (const [key, first, edge] of [['ArrowDown', 'Home', 'bottom'], ['ArrowUp', 'End', 'top']])
  it(`${key} shows the whole row at the ${edge} edge${sized('4.355px')}`, () =>
    padded('4.355px', async () => {
      const select = box.appendChild(document.createElement('vera-select'));
      select.options = many(120);
      const root = select.shadowRoot;
      await until(() => root.querySelectorAll('[part="option"]').length === 120, 'every row drawn', 4000);
      const list = root.querySelector('[part="list"]');
      const press = (name) => root.querySelector('[part="trigger"]').dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
      const past = () => {
        const [r, l] = [root.querySelector('[data-active]').getBoundingClientRect(), list.getBoundingClientRect()];
        return edge === 'bottom' ? r.bottom - l.bottom : l.top - r.top;
      };
      select.open();
      await frames(2);
      press(first);
      for (let i = 0; i < 20; i++) press(key);
      await frames(3);
      const cut = [];
      for (let i = 0; i < 12; i++) {
        list.scrollTop = edge === 'bottom' ? 0 : list.scrollHeight;
        await frames(2);
        expect(past() > 100, `${ON}: CONTROL: the active row is out of view (${past()})`).to.equal(true);
        press(key);
        await frames(2);
        const by = past();
        expect(by > -2, `${ON}: scrolled ${-by} px too far`).to.equal(true);
        if (by > 0.02) cut.push(by.toFixed(3));
      }
      expect(cut.length === 0, `${ON}: ${cut.length} of 12 rows cut at the ${edge} edge, by ${cut.join(', ')} px`).to.equal(true);
    }));

/**
 * **A page's smooth scroll is let finish.** Under `scroll-behavior: smooth` a position reads back where it was, so far
 * short of what was written; taking that for a rounding and adding a pixel would point the scroll at the next pixel.
 */
it('a list the page scrolls smoothly still arrives at the row an End key goes to', async () => {
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = 'vera-select::part(list) { scroll-behavior: smooth }';
  try {
    const select = box.appendChild(document.createElement('vera-select'));
    select.options = many(120);
    const root = select.shadowRoot;
    await until(() => root.querySelectorAll('[part="option"]').length === 120, 'every row drawn', 4000);
    const list = root.querySelector('[part="list"]');
    select.open();
    await frames(2);
    expect(getComputedStyle(list).scrollBehavior, `${ON}: CONTROL: the page's rule reaches the list`).to.equal('smooth');
    const past = () => root.querySelector('[data-index="119"]').getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
    expect(past() > 1000, `${ON}: CONTROL: the last row is far below the view (${past()})`).to.equal(true);
    root.querySelector('[part="trigger"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
    await until(() => past() <= 1, 'the last row in view', 4000);
  } finally {
    style.remove();
  }
});

/** At the end, the list's own changes keep the end: options added there leave the reader at the new end (the window's
 * move, not the reader's, so the end is not read again). A guard beside the rows above. */
it('scrolled to the end, then options added at the end: the new last row is in the list\'s view', async () => {
  const { select, list, row } = await place(many(1500));
  select.open();
  await frames(2);
  for (let i = 0; i < 10 && row(1499) === null; i++) {
    list.scrollTop = list.scrollHeight;
    await frames(3);
  }
  expect(row(1499) !== null, `${ON}: CONTROL: at the end, the last row drawn`).to.equal(true);
  select.options = many(1600);
  await frames(8);
  const r = row(1599)?.getBoundingClientRect();
  const l = list.getBoundingClientRect();
  expect(r !== undefined && r.bottom <= l.bottom + 1 && r.top >= l.top - 1, `${ON}: row 1599 in view (${r?.top}..${r?.bottom} in ${l.top}..${l.bottom})`).to.equal(true);
});

it('scrolled to the end and closed, then a row far up chosen: the reopen shows it in the list\'s view', async () => {
  const { select, list, row } = await place(many(1500));
  select.open();
  await frames(2);
  for (let i = 0; i < 10 && row(1499) === null; i++) {
    list.scrollTop = list.scrollHeight;
    await frames(3);
  }
  expect(row(1499) !== null, `${ON}: CONTROL: at the end, the last row drawn`).to.equal(true);
  select.close();
  await frames(2);
  select.value = 'v300';
  select.open();
  await until(() => row(300) !== null, 'row 300 drawn', 4000);
  await frames(6);
  const r = row(300).getBoundingClientRect();
  const l = list.getBoundingClientRect();
  expect(r.bottom <= l.bottom + 1 && r.top >= l.top - 1, `${ON}: row 300 in view (${r.top}..${r.bottom} in ${l.top}..${l.bottom}, scrollTop ${list.scrollTop})`).to.equal(true);
});

it('nothing chosen: a 10 px scroll in the open\'s first frame holds', async () => {
  const { select, list, row } = await place(many(1500));
  await holds(select, list, row, 0, 10);
});

it('nothing chosen: a 10 px scroll in the open\'s first frame, then the active row moves, holds', async () => {
  /** The open's read is taken once, at the open: an active row moving after the reader scrolled does not take it again. */
  const { select, root, list, row } = await place(many(1500));
  select.open();
  await until(() => row(0)?.checkVisibility() === true, 'row 0', 4000);
  list.scrollTop += 10;
  const read = list.scrollTop;
  const activeIndex = () => root.querySelector('[part="option"][data-active]')?.dataset.index ?? 'none';
  const before = activeIndex();
  root.querySelector('[part="trigger"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
  await Promise.resolve();
  expect(read > 0 && activeIndex() !== before, `${ON}: CONTROL: scrolled to ${read}, the active row moved (${before} to ${activeIndex()})`).to.equal(true);
  await frames(6);
  expect(Math.abs(list.scrollTop - read) <= 1, `${ON}: the reader's place holds (${list.scrollTop}, scrolled to ${read})`).to.equal(true);
});

it('a row chosen mid-list: a 60 px scroll up in the open\'s first frame holds', async () => {
  const { select, list, row } = await place(many(1500));
  select.value = 'v700';
  await frames(2);
  await holds(select, list, row, 700, -60);
});

/** A short list (no window) scrolled to 100, then made long while open; `readAfterSwap` adds one layout read right after the swap. */
const goesLong = async (readAfterSwap) => {
  const select = box.appendChild(document.createElement('vera-select'));
  select.options = many(150);
  const root = select.shadowRoot;
  const row = (index) => root.querySelector(`[part="option"][data-index="${index}"]`);
  select.open();
  await until(() => row(0)?.checkVisibility() === true, 'the short list', 4000);
  await frames(2);
  const list = root.querySelector('[part="list"]');
  list.scrollTop = 100;
  const read = list.scrollTop;
  await frames(2);
  select.options = many(1500);
  const forced = readAfterSwap ? list.scrollTop : null;
  await until(() => root.querySelector('[part="gap"]') !== null, 'the window drew', 4000);
  await frames(6);
  expect(read > 0, `${ON}: CONTROL: the short list scrolled (${read})`).to.equal(true);
  expect(root.querySelector('[part="list"]') === list, `${ON}: CONTROL: the list is the same node`).to.equal(true);
  return { read, at: list.scrollTop, forced };
};

it('a list that goes long while open stays where the reader left it', async () => {
  /** The window first sees this list open; where it is is the reader's, not an open to place. */
  const { read, at } = await goesLong(false);
  expect(Math.abs(at - read) <= 1, `${ON}: the list stays (${at}, the reader at ${read})`).to.equal(true);
});

it('CONTROL: with one layout read in the page right after the swap, a list that goes long while open stays, on every engine', async () => {
  /**
   * Windows Playwright WebKit drops a list's place when its content is replaced and nothing reads its layout first
   * (BROWSER-LEDGER); one read keeps it. This row shows that read keeping it on every engine, so the row above, red there
   * without the select's own read, is reading that behavior and not another loss.
   */
  const { read, at, forced } = await goesLong(true);
  expect(forced === read, `${ON}: CONTROL: the place right after the swap (${forced}) is the reader's (${read})`).to.equal(true);
  expect(Math.abs(at - read) <= 1, `${ON}: the list stays (${at}, the reader at ${read})`).to.equal(true);
});

it('a row chosen far down is placed again at a reopen after the reader scrolled elsewhere and closed', async () => {
  /** What the open read the last time (a reused list) must not make a reopen with no scroll read as the reader's scroll. */
  const { select, list, row } = await place(many(1500));
  select.value = 'v1200';
  await frames(2);
  select.open();
  await until(() => row(1200) !== null && within(list, row(1200)), 'the chosen row at the first open', 4000);
  list.scrollTop = Math.round(list.scrollHeight / 2);
  await frames(4);
  expect(within(list, row(1200)), `${ON}: CONTROL: the scroll moved the chosen row out of view`).to.equal(false);
  select.close();
  await frames(3);
  select.open();
  await until(() => row(1200) !== null && within(list, row(1200)), 'the chosen row at the reopen', 4000);
  await frames(3);
  expect(within(list, row(1200)), `${ON}: the chosen row is in view at the reopen`).to.equal(true);
});

it('with no row chosen, a reopen after the reader scrolled halfway and closed starts at the list\'s top', async () => {
  const { select, list, row } = await place(many(1500));
  select.open();
  await until(() => row(0)?.checkVisibility() === true, 'the first row', 4000);
  await frames(4);
  list.scrollTop = Math.round(list.scrollHeight / 2);
  await frames(4);
  expect(list.scrollTop > 1000, `${ON}: CONTROL: the list scrolled (${list.scrollTop})`).to.equal(true);
  select.close();
  await frames(3);
  select.open();
  await until(() => row(0) !== null && within(list, row(0)), 'the first row at the reopen', 4000);
  await frames(3);
  expect(list.scrollTop < 1 && within(list, row(0)), `${ON}: the reopen starts at the top (scrollTop ${list.scrollTop})`).to.equal(true);
});

it('grouped: a row chosen far down is in view at the open', async () => {
  const { select, list, row } = await place(many(1500, 3));
  select.value = 'v1200';
  await frames(2);
  select.open();
  await until(() => row(1200) !== null, 'the chosen row', 4000);
  await frames(3);
  const r = row(1200).getBoundingClientRect();
  const l = list.getBoundingClientRect();
  expect(r.top >= l.top - 1 && r.bottom <= l.bottom + 1, `${ON}: ${r.top}..${r.bottom} in ${l.top}..${l.bottom}`).to.equal(true);
});

it('grouped, rows taller than the built-in estimate (as Linux draws them): a row chosen far down is in view at the open', async () => {
  /** The open places the row from estimated sizes; rows drawn above it then measure their own, which must not move it out. */
  const tall = document.head.appendChild(document.createElement('style'));
  tall.textContent = 'vera-select::part(option) { min-height: 44px }';
  try {
    const { select, list, row } = await place(many(1500, 3));
    select.value = 'v1200';
    await frames(2);
    select.open();
    await until(() => row(1200) !== null, 'the chosen row', 4000);
    await frames(3);
    expect(row(1200).getBoundingClientRect().height >= 43, `${ON}: CONTROL: rows are taller (${row(1200).getBoundingClientRect().height})`).to.equal(true);
    const r = row(1200).getBoundingClientRect();
    const l = list.getBoundingClientRect();
    expect(r.top >= l.top - 1 && r.bottom <= l.bottom + 1, `${ON}: ${r.top}..${r.bottom} in ${l.top}..${l.bottom}`).to.equal(true);
  } finally {
    tall.remove();
  }
});

/**
 * **The rows in sight are read before any is drawn**: a draw sets a font, and a read after it lays the page out again
 * with that font. Interleaved, a jump far down a list of fonts ran 16 forced layouts in one callback (7.4 ms before the
 * frame, 4.1 ms of it looking up fonts; Chromium, macOS). Every read of a preview's visibility and every font written are
 * logged in order, each observer callback opened by a mark: in one callback, no read follows a write (a write in one callback
 * and a read in the next are separate tasks, and right).
 */
it('a long select of fonts: in one sight callback every row is read before any font is written', async () => {
  const log = [];
  const read = Element.prototype.checkVisibility;
  const write = CSSStyleDeclaration.prototype.setProperty;
  const Observer = window.IntersectionObserver;
  window.IntersectionObserver = class extends Observer {
    constructor(callback, options) {
      super((...args) => {
        log.push('|');
        return callback(...args);
      }, options);
    }
  };
  Element.prototype.checkVisibility = function (...args) {
    if (this.tagName === 'SPAN') log.push('R');
    return read.apply(this, args);
  };
  CSSStyleDeclaration.prototype.setProperty = function (name, ...args) {
    if (name === 'font-family') log.push('W');
    return write.call(this, name, ...args);
  };
  try {
    const { select } = await place(fontOptions(many(400).map((option) => ({ ...option, value: `"Vera ${option.value}", serif` }))));
    await frames(2);
    log.length = 0;
    select.open();
    await until(() => log.includes('W'), 'CONTROL: a font written', 4000);
    await frames(4);
    const order = log.join('');
    const callbacks = order.split('|');
    const busy = callbacks.filter((one) => one.split('R').length - 1 > 3 && one.split('W').length - 1 > 3);
    expect(busy.length > 0, `${ON}: CONTROL: a callback with more than 3 reads and 3 writes (${order})`).to.equal(true);
    expect(callbacks.filter((one) => /W+R/.test(one)).length, `${ON}: callbacks with a read after a write (${order})`).to.equal(0);
  } finally {
    window.IntersectionObserver = Observer;
    Element.prototype.checkVisibility = read;
    CSSStyleDeclaration.prototype.setProperty = write;
  }
});

it('a long select of fonts: the open asks only for faces in sight, and the last once it is scrolled to', async () => {
  const COUNT = 400;
  const id = Math.random().toString(36).slice(2);
  const faces = Array.from({ length: COUNT }, (_, i) => new FontFace(`Vera ${i} ${id}`, `url(/no-font-${id}-${i}.woff2)`));
  for (const face of faces) {
    face.loaded.catch(() => {});
    document.fonts.add(face);
  }
  try {
    const { select, list, row } = await place(fontOptions(faces.map((_, i) => ({ label: `Vera ${i}`, value: `${quoteFamily(`Vera ${i} ${id}`)}, serif` }))));
    const asked = () => faces.filter(({ status }) => status !== 'unloaded').length;
    await frames(2);
    expect(asked(), `${ON}: closed`).to.equal(0);
    select.open();
    await until(() => asked() > 0, 'CONTROL: the first in sight', 4000);
    await frames(4);
    expect(asked() < 100, `${ON}: asked ${asked()} of ${COUNT}`).to.equal(true);
    for (let i = 0; i < 10 && row(COUNT - 1) === null; i++) {
      list.scrollTop = list.scrollHeight;
      await frames(3);
    }
    await until(() => faces.at(-1).status !== 'unloaded', 'the last, in sight', 4000);
  } finally {
    for (const face of faces) document.fonts.delete(face);
  }
});

/**
 * **A scroll is read against the prices it was made in.** A list of fonts whose rows are taller than the built-in estimate
 * (40 px on macOS, 32 estimated; pinned here at 40 px, so they are on every OS) has the open's first
 * measure price every row again, and the list takes its new total only
 * when the draw after that runs. A page busy enough to put that draw off (as the race's page did, on Chromium) lets a
 * reader scroll the old list in between. These rows put the draw off with a scheduler that holds it, scroll, then let it
 * run; each says first that the draw was held and the list still had its old total (CONTROL).
 */
/**
 * Rows of `px` on every OS, whatever its fonts draw: the open's first measure always prices them again (32 is the
 * estimate). 40 px makes the list longer; 24 px makes it shorter, and the engine pulls a reader past the new end back to
 * it before the window reads the place (Chromium's plain rows measured 30.5 px in the race's page, and the end was lost).
 */
const tall = async (run, px = 40) => {
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = `vera-select::part(option) { box-sizing: border-box; block-size: ${px}px; overflow: hidden }`;
  try {
    await run();
  } finally {
    style.remove();
  }
};
const fontList = (count) => fontOptions(Array.from({ length: count }, (_, i) => ({ label: `Row ${i}`, value: `"Vera gap ${i}", serif` })));
/** Answers the row the old list had at the reader's place: the rows drawn, as they measured, then the gap below them at
 *  the built-in 32 px a row not yet measured is priced at. */
const scrollInGap = async (select, root, list, to) => {
  select.open();
  const before = list.scrollHeight;
  const held = [];
  let cut = -1;
  setRenderScheduler((run) => held.push(run));
  try {
    await frames(2);
    expect(held.length > 0 && list.scrollHeight === before, `${ON}: CONTROL: the re-price's draw was held (${held.length}) and the list kept ${before} (${list.scrollHeight})`).to.equal(true);
    list.scrollTop = to(before);
    const rows = [...root.querySelectorAll('[part="option"][data-index]')];
    const last = rows.at(-1);
    const below = list.scrollTop - (last.getBoundingClientRect().bottom - list.getBoundingClientRect().top + list.scrollTop);
    cut = below < 0 ? -1 : Number(last.dataset.index) + 1 + Math.floor(below / 32);
  } finally {
    setRenderScheduler(microtask);
    for (const run of held) run();
  }
  await frames(3);
  expect(list.scrollHeight !== before, `${ON}: CONTROL: the list took its new total (${list.scrollHeight})`).to.equal(true);
  return cut;
};

for (const px of [40, 24])
  it(`fonts, rows of ${px} px: a scroll to the end made while the re-priced list waits for its draw reaches the end, the last row in view`, () => tall(async () => {
  const { select, root, list, row, inView } = await place(fontList(1500));
  await scrollInGap(select, root, list, (height) => height);
  await until(() => row(1499) !== null, 'row 1499 drawn', 4000);
  const at = inView(row(1499));
  expect(at >= 0 && at + row(1499).getBoundingClientRect().height <= list.clientHeight + 1, `${ON}: row 1499 at ${at} of ${list.clientHeight}`).to.equal(true);
}, px));

for (const px of [40, 24])
  it(`fonts, rows of ${px} px: a scroll to the middle made while the re-priced list waits for its draw shows the row the reader's place cut, not the row the new prices put there`, () => tall(async () => {
  const { select, root, list, drawn, inView } = await place(fontList(1500));
  const cut = await scrollInGap(select, root, list, (height) => Math.round(height / 2));
  /** CONTROL: the reader's place is near the middle, far from where the new prices alone put it (about 600 at 40 px, 1,000 at 24). */
  expect(cut > 700 && cut < 800, `${ON}: CONTROL: the old list had row ${cut} at the middle`).to.equal(true);
  const top = drawn().find((option) => inView(option) + option.getBoundingClientRect().height > 0);
  const index = Number(top?.dataset.index);
  expect(Math.abs(index - cut) <= 2, `${ON}: the row at the top edge is ${index}, not ${cut}, the row the reader's place cut`).to.equal(true);
}, px));

it('fonts: a search typed while the re-priced list waits for its draw starts the results at their top', () => tall(async () => {
  const { select, root, list, row } = await place(fontList(1500));
  select.setAttribute('searchable', '');
  await frames(2);
  select.open();
  const before = list.scrollHeight;
  const held = [];
  setRenderScheduler((run) => held.push(run));
  try {
    await frames(2);
    expect(held.length > 0 && list.scrollHeight === before, `${ON}: CONTROL: the re-price's draw was held (${held.length}) and the list kept ${before}`).to.equal(true);
    const search = root.querySelector('[part="search"]');
    search.value = 'Row 14';
    search.dispatchEvent(new Event('input', { bubbles: true }));
  } finally {
    setRenderScheduler(microtask);
    for (const run of held) run();
  }
  await until(() => row(0)?.textContent.includes('Row 14'), 'the first match drawn', 4000);
  await frames(3);
  expect(list.scrollTop < 1 && row(0).textContent.includes('Row 14'), `${ON}: scrollTop ${list.scrollTop}, row 0 ${row(0)?.textContent.trim()}`).to.equal(true);
}));

/** Closed before the re-priced list is drawn, then opened again with nobody scrolling: the open's own place is exact. */
const closeInGap = async (select, list, scrollTo) => {
  select.open();
  const held = [];
  setRenderScheduler((run) => held.push(run));
  try {
    await frames(2);
    expect(held.length > 0, `${ON}: CONTROL: the re-price's draw was held (${held.length})`).to.equal(true);
    if (scrollTo !== undefined) list.scrollTop = scrollTo(list.scrollHeight);
    await frames(1);
    select.close();
  } finally {
    setRenderScheduler(microtask);
    for (const run of held) run();
  }
  await frames(3);
  select.open();
};

it('fonts: closed before the re-priced list is drawn, the next open places the chosen row exactly', () => tall(async () => {
  const { select, list, row, inView } = await place(fontList(1500));
  select.value = '"Vera gap 1200", serif';
  await frames(2);
  await closeInGap(select, list);
  await until(() => row(1200) !== null, 'row 1200 drawn', 4000);
  await frames(4);
  expect(Math.abs(inView(row(1200))) <= 1, `${ON}: row 1200 at ${inView(row(1200))}`).to.equal(true);
}));

/**
 * Not a stale-prices row: the settle the held draw's layout reports reads the old prices before the next open, and the
 * reader's scroll frame has already made their place the window's own (measured on Chromium, macOS). It pins that a
 * reopen with nothing chosen, after a scroll and a close in that frame, starts at the top.
 */
it('fonts: after a scroll and a close while the re-priced list waits for its draw, a reopen with nothing chosen starts at the top', () => tall(async () => {
  const { select, list, row } = await place(fontList(1500));
  await closeInGap(select, list, (height) => Math.round(height / 2));
  await until(() => row(0) !== null, 'row 0 drawn', 4000);
  await frames(4);
  expect(list.scrollTop < 1, `${ON}: scrollTop ${list.scrollTop}`).to.equal(true);
}));
