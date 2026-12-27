/**
 * **@vera-components/alert in the engines.** The served rows put markup in the page BEFORE the registration they test
 * (`defineAs`, the same code `.` runs), each beside one added after, which must be heard: a silent announcer cannot pass.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import '../../packages/components/alert/dist/development/vera-alert.js';
import { defineAs } from '../../packages/components/alert/dist/development/vera-alert-element.js';
import { frames, startsIn, until } from './until.js';

const said = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);
/** A sentinel for an absence: what is said after it is in the live region after it. */
const sentinel = async (text) => {
  const last = document.createElement('vera-alert');
  last.textContent = text;
  box.append(last);
  await until(() => said().includes(text), `"${text}"`, 3000);
};
const word = (node) => getComputedStyle(node, '::before').content;

let box;
const place = (markup) => {
  box.innerHTML = markup;
  return box.querySelector('vera-alert');
};
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
/** A message is written a moment after it is asked for, so a row waits for its own: the next one would hear them. */
afterEach(async () => {
  await sentinel('End of the row');
  box.remove();
  for (const live of document.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
});

describe('alert: development', () => {
  it('an English severity in a page of another language is warned about, inside a shadow root too', async () => {
    const heard = [];
    const { warn } = console;
    console.warn = (...args) => heard.push(String(args[0]));
    try {
      for (const [lang, inside] of [['fr', false], ['fr', true], ['en-GB', true]]) {
        box.lang = lang;
        box.replaceChildren(document.createElement('div'));
        const root = inside ? box.firstElementChild.attachShadow({ mode: 'open' }) : box.firstElementChild;
        root.innerHTML = '<vera-alert variant="warning" announce="none">Text</vera-alert>';
        await until(() => word(root.querySelector('vera-alert')) !== '', 'drawn', 3000);
        await frames(2);
        heard.push(`-- ${lang}${inside ? ', in a shadow root' : ''}`);
      }
    } finally {
      console.warn = warn;
      box.removeAttribute('lang');
    }
    const warned = heard.join('\n').split(/\n?-- .*\n?/).map((text) => /alert-language/.test(text));
    expect(warned.slice(0, 3), heard.join(' | ')).to.deep.equal([true, true, false]);
  });
});

describe('alert: speech', () => {
  it('served is silent, added after is said once with its severity once, and announce overrides both', async () => {
    box.innerHTML = '<alert-later variant="warning"><h3>Served</h3></alert-later><alert-later announce="polite"><p>Served and asked</p></alert-later>';
    defineAs('alert-later');
    const added = document.createElement('alert-later');
    added.setAttribute('variant', 'warning');
    added.innerHTML = '<h3>Full</h3><p>2% left.</p><button>Plans</button>';
    const quiet = document.createElement('alert-later');
    quiet.setAttribute('announce', 'none');
    quiet.textContent = 'Added and silent';
    box.append(quiet, added);
    await until(() => said().includes('Warning: Full 2% left.'), 'the added one', 3000);
    await sentinel('Last');
    expect(said()).to.have.members(['Served and asked', 'Warning: Full 2% left.', 'Last']);
  });

  it('connected hidden it waits, and is said when shown; a move is not news', async () => {
    const alert = document.createElement('vera-alert');
    alert.hidden = true;
    alert.textContent = 'Now';
    box.append(alert);
    await sentinel('One');
    expect(said()).to.deep.equal(['One']);
    alert.hidden = false;
    await until(() => said().includes('Now'), 'the shown one', 3000);
    const other = box.appendChild(document.createElement('div'));
    other.append(alert);
    await sentinel('Two');
    expect(said()).to.deep.equal(['One', 'Now', 'Two']);
  });
});

describe('alert: a change is not news', () => {
  it('a changed variant or word says nothing again (CONTROL: the first was said, and one shown again is)', async () => {
    const alert = document.createElement('vera-alert');
    alert.setAttribute('variant', 'warning');
    alert.textContent = 'Full';
    box.append(alert);
    await until(() => said().includes('Warning: Full'), 'CONTROL: the first', 3000);
    alert.setAttribute('variant', 'danger');
    await sentinel('One');
    alert.setAttribute('variant-label', 'Stop:');
    await sentinel('Two');
    expect(said()).to.deep.equal(['Warning: Full', 'One', 'Two']);
    alert.hidden = true;
    await frames();
    alert.hidden = false;
    await until(() => said().length === 4, 'CONTROL: shown again', 3000);
  });
});

describe('alert: what it says it is', () => {
  it('a group named by its heading, which carries the severity word; never a live region', async () => {
    const alert = place('<vera-alert variant="danger"><h3>Not saved</h3></vera-alert>');
    const heading = alert.querySelector('h3');
    expect(alert.getAttribute('role')).to.equal('group');
    expect(document.getElementById(alert.getAttribute('aria-labelledby')) === heading, 'named by its heading').to.equal(true);
    expect(alert.hasAttribute('aria-live')).to.equal(false);
    expect(word(heading)).to.contain('Error:');
    expect(heading.textContent, 'never copied').to.equal('Not saved');
    alert.setAttribute('variant', 'neutral');
    await until(() => !heading.hasAttribute('data-vera-alert-word'), 'the word to go', 3000);
    expect(word(heading)).to.equal('none');
  });

  it('a heading a framework renders after connect names it and takes the word; its id is given back at release (CONTROL: an id of the page\'s stays)', async () => {
    const alert = place('<vera-alert variant="danger"><p>Not saved</p></vera-alert>');
    expect([alert.hasAttribute('aria-labelledby'), alert.getAttribute('data-vera-alert-word')], 'CONTROL: no heading yet').to.deep.equal([false, 'Error:']);
    const heading = document.createElement('h3');
    heading.textContent = 'Not saved';
    alert.prepend(heading);
    await until(() => alert.hasAttribute('aria-labelledby'), 'named by the heading that came', 3000);
    expect(document.getElementById(alert.getAttribute('aria-labelledby')) === heading).to.equal(true);
    expect([heading.getAttribute('data-vera-alert-word'), alert.hasAttribute('data-vera-alert-word')]).to.deep.equal(['Error:', false]);
    heading.remove();
    await until(() => !alert.hasAttribute('aria-labelledby'), 'a name pointing nowhere taken off', 3000);
    expect(alert.getAttribute('data-vera-alert-word')).to.equal('Error:');
    alert.prepend(heading);
    await until(() => alert.hasAttribute('aria-labelledby'), 'named again', 3000);
    alert.remove();
    await until(() => !alert.hasAttribute('data-vera-alert'), 'the release', 3000);
    expect(heading.id, 'the id we gave is given back').to.equal('');
    const page = place('<vera-alert><h3 id="t">Here</h3></vera-alert>');
    page.remove();
    await until(() => !page.hasAttribute('data-vera-alert'), 'the release', 3000);
    expect(page.querySelector('h3').id, 'CONTROL').to.equal('t');
  });

  it('with no heading the word is on the box', () => {
    const alert = place('<vera-alert variant="success"><p>Done</p></vera-alert>');
    expect(alert.getAttribute('data-vera-alert-word')).to.equal('Success:');
    expect(alert.hasAttribute('aria-labelledby')).to.equal(false);
  });
});

it('development names a close button nobody can name, read as every component reads a name (CONTROL: a named one is not)', async () => {
  const warned = [];
  const before = console.warn;
  console.warn = (text) => warned.push(String(text));
  try {
    for (const close of ['<button data-vera-part="close" aria-label=""><svg aria-hidden="true"></svg></button>', '<button data-vera-part="close"><svg><title>Dismiss</title></svg></button>', '<button data-vera-part="close" aria-label="Dismiss">×</button>']) {
      place(`<vera-alert lang="en"><p>Hi</p>${close}</vera-alert>`);
      await frames(2);
    }
  } finally {
    console.warn = before;
  }
  expect(warned.filter((text) => text.includes('alert-close-name')).length).to.equal(1);
});

describe('alert: dismissing', () => {
  const CLOSE = '<button type="button" data-vera-part="close" aria-label="Dismiss">×</button>';
  it('is hidden, not removed, and a canceled press keeps it', async () => {
    const alert = place(`<vera-alert style="display:block">Gone ${CLOSE}</vera-alert>`);
    const heard = [];
    for (const type of ['beforealertclose', 'alertclose']) box.addEventListener(type, () => heard.push(type));
    const no = (event) => event.preventDefault();
    box.addEventListener('beforealertclose', no);
    alert.querySelector('button').click();
    expect(alert.hidden).to.equal(false);
    box.removeEventListener('beforealertclose', no);
    alert.querySelector('button').click();
    /** It goes out first: hidden once its motion ends (at once under reduced motion). */
    await until(() => alert.hidden, 'the alert to go', 3000);
    expect(alert.isConnected).to.equal(true);
    expect(heard).to.deep.equal(['beforealertclose', 'beforealertclose', 'alertclose']);
  });

  it('the look leaves a hidden alert hidden', () => {
    const alert = place('<vera-alert>Here</vera-alert>');
    expect(alert.getBoundingClientRect().height, 'CONTROL').to.be.greaterThan(0);
    alert.hidden = true;
    expect(alert.getBoundingClientRect().height).to.equal(0);
  });

  it('focus goes to the next control that can take it, else the one before', async () => {
    place(`<button id="before">b</button><vera-alert>One ${CLOSE}</vera-alert><button disabled>d</button><div inert><button>i</button></div><button style="display:none">n</button><button id="after">a</button>`);
    box.querySelector('[data-vera-part="close"]').focus();
    await sendKeys({ press: 'Enter' });
    expect(document.activeElement.id).to.equal('after');
    place(`<button id="before">b</button><vera-alert>Two ${CLOSE}</vera-alert>`);
    box.querySelector('[data-vera-part="close"]').focus();
    await sendKeys({ press: 'Enter' });
    expect(document.activeElement.id).to.equal('before');
  });

  it('a press from elsewhere moves no focus', () => {
    place(`<button id="mine">m</button><vera-alert>Three ${CLOSE}</vera-alert><button id="next">n</button>`);
    box.querySelector('#mine').focus();
    box.querySelector('[data-vera-part="close"]').click();
    expect(document.activeElement.id).to.equal('mine');
  });
});

it('alert: what it writes on itself is given back, and the author\'s own role and name stay', async () => {
  const marks = (node) => ['role', 'aria-labelledby', 'data-vera-alert'].map((name) => node.getAttribute(name));
  const alert = place('<vera-alert><h3 id="t">Here</h3></vera-alert>');
  expect(marks(alert), 'CONTROL').to.deep.equal(['group', 't', '']);
  alert.remove();
  await until(() => !alert.hasAttribute('data-vera-alert'), 'the release', 3000);
  expect(marks(alert)).to.deep.equal([null, null, null]);
  box.append(alert);
  await until(() => alert.getAttribute('role') === 'group', 'placed again', 3000);
  const own = place('<vera-alert role="note" aria-label="Mine"><h3>Here</h3></vera-alert>');
  expect(marks(own)).to.deep.equal(['note', null, '']);
  own.remove();
  await until(() => !own.hasAttribute('data-vera-alert'), 'the release', 3000);
  expect(own.getAttribute('role')).to.equal('note');
});

describe('alert: presets of your own', () => {
  it('a variant of yours is colored by one rule setting --vera-alert-accent (CONTROL: a variant without the rule keeps its own)', async () => {
    box.innerHTML =
      '<style>vera-alert[variant="brand"]{--vera-alert-accent:rgb(1, 2, 3)}</style>' +
      '<vera-alert variant="brand" variant-label="Brand"><h3>Mine</h3></vera-alert><vera-alert variant="warning"><h3>Theirs</h3></vera-alert>';
    const [mine, theirs] = box.querySelectorAll('vera-alert');
    await until(() => mine.hasAttribute('data-vera-alert') && theirs.hasAttribute('data-vera-alert'), 'both served', 3000);
    expect(getComputedStyle(mine).borderInlineStartColor, 'the rule of yours').to.equal('rgb(1, 2, 3)');
    expect(getComputedStyle(theirs).borderInlineStartColor, 'CONTROL').to.not.equal('rgb(1, 2, 3)');
  });
});

describe('alert: motion', () => {
  const CLOSE = '<button type="button" data-vera-part="close" aria-label="Dismiss">×</button>';
  const across = (node) => parseFloat(getComputedStyle(node).translate) || 0;

  /**
   * Closes the alert in `markup` and reads where what follows stands on the last frame of the motion and after the hide,
   * with the layouts read in the click (getBoundingClientRect, beside the one height read every moving close takes).
   */
  const closeAndRead = async (markup) => {
    place(markup);
    const alert = box.querySelector('vera-alert');
    const after = box.querySelector('#after');
    await until(() => alert.hasAttribute('data-vera-alert') && !alert.hasAttribute('data-vera-alert-entering'), 'served and in', 3000);
    let closed = false;
    alert.addEventListener('alertclose', () => (closed = true));
    const rect = Element.prototype.getBoundingClientRect;
    let reads = 0;
    Element.prototype.getBoundingClientRect = function () { reads++; return rect.call(this); };
    try {
      alert.querySelector('button').click();
    } finally {
      Element.prototype.getBoundingClientRect = rect;
    }
    let last = Math.round(after.getBoundingClientRect().top);
    while (!closed) {
      last = Math.round(after.getBoundingClientRect().top);
      await frames(1);
    }
    return { reads, last, end: Math.round(after.getBoundingClientRect().top) };
  };
  const ALERT = `<vera-alert><p>Going</p>${CLOSE}</vera-alert>`;

  it('between two paragraphs, and in a flex column with a gap, the close ends where the hide leaves what follows, read from style alone (no layout)', async () => {
    for (const [name, markup] of [
      ['block', `<div style="padding-block:1px"><p>Before</p>${ALERT}<p id="after">After</p></div>`],
      ['flex gap', `<div style="display:flex;flex-direction:column;gap:24px"><p style="margin:0">Before</p>${ALERT}<p id="after" style="margin:0">After</p></div>`],
    ]) {
      const { reads, last, end } = await closeAndRead(markup);
      expect(reads, `${name}: no layout read for the rest`).to.equal(0);
      /** The tolerance is the border's 2px, which snaps to whole pixels until it is under one (the row above says so). */
      expect(Math.abs(last - end), `${name}: no jump after the motion (${last}, then ${end})`).to.be.at.most(3);
    }
  });

  it('an edge child whose margin passes through its parent falls back to the two layouts, and still ends with no jump (CONTROL: a padded parent needs none)', async () => {
    const through = await closeAndRead(`<div>${ALERT}<p id="after">After</p></div>`);
    expect(through.reads, 'the fallback: collapsed, then gone').to.equal(2);
    expect(Math.abs(through.last - through.end), `no jump after the motion (${through.last}, then ${through.end})`).to.be.at.most(3);
    const padded = await closeAndRead(`<div style="padding-block:1px">${ALERT}<p id="after">After</p></div>`);
    expect(padded.reads, 'CONTROL: the padding keeps the margin in, so style decides').to.equal(0);
  });

  it('in a grid the row gap closes at the hide: a track is never less than nothing (a limit, pinned so a change to it is seen)', async () => {
    const { reads, last, end } = await closeAndRead(`<div style="display:grid;row-gap:24px"><p style="margin:0">Before</p>${ALERT}<p id="after" style="margin:0">After</p></div>`);
    expect(reads, 'no layout read').to.equal(0);
    expect(last - end, `the gap is left for the hide (${last}, then ${end})`).to.be.within(24, 27);
  });

  it('a close mutates only its own marks, in order: nothing else of vera answers the measure (CONTROL: the alert is hidden at the end)', async () => {
    place(`<vera-alert><p>Going</p>${CLOSE}</vera-alert><p id="after">After</p>`);
    const alert = box.querySelector('vera-alert');
    await until(() => alert.hasAttribute('data-vera-alert') && !alert.hasAttribute('data-vera-alert-entering'), 'served and in', 3000);
    const records = [];
    const observer = new MutationObserver((list) => records.push(...list.map((r) => `${r.type}:${r.attributeName ?? ''}${r.target === alert ? '' : '@child'}`)));
    observer.observe(alert, { attributes: true, childList: true, subtree: true, characterData: true });
    let closed = false;
    alert.addEventListener('alertclose', () => (closed = true));
    alert.querySelector('button').click();
    await until(() => closed, 'alertclose', 3000);
    await frames(2);
    observer.disconnect();
    expect(alert.hidden, 'CONTROL').to.equal(true);
    expect(records).to.deep.equal([
      'attributes:style', // the height
      'attributes:data-vera-alert-measure', // collapsed
      'attributes:data-vera-alert-measure', // gone
      'attributes:data-vera-alert-measure', // off
      'attributes:style', // the rest
      'attributes:data-vera-alert-leaving',
      'attributes:data-vera-alert-leaving',
      'attributes:style',
      'attributes:style',
      'attributes:hidden',
    ]);
  });

  it('a close that does not move reads no layout: under reduced motion, with the look off and with the motion off (CONTROL: a moving close reads three)', async () => {
    const reads = { count: 0 };
    const rect = Element.prototype.getBoundingClientRect;
    const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    Element.prototype.getBoundingClientRect = function () { reads.count++; return rect.call(this); };
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { reads.count++; return height.get.call(this); } });
    const closeOne = async (attributes) => {
      place(`<vera-alert ${attributes}><p>Going</p>${CLOSE}</vera-alert><p id="after">After</p>`);
      const alert = box.querySelector('vera-alert');
      await until(() => alert.hasAttribute('data-vera-alert') && !alert.hasAttribute('data-vera-alert-entering'), 'served and in', 3000);
      let closed = false;
      alert.addEventListener('alertclose', () => (closed = true));
      reads.count = 0;
      alert.querySelector('button').click();
      const during = reads.count;
      await until(() => closed, 'alertclose', 3000);
      return during;
    };
    try {
      expect(await closeOne(''), 'CONTROL: the height and the two layouts').to.equal(3);
      expect(await closeOne('data-vera-look="none"'), 'the look off').to.equal(0);
      expect(await closeOne('data-vera-motion="none"'), 'the motion off').to.equal(0);
      await emulateMedia({ reducedMotion: 'reduce' });
      try {
        expect(await closeOne(''), 'reduced motion').to.equal(0);
      } finally {
        await emulateMedia({ reducedMotion: 'no-preference' });
      }
    } finally {
      Element.prototype.getBoundingClientRect = rect;
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', height);
    }
  });

  it('a close that does not move hides in the click\'s own task, never marks itself leaving and asks for no animations; the switch reads no style, reduced motion and the look off read one (CONTROL: a moving close is still shown after the click and asks once)', async () => {
    const spy = (act) => {
      const counts = { styles: 0, asks: 0 };
      const style = window.getComputedStyle;
      const asks = Element.prototype.getAnimations;
      window.getComputedStyle = function (...args) { counts.styles++; return style.apply(this, args); };
      Element.prototype.getAnimations = function (...args) { counts.asks++; return asks.apply(this, args); };
      try {
        act();
      } finally {
        window.getComputedStyle = style;
        Element.prototype.getAnimations = asks;
      }
      return counts;
    };
    const closeOne = async (around, attributes) => {
      place(`<div${around}><vera-alert ${attributes}><p>Going</p>${CLOSE}</vera-alert></div><p id="after">After</p>`);
      const alert = box.querySelector('vera-alert');
      await until(() => alert.hasAttribute('data-vera-alert') && !alert.hasAttribute('data-vera-alert-entering'), 'served and in', 3000);
      const marks = [];
      const observer = new MutationObserver((list) => marks.push(...list.map((r) => r.attributeName)));
      observer.observe(alert, { attributes: true, attributeFilter: ['data-vera-alert-leaving'] });
      let closed = false;
      alert.addEventListener('alertclose', () => (closed = true));
      const { styles, asks } = spy(() => alert.querySelector('button').click());
      const atOnce = alert.hidden && closed;
      await until(() => closed, 'alertclose', 3000);
      await frames(1);
      observer.disconnect();
      return { atOnce, marked: marks.length > 0, styles, asks };
    };
    expect(await closeOne('', ''), 'CONTROL: it moves').to.include({ atOnce: false, marked: true, asks: 1 });
    expect(await closeOne('', 'data-vera-look="none"'), 'the look off').to.deep.equal({ atOnce: true, marked: false, styles: 1, asks: 0 });
    expect(await closeOne('', 'data-vera-motion="none"'), 'the motion off on it').to.deep.equal({ atOnce: true, marked: false, styles: 0, asks: 0 });
    expect(await closeOne(' data-vera-motion="none"', ''), 'the motion off around it').to.deep.equal({ atOnce: true, marked: false, styles: 0, asks: 0 });
    await emulateMedia({ reducedMotion: 'reduce' });
    try {
      expect(await closeOne('', ''), 'reduced motion').to.deep.equal({ atOnce: true, marked: false, styles: 1, asks: 0 });
    } finally {
      await emulateMedia({ reducedMotion: 'no-preference' });
    }
  });

  it('inside another element\'s shadow root, the motion switch outside it is out of reach for the sheet and the close alike: both move (CONTROL: the same switch in the light tree stills both)', async () => {
    for (const [label, shadow, moves] of [['CONTROL: light tree', false, false], ['shadow root', true, true]]) {
      place('<div data-vera-motion="none"><div id="host"></div></div><p id="after">After</p>');
      const host = box.querySelector('#host');
      const root = shadow ? host.attachShadow({ mode: 'open' }) : host;
      root.innerHTML = `<vera-alert><p>Going</p>${CLOSE}</vera-alert>`;
      const alert = root.querySelector('vera-alert');
      await until(() => alert.hasAttribute('data-vera-alert') && !alert.hasAttribute('data-vera-alert-entering'), 'served and in', 3000);
      expect(getComputedStyle(alert).borderInlineStartWidth, `${label}: the look`).to.equal('4px');
      const sheetMoves = getComputedStyle(alert).getPropertyValue('--_vera-alert-moves') !== '';
      let closed = false;
      alert.addEventListener('alertclose', () => (closed = true));
      alert.querySelector('button').click();
      const atOnce = alert.hidden;
      await until(() => closed, 'alertclose', 3000);
      expect({ sheetMoves, closeMoves: !atOnce }, `${label}: the sheet and the close agree`).to.deep.equal({ sheetMoves: moves, closeMoves: moves });
    }
  });

  it('with data-vera-motion="none" on it or around it, it keeps its look and nothing animates as it comes in or closes (CONTROL: without it both animate)', async () => {
    for (const [label, around, own, moves] of [['CONTROL: default', '', false, true], ['on it', '', true, false], ['around it', ' data-vera-motion="none"', false, false]]) {
      place(`<div${around}><div id="host"></div></div><p id="after">After</p>`);
      const starts = startsIn(box.querySelector('#host'));
      const alert = document.createElement('vera-alert');
      if (own) alert.setAttribute('data-vera-motion', 'none');
      alert.innerHTML = `<p>Going</p>${CLOSE}`;
      box.querySelector('#host').append(alert);
      await until(() => alert.hasAttribute('data-vera-alert'), 'connected', 3000);
      expect(getComputedStyle(alert).borderInlineStartWidth, `${label}: the look`).to.equal('4px');
      /** What moves is waited for; three frames are for what must not: a start is told a frame after it. */
      if (moves) await until(() => starts.has(alert), `${label}: it animates coming in`, 3000);
      await frames(3);
      expect(starts.has(alert), `${label}: animates coming in`).to.equal(moves);
      starts.clear();
      let closed = false;
      alert.addEventListener('alertclose', () => (closed = true));
      alert.querySelector('button').click();
      await until(() => closed, 'alertclose', 3000);
      await frames(3);
      expect(starts.has(alert), `${label}: animates closing`).to.equal(moves);
      starts.stop();
    }
  });

  it('closed, it goes out toward its inline end and what follows moves up over frames, then alertclose (CONTROL: at 0s it jumps)', async () => {
    for (const [style, smooth] of [['', true], ['--vera-alert-duration:0s', false]]) {
      place(`<vera-alert style="${style}"><p>Going</p>${CLOSE}</vera-alert><p id="after">After</p>`);
      const alert = box.querySelector('vera-alert');
      const after = box.querySelector('#after');
      await until(() => alert.hasAttribute('data-vera-alert'), 'served', 3000);
      let closed = false;
      alert.addEventListener('alertclose', () => (closed = true));
      const first = Math.round(after.getBoundingClientRect().top);
      alert.querySelector('button').click();
      const seen = [];
      let out = 0;
      while (!closed) {
        out = Math.max(out, across(alert));
        seen.push(Math.round(after.getBoundingClientRect().top));
        await frames(1);
      }
      const end = Math.round(after.getBoundingClientRect().top);
      expect([alert.hidden, end < first - 10], `${style || 'default'}: hidden, and what follows moved up (${seen})`).to.deep.equal([true, true]);
      const between = seen.filter((top) => top < first - 1 && top > end + 1).length;
      if (smooth) {
        expect(out, 'it went toward its inline end').to.be.greaterThan(5);
        /**
         * A margin or gap the collapse kept would close only at the hide, as one jump after the motion. The tolerance is
         * the border: a border width snaps to whole pixels until it is under one, so up to 2px of the edges is left for
         * the hide.
         */
        expect(Math.abs(seen.at(-1) - end), `no jump after the motion (${seen}, then ${end})`).to.be.at.most(3);
        expect(between, `the space closed over frames (${seen})`).to.be.greaterThan(0);
      } else expect(between, `CONTROL: at 0s it jumps (${seen})`).to.equal(0);
    }
  });

  it('one added after the page comes in, and the mark comes off when it is in (CONTROL: one served with the page never has it)', async () => {
    box.innerHTML = '<alert-moves><p>Served</p></alert-moves>';
    const served = box.firstElementChild;
    defineAs('alert-moves');
    const added = document.createElement('alert-moves');
    added.innerHTML = '<p>Added</p>';
    /** Each record, not the state at the callback: the mark may come and go within one task. */
    const marks = [];
    const watch = new MutationObserver((records) => {
      for (const { target, oldValue } of records) marks.push([target === served ? 'served' : 'added', oldValue === null ? 'on' : 'off']);
    });
    watch.observe(box, { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ['data-vera-alert-entering'] });
    box.append(added);
    await until(() => marks.length >= 2 && !added.hasAttribute('data-vera-alert-entering'), 'the mark to come and go', 3000);
    watch.disconnect();
    expect(marks, 'the added one marked, then unmarked; the served one never').to.deep.equal([['added', 'on'], ['added', 'off']]);
  });
});
