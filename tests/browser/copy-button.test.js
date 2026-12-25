/**
 * **@vera-components/copy-button in the engines.** The clipboard is a stand-in (a real one needs a permission no engine
 * here grants alike); the refused rows make it reject, beside rows where it does not.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { adopt } from '../../packages/components/copy-button/dist/development/vera-copy-button.js';
import { until } from './until.js';

const said = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);

let box;
let written;
let refuse;
const { execCommand } = document;
const warn = console.warn;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  written = [];
  refuse = false;
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (text) => (refuse ? Promise.reject(new Error('denied')) : void written.push(text)) },
  });
});
afterEach(() => {
  delete navigator.clipboard;
  document.execCommand = execCommand;
  console.warn = warn;
  box.remove();
  for (const live of document.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
});
const press = async (markup) => {
  box.innerHTML = markup;
  const button = box.querySelector('[data-vera-copy-button]');
  const events = [];
  const ends = new AbortController();
  for (const type of ['copydone', 'copyfail']) box.addEventListener(type, (event) => (events.push([type, event.detail]), ends.abort()), { signal: ends.signal });
  button.click();
  await until(() => button.hasAttribute('data-copied'), 'the feedback', 3000);
  return { button, events };
};

describe('copy-button', () => {
  it('copies its text, an element\'s text and a field\'s value, and says so once', async () => {
    const { button, events } = await press('<button data-vera-copy-button data-vera-copy="one">Copy</button>');
    expect(button.getAttribute('data-copied')).to.equal('true');
    expect(events).to.deep.equal([['copydone', { text: 'one' }]]);
    await until(() => said().includes('Copied'), 'it to be said', 3000);
    await press('<code id="k">two</code><button data-vera-copy-button data-vera-copy="not me" data-vera-copy-from="k">Copy</button>');
    await press('<input id="v" value="three"><button data-vera-copy-button data-vera-copy-from="v">Copy</button>');
    expect(written).to.deep.equal(['one', 'two', 'three']);
  });

  it('an element\'s text is copied as it is seen: a <br> a line break, a hidden line number left out (CONTROL: a source not rendered gives its text)', async () => {
    await press('<pre id="c"><span hidden>1</span>npm i<br><span hidden>2</span>npm test</pre><button data-vera-copy-button data-vera-copy-from="c">Copy</button>');
    await press('<div id="n" style="display:none">far <b>away</b></div><button data-vera-copy-button data-vera-copy-from="n">Copy</button>');
    expect(written).to.deep.equal(['npm i\nnpm test', 'far away']);
  });

  it('copying comes first: its text changed is what is copied and told, and canceled nothing is copied or shown', async () => {
    box.addEventListener('copying', (event) => (event.detail.text = event.detail.text.replace(/^\$ /, '')), { once: true });
    const { events } = await press('<button data-vera-copy-button data-vera-copy="$ npm i">Copy</button>');
    expect([written, events]).to.deep.equal([['npm i'], [['copydone', { text: 'npm i' }]]]);
    box.addEventListener('copying', (event) => event.preventDefault(), { once: true });
    box.innerHTML = '<button data-vera-copy-button data-vera-copy="no">Copy</button>';
    const button = box.querySelector('button');
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect([written, button.hasAttribute('data-copied')]).to.deep.equal([['npm i'], false]);
  });

  it('the feedback keeps the box and the name, and ends', async () => {
    box.innerHTML = '<button data-vera-copy-button data-vera-copy="one">Copy this</button>';
    const button = box.firstElementChild;
    const before = button.getBoundingClientRect().width;
    button.click();
    await until(() => button.hasAttribute('data-copied'), 'the feedback', 3000);
    expect(button.getBoundingClientRect().width).to.equal(before);
    expect(button.textContent).to.equal('Copy this');
    expect(getComputedStyle(button, '::after').rotate, 'CONTROL: a mark is drawn').to.equal('45deg');
    await until(() => !button.hasAttribute('data-copied'), 'the feedback to end', 3000);
  });

  it('a label in an element of its own is unseen under the mark and still names the button', async () => {
    const { button } = await press('<button data-vera-copy-button data-vera-copy="one"><span>Copy</span></button>');
    const label = getComputedStyle(button.firstElementChild);
    expect(label.opacity, 'unseen').to.equal('0');
    expect(label.visibility, 'hidden would take it out of the name').to.equal('visible');
  });

  it('a press inside a shadow root in the button copies', async () => {
    box.innerHTML = '<button data-vera-copy-button data-vera-copy="one"><span></span></button>';
    const inner = box.querySelector('span').attachShadow({ mode: 'open' }).appendChild(document.createElement('b'));
    inner.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true }));
    await until(() => written.length > 0, 'it to copy', 3000);
    expect(written).to.deep.equal(['one']);
  });

  it('refused: the older command is tried, and counts only if it asked for the text', async () => {
    refuse = true;
    const given = [];
    document.execCommand = () => {
      /** Read from the event: Firefox gives it a copy of the one it is made with. */
      const event = new ClipboardEvent('copy', { clipboardData: new DataTransfer(), cancelable: true });
      document.dispatchEvent(event);
      given.push(event.clipboardData.getData('text/plain'));
      return true;
    };
    const { button } = await press('<button data-vera-copy-button data-vera-copy="one">Copy</button>');
    expect(button.getAttribute('data-copied')).to.equal('true');
    expect(given).to.deep.equal(['one']);
  });

  it('refused by both: it says so, and leaves the source selected', async () => {
    refuse = true;
    document.execCommand = () => true;
    const { button, events } = await press('<code id="k">two</code><button data-vera-copy-button data-vera-copy-from="k">Copy</button>');
    expect(button.getAttribute('data-copied')).to.equal('false');
    await until(() => events.length === 1, 'the event', 3000);
    expect(events[0][0]).to.equal('copyfail');
    expect(String(getSelection())).to.equal('two');
    await until(() => said().includes('Could not copy'), 'it to be said', 3000);
  });

  it('a canceled click and an aria-disabled button copy nothing; the next one does', async () => {
    box.innerHTML = '<button id="a" data-vera-copy-button data-vera-copy="a">a</button><button id="b" aria-disabled="true" data-vera-copy-button data-vera-copy="b">b</button><button id="c" data-vera-copy-button data-vera-copy="c">c</button>';
    box.querySelector('#a').addEventListener('click', (event) => event.preventDefault());
    for (const id of ['a', 'b', 'c']) box.querySelector(`#${id}`).click();
    await until(() => written.length > 0, 'the control to copy', 3000);
    expect(written).to.deep.equal(['c']);
  });

  it('works once per click in an open and in a closed shadow root', async () => {
    for (const mode of ['open', 'closed']) {
      written.length = 0;
      const root = box.appendChild(document.createElement('div')).attachShadow({ mode });
      root.innerHTML = '<b id="k">inside</b><button data-vera-copy-button data-vera-copy-from="k">Copy</button>';
      adopt(root);
      adopt(root);
      root.querySelector('button').click();
      await until(() => root.querySelector('button').hasAttribute('data-copied'), `${mode} feedback`, 3000);
      expect(written, mode).to.deep.equal(['inside']);
    }
  });

  it('a second press starts the two seconds again and is said again; a button removed meanwhile throws nothing', async () => {
    const { button } = await press('<button data-vera-copy-button data-vera-copy="one">Copy</button>');
    await new Promise((resolve) => setTimeout(resolve, 1200));
    /** Counted from here: a row before this one may have left a message that was still to be written. */
    const copied = () => said().filter((text) => text === 'Copied').length;
    const before = copied();
    expect(before, 'CONTROL: the first press was said').to.be.at.least(1);
    button.click();
    await until(() => copied() === before + 1, 'it to be said again', 3000);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(button.getAttribute('data-copied'), 'past the first press\'s two seconds').to.equal('true');
    const errors = [];
    const onError = (event) => errors.push(event.message);
    addEventListener('error', onError);
    button.remove();
    await new Promise((resolve) => setTimeout(resolve, 1200));
    removeEventListener('error', onError);
    expect(errors).to.deep.equal([]);
  });

  it('inside an open modal it is said from inside the modal', async () => {
    box.innerHTML = '<dialog><button type="button" data-vera-copy-button data-vera-copy="one">Copy</button></dialog>';
    const dialog = box.querySelector('dialog');
    dialog.showModal();
    dialog.querySelector('button').click();
    await until(() => dialog.querySelector('[data-vera-announce]')?.textContent === 'Copied', 'the modal\'s own region', 3000);
    dialog.close();
  });

  it('warns for a submit button in a form, and not for a plain one', async () => {
    const warned = [];
    console.warn = (...args) => warned.push(String(args[0]));
    const stay = (event) => event.preventDefault();
    box.addEventListener('submit', stay);
    await press('<form><button type="button" data-vera-copy-button data-vera-copy="one">Copy</button></form>');
    expect(warned).to.deep.equal([]);
    await press('<form><button data-vera-copy-button data-vera-copy="one">Copy</button></form>');
    box.removeEventListener('submit', stay);
    expect(warned.some((line) => line.includes('copy-button-submits'))).to.equal(true);
  });

  it('with nothing to copy it fails and warns', async () => {
    const warned = [];
    console.warn = (...args) => warned.push(String(args[0]));
    const { button } = await press('<button data-vera-copy-button data-vera-copy-from="missing">Copy</button>');
    expect(button.getAttribute('data-copied')).to.equal('false');
    expect(warned.some((line) => line.includes('copy-button-nothing'))).to.equal(true);
  });
});
