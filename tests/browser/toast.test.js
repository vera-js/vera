/**
 * **@vera-components/toast in the engines**, on real keys and pointer moves; touch is dispatched, since the runner has no
 * finger. A row that says a toast stays first shows, on the same clock, one that does not.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { toast } from '../../packages/components/toast/dist/development/vera-toast.js';
import '../../packages/components/menu/dist/development/vera-menu.js';
import { heard, readTwice } from './late-runner.js';
import { frames, startsIn, until } from './until.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const state = (node) => node.getAttribute('data-vera-toast-state');
const seen = (node) => node.isConnected && node.getBoundingClientRect().height > 0;
const is = (node, want) => until(() => state(node) === want, `"${node.textContent}" to be ${want}`, 3000);
const gone = (node) => until(() => !seen(node), `"${node.textContent}" to go`, 3000);
const away = () => sendMouse({ type: 'move', position: [5, 5] });
const center = (node) => {
  const r = node.getBoundingClientRect();
  return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
};
const said = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);
const touch = (node, type, x, y) =>
  node.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', isPrimary: true, pointerId: 1, clientX: x, clientY: y }));

/** Short times are the subject here, so the development warning about them is kept out of the log. */
const warn = console.warn;
let box;
let region;
const place = (markup) => {
  box.innerHTML = markup;
  region = box.querySelector('vera-toast');
  return region;
};
const last = () => region.lastElementChild;

before(() => {
  console.warn = (...args) => (String(args[0]).includes('toast-short') ? undefined : warn(...args));
});
after(() => {
  console.warn = warn;
});
const setUp = async () => {
  await away();
  box = document.body.appendChild(document.createElement('div'));
};
const takeAway = () => {
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  box.remove();
  for (const live of document.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
};
const anew = async () => {
  takeAway();
  await setUp();
};
beforeEach(setUp);
afterEach(takeAway);

describe('toast: who puts it there', () => {
  it('a served child shows by itself, above the page, and the region is a landmark only while it does', async () => {
    place('<vera-toast><div data-duration="300">Order placed</div></vera-toast>');
    const child = region.firstElementChild;
    await is(child, 'shown');
    expect(seen(child)).to.equal(true);
    expect(region.matches(':popover-open')).to.equal(true);
    expect(region.getAttribute('role')).to.equal('region');
    expect(region.getAttribute('aria-label')).to.equal('Notifications');
    await is(child, 'closed');
    expect(region.matches(':popover-open'), 'empty').to.equal(false);
    expect(child.parentNode === region, "the author's node is never removed").to.equal(true);
  });

  it('a closed child stays hidden under an author display, and new text shows it again', async () => {
    place('<vera-toast><div style="display:flex" data-duration="200">One</div></vera-toast>');
    const child = region.firstElementChild;
    await is(child, 'shown');
    await is(child, 'closed');
    toast('Holds the region open', { duration: Infinity });
    await is(last(), 'shown');
    expect(seen(last()), 'CONTROL: the region is drawn').to.equal(true);
    expect(seen(child)).to.equal(false);
    child.textContent = 'Two';
    await is(child, 'shown');
    expect(seen(child)).to.equal(true);
  });

  it('one the page hides is not drawn (CONTROL: it is before)', async () => {
    place('<vera-toast><div data-duration="none">One</div></vera-toast>');
    const child = region.firstElementChild;
    await is(child, 'shown');
    expect(seen(child), 'CONTROL').to.equal(true);
    child.hidden = true;
    expect(seen(child)).to.equal(false);
  });

  it('toast() writes text as text, removes its own node, and tells why it closed', async () => {
    place('<vera-toast></vera-toast>');
    const reasons = [];
    const handle = toast('<b>Saved</b>', { onClose: (reason) => reasons.push(reason) });
    const node = last();
    await is(node, 'shown');
    expect(node.querySelector('b')).to.equal(null);
    handle.close();
    await until(() => node.parentNode === null, 'the node to be removed', 3000);
    expect(reasons).to.deep.equal(['api']);
  });

  it('makes a region on body when the page has none', async () => {
    toast('Alone', { duration: Infinity });
    const made = document.querySelector('body > vera-toast');
    expect(made).to.not.equal(null);
    await is(made.firstElementChild, 'shown');
    made.remove();
  });

  it('a region taken out while a toast is leaving says nothing, and shows what it had when it comes back', async () => {
    place('<vera-toast></vera-toast>');
    const stays = (toast('Stays', { duration: Infinity }), last());
    const handle = toast('Leaves', { duration: Infinity });
    await is(last(), 'shown');
    await until(() => last().getAnimations().length === 0, 'the entry to end', 3000);
    const errors = [];
    const onError = (event) => {
      errors.push(String(event.reason ?? event.message));
      event.preventDefault();
    };
    addEventListener('unhandledrejection', onError);
    addEventListener('error', onError);
    handle.close();
    region.remove();
    await wait(400);
    removeEventListener('unhandledrejection', onError);
    removeEventListener('error', onError);
    expect(errors).to.deep.equal([]);
    box.append(region);
    await until(() => region.matches(':popover-open'), 'the region to show again', 3000);
    expect(seen(stays)).to.equal(true);
  });

  it('the same id updates the one that is up', async () => {
    place('<vera-toast></vera-toast>');
    toast('1 file', { id: 'files', duration: Infinity });
    await is(last(), 'shown');
    toast('2 files', { id: 'files', duration: Infinity });
    expect(region.children.length).to.equal(1);
    expect(last().querySelector('[data-vera-part="message"]').textContent).to.equal('2 files');
  });
});

describe('toast: time', () => {
  it('a toast with an action stays; one without goes', async () => {
    place('<vera-toast duration="300"></vera-toast>');
    toast('Saved');
    const plain = last();
    toast('Deleted', { action: 'Undo' });
    const asks = last();
    await is(asks, 'shown');
    await gone(plain);
    /** The sentinel: one as short as the first, begun after it, has gone too. */
    toast('Later');
    await gone(last());
    expect(seen(asks)).to.equal(true);
  });

  it('stops under a mouse and starts again when it leaves; a touch does not stop it', readTwice(async () => {
    place('<vera-toast></vera-toast>');
    toast('Read me', { duration: 600 });
    const node = last();
    const inputs = heard('the mouse onto a toast of 600 ms', 600, [[node, 'pointerover']]);
    inputs.mark();
    await is(node, 'shown');
    await sendMouse({ type: 'move', position: center(node) });
    inputs.check(2);
    await wait(900);
    expect(seen(node), 'under the mouse').to.equal(true);
    await away();
    await gone(node);

    toast('Tapped', { duration: 300 });
    const tapped = last();
    await is(tapped, 'shown');
    region.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }));
    await gone(tapped);
  }, anew));

  it('stops while focus is inside', readTwice(async () => {
    place('<button>Before</button><vera-toast></vera-toast>');
    box.querySelector('button').focus();
    toast('Read me', { duration: 500 });
    const node = last();
    const inputs = heard('F8 into a toast of 500 ms', 500, [[document, 'keydown']]);
    inputs.mark();
    await is(node, 'shown');
    await sendKeys({ press: 'F8' });
    inputs.check(2);
    expect(node.contains(document.activeElement)).to.equal(true);
    await wait(800);
    expect(seen(node)).to.equal(true);
    box.querySelector('button').focus();
    await gone(node);
  }, anew));

  it('only max timed toasts show, and the next comes when one goes', async () => {
    place('<vera-toast max="1"></vera-toast>');
    toast('First', { duration: 300 });
    const first = last();
    toast('Second', { duration: Infinity, id: 'stays' });
    const stays = last();
    toast('Third', { duration: 2000 });
    const third = last();
    await is(first, 'shown');
    expect(state(stays), 'one that stays is not counted').to.equal('shown');
    expect(seen(third)).to.equal(false);
    await is(third, 'shown');
    expect(seen(first)).to.equal(false);
  });

  it('a larger max lets the waiting one in (CONTROL: it waits before)', async () => {
    place('<vera-toast max="1"></vera-toast>');
    toast('First', { duration: 20000 });
    const first = last();
    toast('Second', { duration: 20000 });
    const second = last();
    await is(first, 'shown');
    expect(state(second), 'CONTROL').to.equal('waiting');
    region.setAttribute('max', '2');
    await is(second, 'shown');
  });

  it('a canceled close keeps it and starts its time again', async () => {
    place('<vera-toast></vera-toast>');
    let asked = 0;
    box.addEventListener('beforetoastclose', (event) => {
      if (++asked === 1) event.preventDefault();
    });
    toast('Stubborn', { duration: 200 });
    const node = last();
    await until(() => asked === 1, 'the first close', 3000);
    expect(state(node)).to.equal('shown');
    await gone(node);
    expect(asked).to.equal(2);
  });

  it('until: stays while pending, then says how it ended; a rejection with no text is said and handled', async () => {
    place('<vera-toast failed-label="That did not work"></vera-toast>');
    const message = (node) => node.querySelector('[data-vera-part="message"]').textContent;
    toast('Saving…', { until: wait(300).then(() => 3), done: (n) => `Saved ${n}` });
    const good = last();
    await until(() => message(good) === 'Saved 3', 'the done text', 3000);
    expect(good.getAttribute('data-variant')).to.equal('success');
    const unhandled = [];
    const onUnhandled = (event) => {
      event.preventDefault();
      unhandled.push(event.reason.message);
    };
    addEventListener('unhandledrejection', onUnhandled);
    toast('Saving…', { until: Promise.reject(new Error('no')) });
    const bad = last();
    await until(() => message(bad) === 'That did not work', 'the failed label', 3000);
    /** The sentinel: one that nobody handles, rejected after, is heard. */
    Promise.reject(new Error('sentinel'));
    await until(() => unhandled.includes('sentinel'), 'the sentinel', 3000);
    removeEventListener('unhandledrejection', onUnhandled);
    expect(unhandled).to.deep.equal(['sentinel']);
    expect(bad.getAttribute('data-variant')).to.equal('danger');
  });
});

describe('toast: keyboard and touch', () => {
  it('Escape closes the focused toast, hands focus to the next, then back where it was', async () => {
    place('<button>Before</button><vera-toast></vera-toast>');
    const before = box.querySelector('button');
    before.focus();
    toast('One', { duration: Infinity });
    const one = last();
    toast('Two', { duration: Infinity });
    const two = last();
    await is(two, 'shown');
    expect(document.activeElement === before, 'a toast never takes focus').to.equal(true);
    await sendKeys({ press: 'F8' });
    expect(two.contains(document.activeElement), 'the newest').to.equal(true);
    await sendKeys({ press: 'Escape' });
    expect(one.contains(document.activeElement)).to.equal(true);
    await sendKeys({ press: 'Escape' });
    expect(document.activeElement === before, 'focus is back where it was').to.equal(true);
    await gone(one);
  });

  it('a toast leaves an open menu open, and Escape is the menu\'s', async () => {
    place('<vera-menu><button slot="trigger">Open</button><div slot="menu"><button>Item</button></div></vera-menu><vera-toast></vera-toast>');
    const menu = box.querySelector('[slot="menu"]');
    box.querySelector('[slot="trigger"]').click();
    await until(() => menu.matches(':popover-open'), 'the menu', 3000);
    toast('Saved', { duration: Infinity });
    const node = last();
    await is(node, 'shown');
    expect(menu.matches(':popover-open'), 'a toast closes no menu').to.equal(true);
    menu.querySelector('button').focus();
    await sendKeys({ press: 'Escape' });
    await until(() => !menu.matches(':popover-open'), 'the menu to close', 3000);
    expect(seen(node)).to.equal(true);
  });

  it('a sideways swipe closes it, a short slow one and a scroll do not, and a mouse drag is not a swipe', async () => {
    place('<vera-toast></vera-toast>');
    toast('Swipe me', { duration: Infinity });
    const node = last();
    await is(node, 'shown');
    /** A dispatched pointer is no active pointer, so the capture call has nothing to hold. */
    node.setPointerCapture = () => {};
    touch(node, 'pointerdown', 100, 100);
    touch(node, 'pointermove', 102, 160);
    touch(node, 'pointermove', 260, 160);
    touch(node, 'pointerup', 260, 160);
    expect(state(node), 'a scroll').to.equal('shown');
    touch(node, 'pointerdown', 100, 100);
    touch(node, 'pointermove', 120, 100);
    await wait(400);
    touch(node, 'pointerup', 120, 100);
    expect(state(node), 'short and slow').to.equal('shown');
    expect(node.style.translate, 'put back').to.equal('');
    for (const [type, x] of [['pointerdown', 100], ['pointermove', 300], ['pointerup', 300]])
      node.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', isPrimary: true, pointerId: 1, clientX: x, clientY: 100 }));
    expect(state(node), 'a mouse selects text').to.equal('shown');
    touch(node, 'pointerdown', 100, 100);
    touch(node, 'pointermove', 200, 100);
    touch(node, 'pointerup', 200, 100);
    await gone(node);
  });
});

describe('toast: modals and speech', () => {
  it('behind a modal, timed text runs so the fourth is shown and said; one that asks waits', async () => {
    place('<dialog>Modal</dialog><vera-toast></vera-toast>');
    box.querySelector('dialog').showModal();
    toast('Asks', { action: 'Undo', duration: 400 });
    const asks = last();
    for (const text of ['One', 'Two', 'Three']) toast(text, { duration: 400 });
    toast('Four', { duration: 5000 });
    const four = last();
    await is(four, 'shown');
    await until(() => said().includes('Four'), 'the fourth to be said', 3000);
    expect(seen(asks), 'its time waits').to.equal(true);
    box.querySelector('dialog').close();
    await gone(asks);
  });

  /** Inert nodes answer no hit test, so the place on top is read from the region going out of the top layer and back. */
  it('goes back on top of a modal opened after it, without the older toast entering again', async () => {
    place('<dialog>Modal</dialog><vera-toast></vera-toast>');
    toast('Older', { duration: Infinity });
    const older = last();
    await is(older, 'shown');
    /** The mark comes off two frames after it is written; the entry's motion runs on after it, so wait for the motion. */
    await until(() => !older.hasAttribute('data-vera-entering') && older.getAnimations().length === 0, 'the entry to end', 3000);
    const moves = [];
    region.addEventListener('beforetoggle', (event) => moves.push(event.newState));
    toast('With no modal', { duration: Infinity });
    await is(last(), 'shown');
    expect(moves, 'CONTROL: nothing moves without a modal').to.deep.equal([]);
    box.querySelector('dialog').showModal();
    toast('Newer', { duration: Infinity });
    await is(last(), 'shown');
    expect(Number(getComputedStyle(older).opacity), 'no second entry').to.equal(1);
    expect(moves.slice(-2)).to.deep.equal(['closed', 'open']);
    expect(region.matches(':popover-open')).to.equal(true);
  });

  it('goes back on top when a modal opens over toasts already up', async () => {
    place('<dialog>Modal</dialog><vera-toast></vera-toast>');
    toast('Up first', { duration: Infinity });
    await is(last(), 'shown');
    const moves = [];
    region.addEventListener('beforetoggle', (event) => moves.push(event.newState));
    box.querySelector('dialog').showModal();
    await until(() => moves.length >= 2, 'the region to move', 3000);
    expect(moves).to.deep.equal(['closed', 'open']);
  });

  it('a message shown in a hidden tab waits, and is said on the return', async () => {
    place('<vera-toast></vera-toast>');
    let visibility = 'hidden';
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    try {
      toast('While away', { duration: 300 });
      const node = last();
      await is(node, 'shown');
      await wait(600);
      expect(seen(node), 'no time runs').to.equal(true);
      expect(said()).to.not.include('While away');
      visibility = 'visible';
      document.dispatchEvent(new Event('visibilitychange'));
      await until(() => said().includes('While away'), 'it to be said', 3000);
      await gone(node);
    } finally {
      delete document.visibilityState;
    }
  });

  it("uses the modal's own region while that modal is open", async () => {
    place('<vera-toast></vera-toast><dialog><vera-toast></vera-toast></dialog>');
    const inner = box.querySelector('dialog vera-toast');
    toast('Page', { duration: Infinity });
    expect(region.children.length).to.equal(1);
    box.querySelector('dialog').showModal();
    toast('Inside', { duration: Infinity });
    expect(inner.children.length).to.equal(1);
    await is(inner.firstElementChild, 'shown');
  });

  it('is said once, with the hint only when it asks, and changed text is said', async () => {
    place('<vera-toast></vera-toast>');
    const handle = toast('Uploading', { duration: Infinity });
    toast('Deleted', { action: 'Undo' });
    await until(() => said().includes('Deleted Press F8 for actions'), 'the hint', 3000);
    expect(said().filter((text) => text === 'Uploading').length).to.equal(1);
    handle.update('Uploaded');
    await until(() => said().includes('Uploaded'), 'the new text', 3000);
    expect(said().some((text) => text.includes('×')), 'the close button is not read').to.equal(false);
  });
});

describe('toast: look', () => {
  it('every placement is inside the screen and on its own side', async () => {
    place('<vera-toast></vera-toast>');
    toast('Where', { duration: Infinity });
    await is(last(), 'shown');
    for (const placement of ['top-start', 'top', 'top-end', 'bottom-start', 'bottom', 'bottom-end']) {
      region.setAttribute('placement', placement);
      const r = region.getBoundingClientRect();
      expect(r.width, `CONTROL: ${placement} has a box`).to.be.greaterThan(0);
      expect(r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, `${placement} ${JSON.stringify(r)}`).to.equal(true);
      expect(r.top < innerHeight - r.bottom, `${placement}: top half`).to.equal(placement.startsWith('top'));
      const leans = Math.round(r.left - (innerWidth - r.right));
      if (placement.endsWith('start')) expect(leans, placement).to.be.lessThan(0);
      else if (placement.endsWith('end')) expect(leans, placement).to.be.greaterThan(0);
    }
  });

  it('the success and warning edges are the tokens, and each is 3:1 against the surface', async () => {
    place('<vera-toast></vera-toast>');
    /** The painted color, read back from a canvas, in either scheme. */
    const pixel = (color) => {
      const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const light = (rgb) => {
      const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a, b) => {
      const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    expect(contrast([255, 255, 255], [0, 0, 0]), 'CONTROL').to.be.closeTo(21, 0.01);
    for (const scheme of ['light', 'dark'])
      for (const variant of ['success', 'warning', 'danger']) {
        region.style.colorScheme = scheme;
        toast(variant, { variant, duration: Infinity });
        const node = last();
        await is(node, 'shown');
        const style = getComputedStyle(node);
        const edge = pixel(style.borderInlineStartColor);
        expect(contrast(edge, pixel(style.backgroundColor)), `${variant} in ${scheme}, edge ${edge}`).to.be.at.least(3);
        node.remove();
      }
  });

  it("the README's round toast keeps its words inside its corners at 1, 2 and 5 lines (CONTROL: 9999px loses them at 5)", async () => {
    /** How far the farthest corner of a line's box is outside the toast's rounded edge, in px: 0 or less is inside. */
    const outside = (node, text) => {
      const box = node.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(text);
      const lines = [...range.getClientRects()].filter((line) => line.width > 0);
      /** The radius that is drawn: one too large for the box is cut to half of its shorter side. */
      const radius = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius), box.width / 2, box.height / 2);
      const past = lines.flatMap(({ left, right, top, bottom }) =>
        [left - box.left, box.right - right].flatMap((x) =>
          [top - box.top, box.bottom - bottom].map((y) => (x < radius && y < radius ? Math.hypot(radius - x, radius - y) - radius : -Math.min(x, y))),
        ),
      );
      return { lines: new Set(lines.map(({ top }) => Math.round(top))).size, past: Math.max(...past) };
    };
    const style = box.appendChild(document.createElement('style'));
    const read = async (radius, count) => {
      style.textContent = `[data-vera-toast] > * { border-radius: ${radius} }`;
      /** As wide as its words, so each line reaches both of its ends. */
      const words = Array(count).fill('Every line is as long').join('<br>');
      holder.innerHTML = `<vera-toast><div data-duration="none" style="inline-size:max-content"><span data-vera-part="message">${words}</span></div></vera-toast>`;
      const node = holder.querySelector('vera-toast').firstElementChild;
      await is(node, 'shown');
      const found = outside(node, node.firstElementChild);
      expect(found.lines, `CONTROL: ${count} lines`).to.equal(count);
      return found.past;
    };
    const holder = box.appendChild(document.createElement('div'));
    for (const count of [1, 2, 5]) expect(await read('calc(1lh + .625em)', count), `${count} lines`).to.be.at.most(0);
    expect(await read('9999px', 5), 'CONTROL: a pill of 5 lines').to.be.greaterThan(1);
  });
});

describe("toast: what is the page's own", () => {
  it("the region's name is the author's where there is one, a label goes over it, and all of it is given back", async () => {
    place('<h2 id="heading">News</h2><vera-toast aria-label="Hinweise"></vera-toast>');
    const other = document.createElement('vera-toast');
    other.setAttribute('aria-labelledby', 'heading');
    box.append(other);
    const plain = box.appendChild(document.createElement('vera-toast'));
    const names = () => [region, other, plain].map((node) => node.getAttribute('aria-label'));
    await until(() => plain.hasAttribute('aria-label'), 'CONTROL: one with no name', 3000);
    expect(names()).to.deep.equal(['Hinweise', null, 'Notifications']);
    region.setAttribute('label', 'Messages');
    await until(() => names()[0] === 'Messages', 'the label', 3000);
    region.removeAttribute('label');
    await until(() => names()[0] === 'Hinweise', 'the name that was there', 3000);
    plain.setAttribute('role', 'log');
    box.remove();
    await until(() => !plain.hasAttribute('popover'), 'the release', 3000);
    expect(['aria-label', 'popover', 'tabindex', 'aria-keyshortcuts', 'role'].map((name) => plain.getAttribute(name))).to.deep.equal([null, null, null, null, 'log']);
    expect(names()[0]).to.equal('Hinweise');
  });

  it("an Escape of a composition in a toast's field is left alone (CONTROL: the next one closes it)", async () => {
    place('<vera-toast><div data-duration="none">Reply <input></div></vera-toast>');
    const child = region.firstElementChild;
    await is(child, 'shown');
    const press = (isComposing) => child.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, isComposing }));
    expect(press(true), 'not canceled').to.equal(true);
    expect(state(child)).to.equal('shown');
    press(false);
    await until(() => state(child) !== 'shown', 'CONTROL', 3000);
  });
});

describe('toast: presets of your own', () => {
  it('toast.with gives its defaults, a call wins, and a variant of yours is colored by one rule (CONTROL: success keeps its own)', async () => {
    place('<style>[data-variant="brand"]{--vera-toast-accent:rgb(1, 2, 3)}</style><vera-toast></vera-toast>');
    const saved = toast.with({ variant: 'brand', duration: Infinity, in: region });
    saved('Draft saved');
    const branded = last();
    await is(branded, 'shown');
    expect([branded.getAttribute('data-variant'), branded.getAttribute('data-duration')]).to.deep.equal(['brand', 'none']);
    expect(getComputedStyle(branded).borderInlineStartColor, 'the rule of yours').to.equal('rgb(1, 2, 3)');
    saved('Published', { variant: 'success' });
    const own = last();
    await is(own, 'shown');
    expect([own.getAttribute('data-variant'), own.getAttribute('data-duration')], "the call's own wins, the rest is the preset's").to.deep.equal(['success', 'none']);
    expect(getComputedStyle(own).borderInlineStartColor, 'CONTROL').to.not.equal('rgb(1, 2, 3)');
  });
});

describe('toast: motion', () => {
  /** The leaving toast's travel across, from its computed `translate` ("12px 0px"). */
  const across = (node) => parseFloat(getComputedStyle(node).translate) || 0;
  /** Each frame's top of `watched` until `closing` has closed. */
  const tops = async (watched, closing) => {
    const seen = [];
    while (state(closing) !== 'closed') {
      seen.push(Math.round(watched.getBoundingClientRect().top));
      await frames(1);
    }
    seen.push(Math.round(watched.getBoundingClientRect().top));
    return seen;
  };

  it('data-vera-motion="none" on a region or around it keeps the look; its toasts read no layout and nothing animates (CONTROL: without it)', async () => {
    const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    const reads = { count: 0 };
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { reads.count++; return height.get.call(this); } });
    try {
      for (const [label, markup, moves] of [
        ['CONTROL: default', '<vera-toast></vera-toast>', true],
        ['on the region', '<vera-toast data-vera-motion="none"></vera-toast>', false],
        ['around it', '<div data-vera-motion="none"><vera-toast></vera-toast></div>', false],
      ]) {
        place(markup);
        const starts = startsIn(region);
        const handle = toast('Going', { duration: Infinity, in: region });
        const node = last();
        await is(node, 'shown');
        /** What moves is waited for; three frames are for what must not: a start is told a frame after it. */
        if (moves) await until(() => starts.has(node), `${label}: it animates coming in`, 3000);
        await frames(3);
        expect(starts.has(node), `${label}: animates coming in`).to.equal(moves);
        starts.clear();
        expect(getComputedStyle(node).display, `${label}: the look`).to.equal('flex');
        reads.count = 0;
        handle.close();
        expect(reads.count, `${label}: the height read at close`).to.equal(moves ? 1 : 0);
        await is(node, 'closed');
        await frames(3);
        expect(starts.has(node), `${label}: animates closing`).to.equal(moves);
        starts.stop();
      }
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', height);
    }
  });

  it('a close that does not move passes through leaving to closed in its own task and asks for no animations; the switch reads no style, reduced motion and the look off read one (CONTROL: a moving close is still leaving after it and asks once)', async () => {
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
    const closeOne = async (markup) => {
      place(markup);
      const handle = toast('Going', { duration: Infinity, in: region });
      const node = last();
      await is(node, 'shown');
      const states = [];
      /** Each record's old value: records of one task are delivered together, when the attribute already holds the last. */
      const observer = new MutationObserver((list) => states.push(...list.map((r) => r.oldValue)));
      observer.observe(node, { attributes: true, attributeOldValue: true, attributeFilter: ['data-vera-toast-state'] });
      const { styles, asks } = spy(() => handle.close());
      const atOnce = state(node) === 'closed';
      await is(node, 'closed');
      observer.disconnect();
      return { atOnce, states: [...states, state(node)].join(' '), styles, asks };
    };
    expect(await closeOne('<vera-toast></vera-toast>'), 'CONTROL: it moves').to.include({ atOnce: false, states: 'shown leaving closed', asks: 1 });
    expect(await closeOne('<vera-toast data-vera-look="none"></vera-toast>'), 'the look off').to.deep.equal({ atOnce: true, states: 'shown leaving closed', styles: 1, asks: 0 });
    expect(await closeOne('<vera-toast data-vera-motion="none"></vera-toast>'), 'the motion off on the region').to.deep.equal({ atOnce: true, states: 'shown leaving closed', styles: 0, asks: 0 });
    expect(await closeOne('<div data-vera-motion="none"><vera-toast></vera-toast></div>'), 'the motion off around it').to.deep.equal({ atOnce: true, states: 'shown leaving closed', styles: 0, asks: 0 });
    await emulateMedia({ reducedMotion: 'reduce' });
    try {
      expect(await closeOne('<vera-toast></vera-toast>'), 'reduced motion').to.deep.equal({ atOnce: true, states: 'shown leaving closed', styles: 1, asks: 0 });
    } finally {
      await emulateMedia({ reducedMotion: 'no-preference' });
    }
  });

  it('inside another element\'s shadow root, the motion switch outside it is out of reach for the sheet and the close alike: both move (CONTROL: the same switch in the light tree stills both)', async () => {
    for (const [label, shadow, moves] of [['CONTROL: light tree', false, false], ['shadow root', true, true]]) {
      box.innerHTML = '<div data-vera-motion="none"><div id="host"></div></div>';
      const host = box.querySelector('#host');
      const root = shadow ? host.attachShadow({ mode: 'open' }) : host;
      root.innerHTML = '<vera-toast></vera-toast>';
      region = root.querySelector('vera-toast');
      const handle = toast('Going', { duration: Infinity, in: region });
      const node = last();
      await is(node, 'shown');
      expect(getComputedStyle(node).display, `${label}: the look`).to.equal('flex');
      const sheetMoves = getComputedStyle(node).getPropertyValue('--_vera-toast-moves') !== '';
      handle.close();
      const closeMoves = state(node) !== 'closed';
      await is(node, 'closed');
      expect({ sheetMoves, closeMoves }, `${label}: the sheet and the close agree`).to.deep.equal({ sheetMoves: moves, closeMoves: moves });
    }
  });

  it('a closing toast goes out toward its own corner: right from the end, left from the start (CONTROL: the start corner)', async () => {
    for (const [placement, sign] of [['bottom-end', 1], ['bottom-start', -1]]) {
      place(`<vera-toast placement="${placement}"></vera-toast>`);
      const handle = toast('Going', { duration: Infinity, in: region });
      const node = last();
      await is(node, 'shown');
      handle.close();
      await until(() => across(node) * sign > 5, `${placement}: travel toward its own edge (read ${across(node)})`, 3000);
      await is(node, 'closed');
    }
  });

  it('in a bottom stack the toast above drops down through the gap, not in one jump (CONTROL: at a duration of 0s it jumps)', async () => {
    for (const [style, smooth] of [['', true], ['--vera-toast-duration:0s', false]]) {
      place(`<vera-toast style="${style}"></vera-toast>`);
      const above = (toast('Above', { duration: Infinity, in: region }), last());
      const handle = toast('Closing', { duration: Infinity, in: region });
      const closing = last();
      await is(closing, 'shown');
      await is(above, 'shown');
      /** Read before the close: at 0s the gap is gone by the first frame's reading. */
      const before = Math.round(above.getBoundingClientRect().top);
      handle.close();
      const seen = [before, ...(await tops(above, closing))];
      const [first, end] = [seen[0], seen.at(-1)];
      expect(end, `${style || 'default'}: it dropped down (${seen})`).to.be.greaterThan(first + 10);
      const between = seen.filter((top) => top > first + 1 && top < end - 1).length;
      if (smooth) expect(between, `the gap closed over frames (${seen})`).to.be.greaterThan(0);
      else expect(between, `CONTROL: at 0s it jumps (${seen})`).to.equal(0);
    }
  });

  it('in a top stack the toast below falls up when the one above it closes', async () => {
    place('<vera-toast placement="top-end"></vera-toast>');
    /** A top stack shows the newest nearest its edge (column-reverse): the older one is below the one that closes. */
    const below = (toast('Below', { duration: Infinity, in: region }), last());
    const handle = toast('Closing', { duration: Infinity, in: region });
    const closing = last();
    await is(closing, 'shown');
    await is(below, 'shown');
    const before = Math.round(below.getBoundingClientRect().top);
    expect(before, 'CONTROL: it is below the closing one').to.be.greaterThan(Math.round(closing.getBoundingClientRect().top));
    handle.close();
    const seen = await tops(below, closing);
    expect(seen.at(-1), `it fell up (${seen})`).to.be.lessThan(before - 10);
  });
});
