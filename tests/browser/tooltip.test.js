/**
 * **@vera-components/tooltip in the engines**, on real pointer moves and keys. A trigger is whatever references a
 * `[data-vera-tooltip]`, found at event time, so every row writes plain markup and prepares nothing. A row that says
 * "shows nothing" first shows another trigger on the same page, so a dead listener cannot pass it.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { adopt } from '../../packages/components/tooltip/dist/development/vera-tooltip.js';
import { heard, readTwice } from './late-runner.js';
import { frames, until } from './until.js';
import { readCrossedPlaces } from './crossed-places.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isOpen = (tip) => tip.matches(':popover-open');
const shown = (tip, timeout = 2000) => until(() => isOpen(tip), `#${tip.id} to open`, timeout);
const hidden = (tip) => until(() => !isOpen(tip), `#${tip.id} to close`, 2000);
const center = (element) => {
  const r = element.getBoundingClientRect();
  return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
};
const move = (element) => sendMouse({ type: 'move', position: center(element) });
const away = () => sendMouse({ type: 'move', position: [5, 5] });

/** When the pointer came onto `node`: the mouse's own way there is no part of a delay. */
const entered = (node) => new Promise((resolve) => node.addEventListener('pointerover', () => resolve(performance.now()), { capture: true, once: true }));

let box;
const place = (markup) => {
  box.innerHTML = markup;
  return (id) => box.querySelector(`#${id}`);
};

const setUp = () => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'padding:120px';
};
const takeAway = async () => {
  await away();
  box.remove();
  /** Past the close and the warmup, so no row inherits another's timing. */
  await wait(450);
};
const anew = async () => {
  await takeAway();
  setUp();
};
beforeEach(setUp);
afterEach(takeAway);

const TWO = `<button id="a" aria-describedby="ta">Save</button> <button id="b" aria-labelledby="tb">+</button>
  <span id="ta" data-vera-tooltip popover="manual">Saves a draft</span><span id="tb" data-vera-tooltip popover="manual">Add</span>`;

describe('tooltip: hover', () => {
  it('waits before the first, opens the next at once, and keeps one open', async () => {
    const $ = place(TWO);
    const before = entered($('a'));
    await move($('a'));
    await shown($('ta'));
    /** A slow machine only makes this later. The engines round their clocks. */
    expect(performance.now() - (await before), 'not before the delay').to.be.at.least(490);
    await move($('b'));
    await shown($('tb'), 250);
    expect(isOpen($('ta')), 'one open').to.equal(false);
  });

  it('a press cancels the wait and closes the open one, and it stays closed until the pointer has left (CONTROL: no press, it opens)', readTwice(async () => {
    const $ = place(TWO);
    /** Later than the delay the press closes an open one, and the row would pass having pressed in no wait. */
    const inputs = heard('a press after the pointer came', 500, [[$('a'), 'pointerover'], [$('a'), 'pointerdown']]);
    await move($('a'));
    await wait(200);
    await sendMouse({ type: 'click', position: center($('a')) });
    inputs.check(2);
    await wait(600);
    expect(isOpen($('ta')), 'a press in the wait').to.equal(false);
    await away();
    await wait(450);
    await move($('a'));
    await shown($('ta'));
    await sendMouse({ type: 'click', position: center($('a')) });
    await hidden($('ta'));
    await wait(600);
    expect(isOpen($('ta')), 'still on it').to.equal(false);
    await away();
    await wait(450);
    await move($('a'));
    await shown($('ta'));
  }, anew));

  it('a press on another trigger does not keep open one that is about to close (CONTROL: it is open at the press)', async () => {
    const $ = place(TWO);
    await move($('a'));
    await shown($('ta'));
    /** Made events: a real mouse on the other trigger would open that one's. The pointer leaves, then a finger presses. */
    const fire = (node, type, pointerType) => node.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, pointerType }));
    fire(document.body, 'pointerover', 'mouse');
    fire($('b'), 'pointerdown', 'touch');
    expect(isOpen($('ta')), 'CONTROL').to.equal(true);
    await hidden($('ta'));
  });

  it('data-vera-delay is its own wait (CONTROL: the other waits the usual one)', async () => {
    const $ = place(TWO);
    $('ta').setAttribute('data-vera-delay', '50');
    const before = entered($('b'));
    await move($('b'));
    await shown($('tb'));
    expect(performance.now() - (await before), 'CONTROL').to.be.at.least(490);
    await away();
    await hidden($('tb'));
    await wait(450);
    await move($('a'));
    await shown($('ta'), 300);
  });

  it('an aria-hidden and a role the author wrote stay (CONTROL: ours goes)', async () => {
    const $ = place(TWO);
    $('tb').setAttribute('aria-hidden', 'false');
    $('ta').setAttribute('role', 'note');
    await move($('a'));
    await shown($('ta'));
    expect($('ta').getAttribute('role')).to.equal('note');
    await move($('b'));
    await shown($('tb'));
    await away();
    await hidden($('tb'));
    expect($('tb').getAttribute('aria-hidden')).to.equal('false');
    $('tb').removeAttribute('aria-hidden');
    await wait(450);
    await move($('b'));
    await shown($('tb'));
    expect($('tb').getAttribute('aria-hidden'), 'CONTROL').to.equal('true');
    await away();
    await hidden($('tb'));
    expect($('tb').hasAttribute('aria-hidden')).to.equal(false);
  });

  it('sits above its trigger, on its center', async () => {
    const $ = place(TWO);
    await move($('a'));
    await shown($('ta'));
    const trigger = $('a').getBoundingClientRect();
    const bubble = $('ta').getBoundingClientRect();
    expect(bubble.width, 'CONTROL: it has a box').to.be.greaterThan(0);
    expect(bubble.bottom).to.be.at.most(trigger.top + 0.5);
    expect(Math.abs(bubble.left + bubble.width / 2 - trigger.left - trigger.width / 2)).to.be.lessThan(1.5);
  });

  it('stays open while the pointer is on the bubble, and closes after it leaves both', async () => {
    const $ = place(TWO);
    await move($('a'));
    await shown($('ta'));
    await move($('ta'));
    await wait(250);
    expect(isOpen($('ta')), 'hoverable').to.equal(true);
    await away();
    await hidden($('ta'));
  });

  it('a trigger that leaves the document takes its bubble with it, and a name is readable again', async () => {
    const $ = place(TWO);
    await move($('b'));
    await shown($('tb'));
    expect($('tb').getAttribute('aria-hidden'), 'CONTROL: hidden while it shows').to.equal('true');
    $('b').remove();
    await hidden($('tb'));
    expect($('tb').hasAttribute('aria-hidden')).to.equal(false);
  });
});

describe('tooltip: which element, which id', () => {
  it('reads a reference as a list, and a description when the name is a heading', async () => {
    const $ = place(`<h2 id="h">Title</h2><button id="a" aria-labelledby="h" aria-describedby="h ta">x</button><span id="ta" data-vera-tooltip popover="manual">Tip</span>`);
    await move($('a'));
    await shown($('ta'));
    expect($('ta').getAttribute('role')).to.equal('tooltip');
    expect($('ta').hasAttribute('aria-hidden')).to.equal(false);
    await away();
    await hidden($('ta'));
    expect($('ta').hasAttribute('role'), 'the role we wrote is given back on close').to.equal(false);
  });

  it('a name among several ids is a name: its bubble leaves the tree and takes no role', async () => {
    const $ = place(`<h2 id="h">Title</h2><button id="a" aria-labelledby="h ta">x</button><span id="ta" data-vera-tooltip popover="manual">Tip</span>`);
    await move($('a'));
    await shown($('ta'));
    expect($('ta').getAttribute('aria-hidden')).to.equal('true');
    expect($('ta').hasAttribute('role')).to.equal(false);
  });

  it('a plain button inside a region whose references name no tooltip shows nothing; one with its own does', async () => {
    const $ = place(`<section aria-describedby="ta"><div aria-labelledby="h"><h2 id="h">Region</h2><button id="plain">x</button> <button id="own" aria-describedby="to">y</button></div></section>
      <span id="ta" data-vera-tooltip popover="manual">Outer</span><span id="to" data-vera-tooltip popover="manual">Own</span>`);
    await move($('own'));
    await shown($('to'));
    await move($('plain'));
    await hidden($('to'));
    await wait(600);
    expect(isOpen($('ta')), 'the search ends at the nearest reference').to.equal(false);
  });

  it('works between two triggers of one shadow root after adopt(root)', async () => {
    const host = box.appendChild(document.createElement('div'));
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = TWO;
    adopt(root);
    await move(root.getElementById('a'));
    await shown(root.getElementById('ta'));
    await move(root.getElementById('b'));
    await shown(root.getElementById('tb'));
    expect(isOpen(root.getElementById('ta'))).to.equal(false);
  });
});

describe('tooltip: keyboard', () => {
  it('opens at once on keyboard focus and closes on blur', async () => {
    const $ = place(`<input id="first">${TWO}`);
    $('first').focus();
    /** WebKit leaves buttons out of the Tab order by default, so the key sets the modality and focus() moves. Tab, since in Firefox no other key does after a click on a button. */
    await sendKeys({ press: 'Tab' });
    $('a').focus();
    expect($('a').matches(':focus-visible'), 'CONTROL: keyboard focus').to.equal(true);
    expect(isOpen($('ta'))).to.equal(true);
    $('a').blur();
    expect(isOpen($('ta'))).to.equal(false);
  });

  it('Escape in a composition is the composition\'s (CONTROL: a plain one closes it)', async () => {
    const $ = place(TWO);
    await move($('a'));
    await shown($('ta'));
    const press = (isComposing, keyCode = 0) => $('a').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing, keyCode, bubbles: true, composed: true, cancelable: true }));
    expect(press(true), 'not canceled').to.equal(true);
    expect(isOpen($('ta'))).to.equal(true);
    expect(press(false, 229), 'the one Safari sends after it').to.equal(true);
    expect(isOpen($('ta')), '229').to.equal(true);
    press(false);
    expect(isOpen($('ta')), 'CONTROL').to.equal(false);
  });

  it('a focused trigger that leaves the document takes its bubble with it, with no pointer near it', async () => {
    const $ = place(`<input id="first">${TWO}`);
    $('first').focus();
    await sendKeys({ press: 'Tab' });
    $('b').focus();
    expect(isOpen($('tb')), 'CONTROL: open from focus').to.equal(true);
    $('b').remove();
    await hidden($('tb'));
    expect($('tb').hasAttribute('aria-hidden'), 'the name is readable again').to.equal(false);
  });

  it('Escape goes on to the page where only the pointer opened it, once; from focus, in a popover, and in a dialog around a shadow root it is taken', async () => {
    const TIP = '<button id="a" aria-describedby="ta">Save</button><span id="ta" data-vera-tooltip popover="manual">Saves</span>';
    const heard = [];
    const hear = (event) => event.key === 'Escape' && heard.push(event.defaultPrevented);
    window.addEventListener('keydown', hear);
    try {
      const press = async (tip, what) => {
        await shown(tip);
        heard.length = 0;
        await sendKeys({ press: 'Escape' });
        expect(isOpen(tip), `${what}: closed`).to.equal(false);
        return heard;
      };
      let $ = place(TIP);
      await move($('a'));
      expect(await press($('ta'), 'over the page')).to.deep.equal([false]);

      /** The pointer is on neither. */
      await sendMouse({ type: 'move', position: [0, 0] });
      $ = place(`<input id="first">${TIP}`);
      $('first').focus();
      await sendKeys({ press: 'Tab' });
      $('a').focus();
      expect(await press($('ta'), 'from focus')).to.deep.equal([true]);

      $ = place(`<div id="p" popover>${TIP}</div>`);
      $('p').showPopover();
      await move($('a'));
      expect(await press($('ta'), 'in a popover')).to.deep.equal([true]);
      expect(isOpen($('p')), 'the popover stays').to.equal(true);
      $('p').hidePopover();

      $ = place('<dialog id="d"><div id="host"></div></dialog>');
      const root = $('host').attachShadow({ mode: 'open' });
      root.innerHTML = TIP;
      adopt(root);
      $('d').showModal();
      await move(root.getElementById('a'));
      expect(await press(root.getElementById('ta'), 'in a shadow root in a dialog')).to.deep.equal([true]);
      expect($('d').open, 'the dialog stays').to.equal(true);
      $('d').close();
    } finally {
      window.removeEventListener('keydown', hear);
    }
  });

  it("a class of the page's sets the distance (CONTROL: 4 px with none)", async () => {
    const page = document.head.appendChild(document.createElement('style'));
    page.textContent = '.far { margin: 12px }';
    try {
      const $ = place(TWO);
      expect(getComputedStyle($('ta')).marginTop, 'CONTROL').to.equal('4px');
      $('ta').className = 'far';
      expect(getComputedStyle($('ta')).marginTop).to.equal('12px');
    } finally {
      page.remove();
    }
  });

  it('a focus that a closing popover gives back opens the tooltip once the close is over, by Escape and by a script; nothing is thrown, and Escape closes it (CONTROL: the focus is on the trigger)', async () => {
    const thrown = [];
    const hear = (event) => {
      thrown.push(event.message);
      event.preventDefault();
    };
    addEventListener('error', hear);
    try {
      for (const by of ['Escape', 'hidePopover()']) {
        const $ = place(`<button id="before">Before</button><button id="a" aria-describedby="ta">Save</button><span id="ta" data-vera-tooltip popover="manual">Saves</span><div id="p" popover="auto"><button id="in">In</button></div>`);
        $('before').focus();
        await sendKeys({ press: 'Tab' });
        await shown($('ta'));
        $('p').showPopover();
        $('in').focus();
        await hidden($('ta'));
        if (by === 'Escape') await sendKeys({ press: 'Escape' });
        else $('p').hidePopover();
        await until(() => !isOpen($('p')), `${by}: the popover to close`, 2000);
        expect(document.activeElement?.id, `${by}: CONTROL`).to.equal('a');
        if ($('a').matches(':focus-visible')) await shown($('ta'));
        expect([thrown, $('ta').getAttribute('role')], by).to.deep.equal([[], isOpen($('ta')) ? 'tooltip' : null]);
        await sendKeys({ press: 'Escape' });
        await hidden($('ta'));
        await frames(2);
        expect([isOpen($('ta')), $('ta').hasAttribute('role'), thrown], `${by}: it stays closed`).to.deep.equal([false, false, []]);
      }
    } finally {
      removeEventListener('error', hear);
    }
  });

  it('Escape closes only the tooltip inside a modal dialog, and the next one closes the dialog', async () => {
    const $ = place(`<dialog id="d"><button id="a" aria-describedby="ta">Save</button><span id="ta" data-vera-tooltip popover="manual">Saves</span></dialog>`);
    $('d').showModal();
    await move($('a'));
    await shown($('ta'));
    await sendKeys({ press: 'Escape' });
    expect(isOpen($('ta')), 'the first is the tooltip\'s').to.equal(false);
    expect($('d').open, 'the dialog stays').to.equal(true);
    await wait(600);
    expect(isOpen($('ta')), 'still under the pointer, still closed').to.equal(false);
    await sendKeys({ press: 'Escape' });
    await until(() => !$('d').open, 'the dialog to close', 2000);
  });
});

it('in a part that runs the other way than the page, on each side it can take: in the window, beside its trigger', async function () {
  this.timeout(40000);
  for (const placement of ['block-start', 'block-end', 'inline-start', 'inline-end'])
    await readCrossedPlaces(
      (part) => {
        part.innerHTML = `<button style="width:90px" aria-describedby="crossed">Save</button><span id="crossed" data-vera-tooltip data-vera-delay="0" data-vera-placement="${placement}" popover="manual">Saves a draft of it</span>`;
        return { target: part.firstElementChild, popup: part.lastElementChild };
      },
      async ({ target, popup }) => {
        await move(target);
        await shown(popup);
      },
    );
});
