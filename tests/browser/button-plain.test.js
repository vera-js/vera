/**
 * **The plain button (`@vera-components/button/plain`) in the three engines.** The first group runs over both forms, `<vera-button>` and
 * `<button data-vera-button>`, so the plain one is held to what the tag does: every door of a submit refused while it waits, box, focus, name and `type`
 * kept, the words said. The second is the plain form's own: how it hears that a wait began, with nothing watching the page. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/button/dist/development/vera-button.js';
import { adopt } from '../../packages/components/button/dist/development/vera-button-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const PLAIN = '../../packages/components/button/dist/development/vera-button-plain.js';
/** The look and the mark of a wait: the page links them, in each shadow root too. */
const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/button/dist/vera-button.css', import.meta.url).href}">`;
document.head.insertAdjacentHTML('beforeend', LINK);
await new Promise((resolve, reject) => {
  document.head.lastElementChild.addEventListener('load', resolve);
  document.head.lastElementChild.addEventListener('error', reject);
});

const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
};
const task = () => new Promise((resolve) => setTimeout(resolve, 0));
const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  await settle();
  return wrap;
};
const counting = (form) => {
  const seen = [];
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    seen.push(event.submitter?.id ?? null);
  });
  return seen;
};
const said = (root = document) => [...root.querySelectorAll('[data-vera-announce="polite"] > *')].map((line) => line.textContent);
const busy = (button) => until(() => button.getAttribute('aria-disabled') === 'true', `${ON}: the button is told of its wait`, 4000);
const rested = (button) => until(() => !button.hasAttribute('aria-disabled'), `${ON}: the button is told its wait is over`, 4000);
const boxOf = (node) => {
  const { x, y, width, height } = node.getBoundingClientRect();
  return [x, y, width, height];
};

const FORMS = [
  {
    form: 'the tag',
    html: (control, waits = false, more = '') => `<vera-button ${waits ? 'pending' : ''} ${more}>${control}</vera-button>`,
    wait: (button, on, words = '') => {
      if (on) button.parentNode.setAttribute('pending', '');
      else button.parentNode.removeAttribute('pending');
      if (words !== '') button.parentNode.setAttribute('pending-label', words);
    },
    done: (button, words) => button.parentNode.setAttribute('done-label', words),
  },
  {
    form: 'the plain form',
    html: (control, waits = false, more = '') => control.replace(/^<(\w+)/, `<$1 data-vera-button ${waits ? 'data-vera-wait' : ''} ${more}`),
    wait: (button, on, words = '') => (on ? button.setAttribute('data-vera-wait', words) : button.removeAttribute('data-vera-wait')),
    done: (button, words) => button.setAttribute('data-vera-done', words),
  },
];

/**
 * A word said again within its grace is the same load to `announce`, and is not said again: a row begins once the one before it is over. So this also holds every
 * row to its waits' end: a button taken out of the page lets its words go.
 */
afterEach(async () => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
  const record = document[Symbol.for('vera.announce')];
  await until(() => record === undefined || record.said.size + record.wanted.size === 0, () => `${ON}: every wait of the row to end, of ${[...record.said.keys(), ...record.wanted.keys()]}`, 4000);
  for (const region of document.querySelectorAll('[data-vera-announce]')) region.remove();
  await emulateMedia({ reducedMotion: 'no-preference' });
});

for (const { form: name, html, wait, done } of FORMS)
  describe(`a waiting button: ${name}`, () => {
    it('refuses a click, a key, Enter in a field of its form and requestSubmit, and type stays (CONTROL: at rest each submits)', async () => {
      const wrap = await mount(`<form><input name="q">${html('<button id="save" type="submit">Save</button>')}<button id="other" type="submit">Other</button></form>`);
      const form = wrap.querySelector('form'), save = wrap.querySelector('#save'), seen = counting(form);
      const doors = async () => {
        save.click();
        save.focus();
        await sendKeys({ press: 'Enter' });
        await sendKeys({ press: 'Space' });
        wrap.querySelector('input').focus();
        await sendKeys({ press: 'Enter' });
        form.requestSubmit(save);
        await task();
      };
      await doors();
      expect(seen, `${ON}: CONTROL`).to.deep.equal(Array(5).fill('save'));
      wait(save, true);
      await settle();
      await doors();
      expect(seen, ON).to.deep.equal(Array(5).fill('save'));
      expect(save.type).to.equal('submit');
    });

    it('a page listener on the button does not hear a refused press (CONTROL: at rest it does)', async () => {
      const wrap = await mount(html('<button type="button">Go</button>'));
      const button = wrap.querySelector('button');
      let heard = 0;
      button.addEventListener('click', () => heard++);
      button.click();
      expect(heard, `${ON}: CONTROL`).to.equal(1);
      wait(button, true);
      await settle();
      button.click();
      expect(heard, ON).to.equal(1);
    });

    it('is told by aria-disabled, keeps its box and its focus, and is given back', async () => {
      const wrap = await mount(html('<button type="button"><span>Save changes</span></button>'));
      const button = wrap.querySelector('button');
      button.focus();
      const before = boxOf(button);
      wait(button, true);
      await settle();
      await busy(button);
      expect(boxOf(button), ON).to.deep.equal(before);
      expect(document.activeElement === button, `${ON}: focus`).to.equal(true);
      expect(getComputedStyle(button.querySelector('span')).visibility, `${ON}: hidden would take it out of the name`).to.equal('visible');
      wait(button, false);
      await settle();
      await rested(button);
      expect(boxOf(button), ON).to.deep.equal(before);
      expect(document.activeElement === button, `${ON}: focus, after`).to.equal(true);
    });

    it('an aria-disabled the page writes between two waits stays (CONTROL: that of the first wait went)', async () => {
      const wrap = await mount(html('<button type="button">Save</button>', true));
      const button = wrap.querySelector('button');
      await busy(button);
      wait(button, false);
      await settle();
      await rested(button);
      button.setAttribute('aria-disabled', 'true');
      wait(button, true, 'Saving more');
      await settle();
      await until(() => said().includes('Saving more'), `${ON}: CONTROL, the wait began`, 4000);
      wait(button, false);
      await settle();
      await task();
      expect(button.getAttribute('aria-disabled'), ON).to.equal('true');
    });

    it('says "Loading", or its own words, and what it is done with', async () => {
      const wrap = await mount(html('<button type="button">Save</button>'));
      const button = wrap.querySelector('button');
      wait(button, true);
      await settle();
      await until(() => said().includes('Loading'), `${ON}: the default`, 4000);
      wait(button, false);
      await settle();
      await rested(button);
      wait(button, true, 'Saving your order');
      await settle();
      await until(() => said().includes('Saving your order'), `${ON}: its own`, 4000);
      /** Written in the step that ends it, as a framework does. */
      done(button, 'Order saved');
      wait(button, false);
      await settle();
      await until(() => said().includes('Order saved'), `${ON}: done`, 4000);
    });

    it('a waiting link refuses a click and a middle press (CONTROL: at rest the window hears both)', async function () {
      if (!('onauxclick' in window)) this.skip();
      const wrap = await mount(html('<a href="#middle">Next</a>'));
      const link = wrap.querySelector('a');
      const seen = [];
      const note = (event) => {
        seen.push(event.type);
        event.preventDefault();
      };
      window.addEventListener('auxclick', note);
      window.addEventListener('click', note);
      try {
        const box = link.getBoundingClientRect();
        const position = [Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)];
        const press = async () => {
          await sendMouse({ type: 'click', position, button: 'middle' });
          await sendMouse({ type: 'click', position });
          await task();
        };
        await press();
        expect(seen, `${ON}: CONTROL`).to.deep.equal(['auxclick', 'click']);
        wait(link, true);
        await settle();
        await press();
        expect(seen, ON).to.deep.equal(['auxclick', 'click']);
      } finally {
        window.removeEventListener('auxclick', note);
        window.removeEventListener('click', note);
      }
    });
  });

describe('the plain form', () => {
  it('nothing is put in the button, and its mark turns over the middle of it', async () => {
    const wrap = await mount('<button data-vera-button data-vera-wait type="button">Save</button>');
    const button = wrap.firstElementChild;
    await busy(button);
    expect(button.childNodes.length, ON).to.equal(1);
    const mark = getComputedStyle(button, '::after');
    expect([mark.content, mark.position, mark.animationName], ON).to.deep.equal(['""', 'absolute', 'vera-button-turn']);
    expect(parseFloat(mark.width), ON).to.be.above(8);
  });

  it('data-vera-wait="false" is not waiting, and "true" says "Loading"', async () => {
    const wrap = await mount('<button data-vera-button data-vera-wait="false" type="button">Save</button>');
    const button = wrap.firstElementChild;
    let heard = 0;
    button.addEventListener('click', () => heard++);
    button.click();
    expect([heard, getComputedStyle(button, '::after').content], ON).to.deep.equal([1, 'none']);
    button.setAttribute('data-vera-wait', 'true');
    button.click();
    expect(heard, `${ON}: refused at once`).to.equal(1);
    await busy(button);
    await until(() => said().includes('Loading'), `${ON}: the default words`, 4000);
    button.setAttribute('data-vera-wait', 'false');
    await rested(button);
    button.click();
    expect(heard, ON).to.equal(2);
  });

  it('is heard to wait when added so, put back, swapped, shown and moved (CONTROL: out of the page it is not told)', async () => {
    const wrap = await mount('<button data-vera-button data-vera-wait type="button">Save</button><p></p><section hidden></section>');
    const button = wrap.firstElementChild;
    await busy(button);
    button.remove();
    await rested(button);
    wrap.append(button);
    await busy(button);
    const swapped = document.createElement('button');
    swapped.setAttribute('data-vera-button', '');
    swapped.setAttribute('data-vera-wait', '');
    swapped.textContent = 'Other';
    await task();
    expect(swapped.hasAttribute('aria-disabled'), `${ON}: CONTROL`).to.equal(false);
    button.replaceWith(swapped);
    await busy(swapped);
    await rested(button);
    wrap.querySelector('section').append(button);
    wrap.querySelector('section').hidden = false;
    await busy(button);
    /** Moved in one step: its mark starts anew there, and by then the button has been told of the old one's end. */
    const again = new Promise((resolve) => wrap.addEventListener('animationstart', resolve, { once: true }));
    wrap.querySelector('p').append(button);
    await again;
    await task();
    expect(button.getAttribute('aria-disabled'), `${ON}: moved, it waits on`).to.equal('true');
  });

  it('its wait taken off while it is out of the page ends too', async () => {
    const wrap = await mount('<button data-vera-button data-vera-wait type="button">Save</button>');
    const button = wrap.firstElementChild;
    await busy(button);
    button.remove();
    button.removeAttribute('data-vera-wait');
    await rested(button);
    wrap.append(button);
    await task();
    expect([button.hasAttribute('aria-disabled'), button.hasAttribute('data-vera-speaks')], ON).to.deep.equal([false, false]);
  });

  it('a wait taken off and put on again in one step, for which no animation starts anew, is told again', async () => {
    const wrap = await mount('<button data-vera-button data-vera-wait type="button">Save</button>');
    const button = wrap.firstElementChild;
    await busy(button);
    let starts = 0;
    wrap.addEventListener('animationstart', () => starts++);
    button.removeAttribute('data-vera-wait');
    /** Its observer has run, and no frame has. */
    await Promise.resolve();
    await Promise.resolve();
    expect(button.hasAttribute('aria-disabled'), `${ON}: CONTROL, it ended`).to.equal(false);
    button.setAttribute('data-vera-wait', 'Again');
    await busy(button);
    await until(() => said().includes('Again'), `${ON}: said`, 4000);
    expect(starts, `${ON}: CONTROL`).to.equal(0);
  });

  it('data-vera-wait-mark="none" keeps the label in sight and says the words all the same', async () => {
    const wrap = await mount('<button data-vera-button data-vera-wait="Saving it" data-vera-wait-mark="none" type="button"><span>Save</span></button>');
    const button = wrap.firstElementChild;
    await busy(button);
    expect([getComputedStyle(button.firstElementChild).opacity, getComputedStyle(button, '::after').borderTopWidth], ON).to.deep.equal(['1', '0px']);
    await until(() => said().includes('Saving it'), `${ON}: said`, 4000);
  });

  it('reduced motion: the mark pulses, and the wait is heard', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const wrap = await mount('<button data-vera-button data-vera-wait type="button">Save</button>');
    await busy(wrap.firstElementChild);
    expect(getComputedStyle(wrap.firstElementChild, '::after').animationName, ON).to.equal('vera-button-pulse');
  });

  it('in a shadow root with adopt(root), a press is refused, the wait told and its rules there (CONTROL: with no adopt it only turns)', async () => {
    const wrap = await mount('<section></section><section></section>');
    const [bare, adopted] = [...wrap.children].map((host) => host.attachShadow({ mode: 'open' }));
    for (const root of [bare, adopted]) root.innerHTML = `${LINK}<form><button id="go" data-vera-button data-vera-wait>Save</button></form>`;
    adopt(adopted);
    adopt(adopted);
    const button = adopted.querySelector('button'), seen = counting(adopted.querySelector('form'));
    await busy(button);
    button.click();
    adopted.querySelector('form').requestSubmit(button);
    expect(seen, ON).to.deep.equal([]);
    expect(getComputedStyle(button, '::after').animationName, ON).to.equal('vera-button-turn');
    expect([bare.querySelector('button').hasAttribute('aria-disabled'), getComputedStyle(bare.querySelector('button'), '::after').animationName], `${ON}: CONTROL`).to.deep.equal([false, 'vera-button-turn']);
    button.removeAttribute('data-vera-wait');
    await rested(button);
    adopted.querySelector('form').requestSubmit(button);
    expect(seen, `${ON}: CONTROL`).to.deep.equal(['go']);
  });

  it('two copies of the file are one: the words are said once, and the wait ends', async () => {
    const copy = await import(`${PLAIN}?copy`);
    expect(copy.adopt === adopt, `${ON}: CONTROL, two copies`).to.equal(false);
    const wrap = await mount('<button data-vera-button data-vera-wait="Saving once" type="button">Save</button>');
    const button = wrap.firstElementChild;
    await until(() => said().includes('Saving once'), `${ON}: said`, 4000);
    expect(said().filter((line) => line === 'Saving once').length, ON).to.equal(1);
    button.removeAttribute('data-vera-wait');
    await rested(button);
  });

  it('one the server sent waiting, with its aria-disabled, is told at the import and given back', async () => {
    const wrap = await mount('<iframe title="Sent"></iframe>');
    const frame = wrap.firstElementChild;
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    const file = new URL(PLAIN, import.meta.url).href;
    frame.srcdoc = `<!doctype html>${LINK}<button data-vera-button data-vera-wait="Saving it" aria-disabled="true">Save</button><script type="module">import ${JSON.stringify(file)}; window.ready = true;</script>`;
    await loaded;
    await until(() => frame.contentWindow.ready, `${ON}: imported there`, 4000);
    const doc = frame.contentDocument, button = doc.querySelector('button');
    await until(() => said(doc).includes('Saving it'), `${ON}: said there`, 4000);
    button.removeAttribute('data-vera-wait');
    await rested(button);
  });

  it('an aria-disabled that comes with a wait goes with it: in a fragment swapped in later, in a clone and in a copy by innerHTML', async () => {
    const wrap = await mount('<button data-vera-button data-vera-wait type="button">Save</button><p></p><p></p>');
    const [button, cloned, copied] = wrap.children;
    await busy(button);
    cloned.append(button.cloneNode(true));
    copied.innerHTML = button.outerHTML;
    wrap.insertAdjacentHTML('beforeend', '<button data-vera-button data-vera-wait="Saving it" aria-disabled="true" type="button">Save</button>');
    const later = [cloned.firstElementChild, copied.firstElementChild, wrap.lastElementChild];
    expect(later.map((each) => each.getAttribute('aria-disabled')), `${ON}: CONTROL`).to.deep.equal(['true', 'true', 'true']);
    await until(() => said().includes('Saving it'), `${ON}: heard`, 4000);
    for (const each of later) each.removeAttribute('data-vera-wait');
    for (const each of later) await rested(each);
    expect(later.map((each) => each.hasAttribute('data-vera-speaks')), ON).to.deep.equal([false, false, false]);
  });

  it('a press that sets the wait is the only one: a double click and a repeated Enter submit once', async () => {
    const wrap = await mount('<form><button id="save" data-vera-button>Save</button></form>');
    const form = wrap.querySelector('form'), button = wrap.querySelector('button'), seen = counting(form);
    form.addEventListener('submit', () => button.setAttribute('data-vera-wait', ''));
    button.click();
    button.click();
    button.focus();
    await sendKeys({ press: 'Enter' });
    await sendKeys({ press: 'Enter' });
    expect(seen, ON).to.deep.equal(['save']);
  });

  it('development names a button with no name, a word that is none of ours, a waiting press in a root nobody adopted, and a wait with no button.css (CONTROL: a good button gets none)', async () => {
    const lines = [];
    const { warn } = console;
    console.warn = (...line) => lines.push(line.join(' '));
    try {
      const wrap = await mount('<button data-vera-button type="button">Fine</button>');
      await task();
      await task();
      expect(lines, `${ON}: CONTROL`).to.deep.equal([]);
      wrap.insertAdjacentHTML('beforeend', '<button data-vera-button type="button"></button><button data-vera-button data-vera-variant="brnad" type="button">Buy</button><section></section>');
      const root = wrap.querySelector('section').attachShadow({ mode: 'open' });
      root.innerHTML = '<button data-vera-button data-vera-wait type="button">Save</button>';
      root.firstElementChild.click();
      await until(() => lines.length >= 3, `${ON}: three lines, of ${lines.join(' | ')}`, 4000);
      const text = lines.join('\n');
      for (const part of ['button-no-name', 'button-unknown-word', 'brnad', 'button-root-not-adopted']) expect(text, ON).to.include(part);
      expect(lines.length, `${ON}: ${text}`).to.equal(3);
      /** Adopted now, and it links no button.css: told a second into the wait. */
      adopt(root);
      await until(() => lines.length >= 4, `${ON}: the fourth`, 4000);
      expect(lines[3], ON).to.include('button-no-css');
      /** With no animation its going is not heard either, so the row ends it. */
      root.firstElementChild.removeAttribute('data-vera-wait');
    } finally {
      console.warn = warn;
    }
  });
});
