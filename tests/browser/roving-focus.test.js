/**
 * **`rovingFocus` under real keys**: what an engine does with the tab stops the hook writes (Tab enters a group once and
 * leaves it in one more stop, both ways), the key table in left to right and right to left, a modified key left to the
 * platform, a group in an iframe (its own realm), and axe over a wired toolbar. The jsdom suite
 * (`tests/hook-roving-focus.test.mjs`) holds the decisions; only a real engine says what Tab does with them.
 *
 * Correctness only, headless: never time with this suite. No row presses Alt+arrow: in Chromium that is history
 * navigation, which would take the test page away; Ctrl+arrow is the modified-key row.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { pressIn } from './press-in.js';
import { until } from './until.js';
import { rovingFocus } from '../../packages/hooks/dist/development/vera-hooks-roving-focus.js';

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

let fixture;
const mount = (markup) => {
  fixture = document.createElement('div');
  fixture.innerHTML = markup;
  document.body.append(fixture);
  return fixture;
};
afterEach(() => fixture?.remove());

const TOOLBAR = '<button id="before">before</button><div role="toolbar" aria-label="Tools" id="g"><button>a</button><button>b</button><button>c</button></div><button id="after">after</button>';

/** The id or text of the focused element, for a readable failure. */
const focused = () => document.activeElement?.id || document.activeElement?.textContent;

describe('rovingFocus in a real engine', () => {
  it('Tab enters the group once and leaves it in one more stop, forward and backward, after an item was added', async () => {
    mount(TOOLBAR);
    const group = fixture.querySelector('#g');
    rovingFocus(group, { items: () => [...group.children], orientation: 'horizontal' });
    group.append(Object.assign(document.createElement('button'), { textContent: 'late' }));
    fixture.querySelector('#before').focus();
    await sendKeys({ press: 'Tab' });
    expect(focused()).to.equal('a');
    await sendKeys({ press: 'Tab' });
    expect(focused()).to.equal('after', 'one stop in the group going forward (the late item is not a stop)');
    await sendKeys({ press: 'Shift+Tab' });
    expect(focused()).to.equal('a');
    await sendKeys({ press: 'Shift+Tab' });
    expect(focused()).to.equal('before', 'one stop going backward');
  });

  it('CONTROL: without the hook the same toolbar has three stops', async () => {
    mount(TOOLBAR);
    fixture.querySelector('#before').focus();
    await sendKeys({ press: 'Tab' });
    await sendKeys({ press: 'Tab' });
    expect(focused()).to.equal('b');
  });

  it('the key table, left to right: Right, Left, End, Home, and the wrap', async () => {
    mount(TOOLBAR);
    const group = fixture.querySelector('#g');
    rovingFocus(group, { items: () => [...group.children], orientation: 'horizontal' });
    group.children[0].focus();
    const seen = [];
    for (const press of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'Home']) {
      await sendKeys({ press });
      seen.push(focused());
    }
    expect(seen).to.deep.equal(['b', 'c', 'a', 'c', 'c', 'a']);
  });

  it('the key table, right to left: Left moves forward and Right back', async () => {
    mount(`<div dir="rtl">${TOOLBAR}</div>`);
    const group = fixture.querySelector('#g');
    rovingFocus(group, { items: () => [...group.children], orientation: 'horizontal' });
    group.children[0].focus();
    await sendKeys({ press: 'ArrowLeft' });
    expect(focused()).to.equal('b');
    await sendKeys({ press: 'ArrowRight' });
    expect(focused()).to.equal('a');
  });

  it('Ctrl+arrow is left to the platform: not taken, focus stays; the plain arrow is the control', async () => {
    mount(TOOLBAR);
    const group = fixture.querySelector('#g');
    rovingFocus(group, { items: () => [...group.children], orientation: 'horizontal' });
    let taken = null;
    const spy = (event) => (taken = event.defaultPrevented);
    document.addEventListener('keydown', spy);
    try {
      group.children[0].focus();
      await sendKeys({ press: 'Control+ArrowRight' });
      expect(taken).to.equal(false);
      expect(focused()).to.equal('a');
      await sendKeys({ press: 'ArrowRight' });
      expect(taken).to.equal(true, 'CONTROL');
    } finally {
      document.removeEventListener('keydown', spy);
    }
  });

  it('a group in an iframe works in its own realm', async () => {
    mount('<iframe></iframe>');
    const frame = fixture.querySelector('iframe');
    const doc = frame.contentDocument;
    doc.body.innerHTML = '<div id="g"><button>a</button><button>b</button></div>';
    const group = doc.querySelector('#g');
    rovingFocus(group, { items: () => [...group.children], orientation: 'horizontal' });
    /**
     * The key goes to whatever holds the TOP page's focus, so the iframe must hold it first: focusing a button inside
     * the frame does not move the top document's focus into the frame on every engine (WebKit on a headless Linux
     * runner left it on the top document, and the key never reached the group).
     */
    /**
     * And the key is pressed until the frame's document saw it, exactly once (`press-in.js`): with the focus held as the
     * control asserts, WebKit in CI still sent a key to the page around a frame (2026-12-05 and 2026-12-06, the file
     * browser's rows). A key that never arrives fails as that, not as the group's fault.
     */
    const seen = await pressIn(doc, 'ArrowRight', () => {
      frame.contentWindow.focus();
      group.children[0].focus();
      expect(document.activeElement === frame && doc.activeElement === group.children[0]).to.equal(
        true,
        'CONTROL: the iframe holds the page focus and its first item the frame focus'
      );
    });
    expect(seen, `ArrowRight reached the frame ${seen} times, so this row would measure nothing (or act twice)`).to.equal(1);
    expect(doc.activeElement === group.children[1]).to.equal(true);
  });

  it('all disabled at a refresh(), Tab passes the group over; its fieldset enabled with nothing told, Tab enters, and the next Tab leaves', async () => {
    mount(TOOLBAR.replace('<div role', '<fieldset><div role').replace('</div>', '</div></fieldset>'));
    const group = fixture.querySelector('#g');
    const fieldset = fixture.querySelector('fieldset');
    const roving = rovingFocus(group, { items: () => [...group.children], orientation: 'horizontal' });
    fieldset.disabled = true;
    roving.refresh();
    fixture.querySelector('#before').focus();
    await sendKeys({ press: 'Tab' });
    expect(focused()).to.equal('after', 'CONTROL: disabled, no stop in the group');
    fieldset.disabled = false;
    fixture.querySelector('#before').focus();
    await sendKeys({ press: 'Tab' });
    expect(focused()).to.equal('a', 'a way in');
    await sendKeys({ press: 'Tab' });
    expect(focused()).to.equal('after', 'and one stop only');
  });

  it('axe finds nothing on a wired toolbar', async () => {
    mount(TOOLBAR);
    const group = fixture.querySelector('#g');
    rovingFocus(group, { items: () => [...group.children], orientation: 'horizontal' });
    const { violations } = await globalThis.axe.run(fixture, { resultTypes: ['violations'] });
    expect(violations.map((v) => v.id)).to.deep.equal([]);
  });
});

it('a closed menu with every item hidden or disabled is silent, and says roving-focus-none once as it opens (CONTROL: one with an item to reach says nothing)', async () => {
  await import('@vera-components/menu');
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(args.join(' '));
  const box = document.body.appendChild(document.createElement('div'));
  try {
    for (const [attribute, count] of [['', 0], ['disabled', 1], ['hidden', 1]]) {
      said.length = 0;
      box.innerHTML = `<vera-menu><button slot="trigger">Actions</button><div slot="menu"><button ${attribute}>One</button><button ${attribute}>Two</button></div></vera-menu>`;
      const menu = box.querySelector('[slot="menu"]');
      await until(() => menu.hasAttribute('popover'), 'the menu is served', 2000);
      const words = () => said.filter((line) => line.includes('roving-focus-none')).length;
      expect(words(), `"${attribute}": closed`).to.equal(0);
      for (let i = 0; i < 2; i++) {
        menu.showPopover();
        await until(() => document.activeElement === menu || menu.contains(document.activeElement), `"${attribute}": the focus is in it`, 2000);
        expect(words(), `"${attribute}": open, time ${i + 1}`).to.equal(count);
        menu.hidePopover();
      }
    }
  } finally {
    console.warn = warn;
    box.remove();
  }
});
