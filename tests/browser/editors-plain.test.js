/**
 * **The page's own box around a `<textarea>` as an editor, in the three engines: what jsdom cannot answer of `code-editor/plain`, `markdown-editor/plain` and `rich-text-editor/plain`.** One
 * added later is served and loads once it is seen; real keys and a press on the page's own button; and a box that leaves the page, of which nothing tells it, gives its textarea back. The rest
 * is the tags' rows, over the same `serve.ts`.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { adopt as adoptCode } from '../../packages/components/code-editor/dist/development/vera-code-editor-plain.js';
import { adopt as adoptMarkdown, ready as readyMarkdown, setPlugins } from '../../packages/components/markdown-editor/dist/development/vera-markdown-editor-plain.js';
import { suggest } from '../../packages/components/markdown-editor/dist/development/vera-markdown-editor-suggest.js';
import { adopt as adoptRich } from '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

let form;
afterEach(() => form?.remove());
const mount = (inner) => {
  form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = inner;
  return form.firstElementChild;
};
const editorIn = (host) => host.querySelector('[data-vera-part="editor"]');
const typedIn = (host) => editorIn(host).querySelector('[contenteditable="true"]') ?? editorIn(host);
const live = (host) => until(() => editorIn(host) !== null, `${ON}: the live editor`, 8000);
/**
 * Focused, and its editor told: a key in the 10 ms before that has CodeMirror tell itself in a microtask, which under Playwright's Firefox runs after the letter is in and
 * takes it out again (docs/BROWSER-LEDGER.md, "Focus moved in a `keydown` listener").
 */
const focused = async (host) => {
  const at = typedIn(host);
  at.focus();
  const editor = at.closest('.cm-editor');
  if (editor !== null) await until(() => editor.classList.contains('cm-focused'), `${ON}: the editor knows of its focus`, 3000);
};
const press = async (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
};
const field = (text = '') => `<textarea name="t" aria-label="T" rows="6" cols="40">${text}</textarea>`;

const EDITORS = [
  { name: 'code-editor', adopt: adoptCode, typed: 'one', wants: 'one' },
  { name: 'markdown-editor', adopt: adoptMarkdown, typed: 'one', wants: 'one' },
  { name: 'rich-text-editor', adopt: adoptRich, typed: 'one', wants: '<p>one</p>' },
];
for (const { name, adopt, typed, wants } of EDITORS)
  describe(`the plain ${name}`, () => {
    it('one added later loads as it is seen, a real key writes the textarea, and the form sends it', async () => {
      const host = mount(`<div data-vera-${name}>${field()}</div>`);
      await live(host);
      await focused(host);
      await sendKeys({ type: typed });
      await until(() => new FormData(form).get('t') === wants, () => `${ON}: ${JSON.stringify(new FormData(form).get('t'))}`, 3000);
      expect(getComputedStyle(host.querySelector('textarea')).opacity, `${ON}: the textarea is not seen`).to.equal('0');
    });

    it('one taken out of the page gives its textarea back, and put in again it is served again (CONTROL: moved in one step it goes on)', async () => {
      const host = mount(`<div data-vera-${name}>${field()}</div><section></section>`);
      await live(host);
      const first = editorIn(host);
      form.lastElementChild.append(host);
      for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
      expect(editorIn(host) === first, `${ON}: CONTROL: moved, the same editor`).to.equal(true);
      host.remove();
      await until(() => editorIn(host) === null, `${ON}: given back`, 3000);
      expect([host.querySelector('textarea').style.opacity, host.querySelector('textarea').hasAttribute('aria-hidden')], ON).to.deep.equal(['', false]);
      form.append(host);
      await live(host);
    });

    it('one in a shadow root loads once the root is adopted', async () => {
      const root = mount('<div></div>').attachShadow({ mode: 'open' });
      root.innerHTML = `<div data-vera-${name}>${field()}</div>`;
      adopt(root);
      await live(root.firstElementChild);
      await focused(root.firstElementChild);
      await sendKeys({ type: typed });
      await until(() => root.querySelector('textarea').value === wants, () => `${ON}: ${JSON.stringify(root.querySelector('textarea').value)}`, 3000);
    });
  });

describe("the page's own buttons", () => {
  for (const [name, text, wants] of [['markdown-editor', 'one', '**one**'], ['rich-text-editor', '&lt;p>one&lt;/p>', '<p><strong>one</strong></p>']])
    it(`${name}: a real press runs its data-vera-command on the selection, which keeps the focus, and the button says it is on`, async () => {
      const host = mount(`<div data-vera-${name}><button type="button" data-vera-command="bold" aria-pressed="false">Bold</button>${field(text)}</div>`);
      await live(host);
      await focused(host);
      await sendKeys({ press: `${/Mac/.test(navigator.platform) ? 'Meta' : 'Control'}+a` });
      const button = host.querySelector('button');
      await press(button);
      await until(() => new FormData(form).get('t') === wants, () => `${ON}: ${JSON.stringify(new FormData(form).get('t'))}`, 3000);
      await until(() => button.getAttribute('aria-pressed') === 'true', `${ON}: it says so`, 3000);
      expect(editorIn(host).contains(document.activeElement), `${ON}: the focus stays in the text`).to.equal(true);
    });

  it('markdown-editor: the menu of ./suggest works in it, with its words from the box', async () => {
    const host = mount(`<div data-vera-markdown-editor data-vera-suggest-label="Blocks here">${field()}</div>`);
    setPlugins(host, [suggest({ triggers: [{ open: '/', items: [{ label: 'Quote', command: 'quote' }] }] })]);
    expect(await readyMarkdown(host), ON).to.equal(true);
    await focused(host);
    await sendKeys({ type: '/' });
    const list = await until(() => host.querySelector('[role="listbox"]'), `${ON}: the menu`, 3000);
    expect((list ?? host.querySelector('[role="listbox"]')).getAttribute('aria-label'), ON).to.equal('Blocks here');
    await sendKeys({ press: 'Enter' });
    await until(() => host.querySelector('textarea').value === '> ', () => `${ON}: ${JSON.stringify(host.querySelector('textarea').value)}`, 3000);
  });
});
