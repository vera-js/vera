/**
 * The animation recipes the renderer README gives, run in the engines they claim to work in.
 *
 * They are documentation, which is the reason to test them: a recipe that quietly stops working in
 * one engine is worse than no recipe, and one of these already does not work everywhere. Measured
 * rather than assumed, because the feature test lies — all three engines report
 * `CSS.supports('transition-behavior', 'allow-discrete')` as true and Firefox does not honor it
 * for `display`.
 */
import { expect } from '@esm-bundle/chai';
import { define, createStore, wire, html, flush } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { keyed } from '@verajs/renderer/keyed';
import { wireDirectives, expressions, interactions, remote, settled } from '@verajs/directives';
import { until } from './until.js';

const engine = () =>
  /Firefox/.test(navigator.userAgent) ? 'firefox' : /Chrome/.test(navigator.userAgent) ? 'chromium' : 'webkit';

const withStyle = async (css, run) => {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  try {
    return await run();
  } finally {
    style.remove();
  }
};

const settle = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

it('the documented ?hidden fade runs in every engine', async () => {
  await withStyle(
    `.fade { opacity: 1; transition: opacity 600ms linear, visibility 600ms; }
     .fade[hidden] { display: block !important; opacity: 0; visibility: hidden; }`,
    async () => {
      const element = document.createElement('div');
      element.className = 'fade';
      const button = element.appendChild(document.createElement('button'));
      button.textContent = 'x';
      document.body.appendChild(element);
      button.focus();
      expect(document.activeElement === button, 'CONTROL: shown, its button takes the focus').to.equal(true);
      button.blur();
      /** Reading it commits the starting style; without that the change can coalesce with the
       *  append and no transition is generated at all. */
      expect(Number(getComputedStyle(element).opacity), 'starts opaque').to.equal(1);
      await frame();

      element.hidden = true;

      /**
       * **Polled, not sampled at a fixed instant.** The previous version slept 150ms into a 600ms
       * transition and asserted the value was mid-interpolation. That holds on an idle machine and
       * not on a loaded one: CI saw opacity still exactly `1`, because the transition had not begun
       * when the timer fired. The claim being made is that the element *fades rather than jumps*,
       * and any value strictly between the endpoints proves that whenever it happens to land.
       */
      let mid = null;
      for (let i = 0; i < 120 && mid === null; i++) {
        const style = getComputedStyle(element);
        expect(style.display, 'the UA hidden rule must stay overridden or there is nothing to fade').to.equal('block');
        const value = Number(style.opacity);
        if (value > 0 && value < 1) mid = value;
        else await settle(10);
      }
      expect(mid, `${engine()}: opacity never took a value between 1 and 0 — it jumped`).to.be.a('number');

      await until(() => Number(getComputedStyle(element).opacity) === 0, 'the fade reached transparent', 5000);
      expect(Number(getComputedStyle(element).opacity)).to.equal(0);
      await until(() => getComputedStyle(element).visibility === 'hidden', 'and is hidden once it has faded', 5000);
      button.focus();
      expect(document.activeElement === button, 'nobody can tab into what is out of sight').to.equal(false);
      element.remove();
    }
  );
});

/**
 * The shape the README tells you *not* to use, pinned so the advice is checked rather than
 * remembered. If Firefox starts honoring it, this fails and the README paragraph is stale.
 */
it('display + allow-discrete still does not transition in Firefox', async () => {
  await withStyle(
    /** 5 s, read a frame in: a 600 ms window read at 150 ms closed under load before the read. */
    `.discrete { opacity: 1; transition: opacity 5000ms linear, display 5000ms allow-discrete; }
     .discrete[hidden] { opacity: 0; display: none; }`,
    async () => {
      const element = document.createElement('div');
      element.className = 'discrete';
      element.textContent = 'x';
      document.body.appendChild(element);
      await frame();

      element.hidden = true;
      await frame();
      const displayed = getComputedStyle(element).display !== 'none';
      if (engine() === 'firefox') {
        expect(displayed, 'Firefox began honoring allow-discrete — the README advice is now stale').to.equal(false);
      } else {
        expect(displayed, `${engine()} transitions display`).to.equal(true);
      }
      element.remove();
    }
  );
});

/**
 * **The removal recipe**, with the README's own text: `removal` and `REMOVAL` are copies of its two blocks, played slower so
 * that a read lands mid-way. The transition is caught by wrapping the platform's method, since the recipe keeps it to itself.
 */
const removal = (change) => {
  const commit = () => {
    try { change(); } catch (error) { reportError(error); }
    flush();
  };
  const still = document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || !('types' in (window.ViewTransition?.prototype ?? {}))) return commit();
  document.startViewTransition({ update: commit, types: ['removal'] }).ready.catch(() => {});
};
const REMOVAL = `
:root:active-view-transition-type(removal) { view-transition-name: none; }
:root:active-view-transition-type(removal) .list:not(:has(> :nth-child(101))) > .row {
  view-transition-name: match-element;
  view-transition-class: row;
}
:root:active-view-transition-type(removal)::view-transition { pointer-events: none; }
::view-transition-group(.row) { animation-duration: 200ms; }
::view-transition-old(.row):only-child { animation: 200ms both row-out; }
::view-transition-new(.row):only-child { animation: none; }
@keyframes row-out { to { opacity: 0; translate: 1rem; } }`;
const PART = `:root:active-view-transition-type(removal) exit-shadow::part(row) {
  view-transition-name: match-element;
  view-transition-class: row;
}`;
const slower = (css) => css.replaceAll('200ms', '3000ms');

const native = document.startViewTransition.bind(document);
let last = null;
document.startViewTransition = (options) => (last = native(options));

wire([renderer]);
wireDirectives([expressions, interactions, remote()]);
let size = 0;
let state;
const list = () => {
  state = createStore({ rows: Array.from({ length: size }, (_, id) => ({ id })) });
  return () => html`<div class="list">${state.rows.map((row) => keyed(row.id, html`<div class="row" part="row">${row.id}</div>`))}</div>`;
};
define('exit-list', list);
define({ tag: 'exit-shadow', shadow: 'open' }, list);
const drop = (id) => removal(() => { state.rows = state.rows.filter((row) => row.id !== id); });

/** Every animation of a picture; those of the row that left; and the pictures that travel. */
const pictures = () => document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith('::view-transition'));
const leaving = () => pictures().filter((a) => a.animationName === 'row-out').length;
const sliding = () => pictures().filter((a) => {
  if (!a.effect.pseudoElement.startsWith('::view-transition-group')) return false;
  const keys = a.effect.getKeyframes();
  const end = keys.at(-1).transform ?? getComputedStyle(document.documentElement, a.effect.pseudoElement).transform;
  return keys.length > 1 && 'transform' in keys[0] && keys[0].transform !== end;
}).length;

const withList = (tag, count, css, run) => withStyle(slower(css), async () => {
  expect(document.hidden, 'CONTROL: a hidden page never animates').to.equal(false);
  size = count;
  const host = document.createElement(tag);
  document.body.appendChild(host);
  const ids = () => [...(host.shadowRoot ?? host).querySelectorAll('.row')].map((row) => row.textContent).join();
  try {
    await until(() => ids().split(',').length === count, 'the list is there', 5000);
    await run(ids);
  } finally {
    last?.skipTransition();
    await last?.finished;
    last = null;
    host.remove();
  }
});

it('a removed row fades and the rows below it slide', async () => {
  await withList('exit-list', 6, REMOVAL, async (ids) => {
    drop(1);
    await last.ready;
    expect(ids(), 'the row is gone').to.equal('0,2,3,4,5');
    expect(leaving(), 'one row leaves').to.equal(1);
    expect(sliding(), 'the four below it slide').to.equal(4);
  });
  await withList('exit-list', 6, REMOVAL.replace('match-element', 'none'), async (ids) => {
    drop(1);
    await last.ready;
    expect(ids(), 'the row is gone').to.equal('0,2,3,4,5');
    expect(pictures().length, 'CONTROL: without names nothing moves').to.equal(0);
  });
});

it('a second removal mid-way, and two in one task: every row goes and nothing is left unhandled', async () => {
  const unhandled = [];
  const note = (event) => unhandled.push(String(event.reason));
  addEventListener('unhandledrejection', note);
  try {
    await withList('exit-list', 6, REMOVAL, async (ids) => {
      drop(1);
      await last.ready;
      expect(leaving(), 'CONTROL: the first is under way').to.equal(1);
      drop(2);
      await last.ready;
      expect(ids(), 'both are gone').to.equal('0,3,4,5');
      drop(3);
      drop(4);
      await last.ready;
      expect(ids(), 'and both of one task').to.equal('0,5');
      await frame();
      expect(unhandled.join(), 'a transition that was cut short says nothing').to.equal('');
    });
  } finally {
    removeEventListener('unhandledrejection', note);
  }
});

it('the rest of the page can be pressed while a row leaves', async () => {
  const button = document.createElement('button');
  button.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 80px; height: 40px';
  document.body.appendChild(button);
  /** What a press there would meet; a boolean, since a failing comparison of elements hangs the reporter. */
  const reached = () => {
    const box = button.getBoundingClientRect();
    return document.elementFromPoint(box.left + 40, box.top + 20) === button;
  };
  try {
    await withList('exit-list', 6, REMOVAL, async () => {
      drop(1);
      await last.ready;
      expect(reached(), 'a press meets the button').to.equal(true);
      await withStyle(':root::view-transition { pointer-events: auto !important; }', async () => {
        await frame();
        expect(leaving(), 'CONTROL: still under way').to.equal(1);
        expect(reached(), 'CONTROL: without the rule the pictures take the press').to.equal(false);
      });
    });
  } finally {
    button.remove();
  }
});

it('a change that throws is reported once', async () => {
  const reported = [];
  const unhandled = [];
  const note = (event) => unhandled.push(String(event.reason));
  const own = window.reportError;
  window.reportError = (error) => reported.push(error.message);
  addEventListener('unhandledrejection', note);
  try {
    await withList('exit-list', 6, REMOVAL, async () => {
      removal(() => { throw new Error('mine'); });
      await last.ready;
      await frame();
      expect(reported.join(), 'by the recipe').to.equal('mine');
      expect(unhandled.join(), 'and by nobody else').to.equal('');
    });
  } finally {
    window.reportError = own;
    removeEventListener('unhandledrejection', note);
  }
});

it('a list of 100 rows is animated and one of 101 is not', async () => {
  await withList('exit-list', 100, REMOVAL, async () => {
    drop(1);
    await last.ready;
    expect(leaving(), 'the row of 100 fades').to.equal(1);
  });
  await withList('exit-list', 101, REMOVAL, async (ids) => {
    drop(1);
    await last.ready;
    expect(ids().startsWith('0,2,'), 'the row of 101 is gone').to.equal(true);
    expect(pictures().length, 'at once').to.equal(0);
  });
});

it('rows in a shadow root are named by their part', async () => {
  await withList('exit-shadow', 6, REMOVAL + PART, async (ids) => {
    drop(1);
    await last.ready;
    expect(ids(), 'the row is gone').to.equal('0,2,3,4,5');
    expect(leaving(), 'one row leaves').to.equal(1);
    expect(sliding(), 'the four below it slide').to.equal(4);
  });
  await withList('exit-shadow', 6, REMOVAL, async () => {
    drop(1);
    await last.ready;
    expect(pictures().length, 'CONTROL: the page has no other way in').to.equal(0);
  });
});

it('a list the server answers fades the row that went, by the names it wrote', async () => {
  const row = (id) => `<li style="view-transition-name: row-${id}; view-transition-class: row">${id}
    <button data-vd-fetch="{ url: '/rows/${id}', method: 'DELETE', on: 'click', into: '#rows', animate: true }">Delete</button></li>`;
  const own = window.fetch;
  /** Answers the list without the row that was asked for, as the server would. */
  window.fetch = async (url) => {
    const gone = Number(String(url?.url ?? url).split('/').at(-1));
    const answer = new Response([1, 2, 3, 4].filter((id) => id !== gone).map(row).join(''), { headers: { 'content-type': 'text/html' } });
    Object.defineProperties(answer, { url: { value: new URL(`/rows/${gone}`, location.href).href }, type: { value: 'basic' } });
    return answer;
  };
  const rows = document.createElement('ul');
  rows.id = 'rows';
  rows.innerHTML = [1, 2, 3, 4].map(row).join('');
  try {
    await withStyle(slower(REMOVAL.slice(REMOVAL.indexOf('::view-transition-group'))), async () => {
      document.body.appendChild(rows);
      await settled();
      rows.querySelectorAll('button')[1].click();
      await until(() => last !== null, 'the swap starts a transition', 5000);
      await last.ready;
      expect([...rows.children].map((li) => parseInt(li.textContent)).join(), 'the answer is in').to.equal('1,3,4');
      expect(leaving(), 'one row leaves').to.equal(1);
      expect(sliding() >= 2, 'the two below it slide').to.equal(true);
    });
  } finally {
    last?.skipTransition();
    await last?.finished;
    last = null;
    rows.remove();
    window.fetch = own;
  }
});
