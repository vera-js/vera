/**
 * **The page's own box as a gradient editor, in the three engines**: its look held to the tag's, with an error in no part of it; one added later served by the start of an animation, driven by a
 * real press and by real keys. The rest is the tag's rows (`gradient-editor.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/gradient-editor';
import '@vera-components/gradient-editor/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/gradient-editor/dist/vera-gradient-editor.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let form;
const INNER = '<label>Background <input name="g" value="linear-gradient(90deg, #ff0000, #0000ff)"></label>';
const mount = (markup) => {
  form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = markup;
  return [...form.children];
};
afterEach(() => form?.remove());
const part = (host, name) => host.querySelector(`[data-vera-part="${name}"]`);
const served = (host) => until(() => part(host, 'panel') !== null, `${ON}: served`, 4000);
const look = (node, names) => names.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');
const NAMES = ['display', 'position', 'width', 'height', 'borderTopWidth', 'borderTopColor', 'borderTopLeftRadius', 'backgroundImage', 'backgroundColor', 'paddingLeft', 'marginTop'];
const PARTS = ['panel', 'preview', 'bar', 'handle', 'stops', 'stop', 'options', 'dial'];

describe("the page's own box as a gradient editor", () => {
  it('looks as the tag does (CONTROL: with look none it does not)', async () => {
    const [tag, plain, none] = mount(`<vera-gradient-editor>${INNER}</vera-gradient-editor><div data-vera-gradient-editor>${INNER}</div><div data-vera-gradient-editor data-vera-look="none">${INNER}</div>`);
    await Promise.all([tag, plain, none].map(served));
    const read = (host) => [look(host, NAMES), ...PARTS.map((name) => look(part(host, name), NAMES))];
    expect(read(plain), ON).to.deep.equal(read(tag));
    expect(read(none)[1], `${ON}: CONTROL`).to.not.equal(read(tag)[1]);
  });

  it('one added later: a press on the bar makes a stop there, and the remove key of it takes it back', async () => {
    const [host] = mount(`<div data-vera-gradient-editor>${INNER}</div>`);
    await served(host);
    const sent = () => new FormData(form).get('g');
    const box = part(host, 'bar').getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
    expect(host.querySelectorAll('[data-vera-part="stop"]').length, `${ON}: ${sent()}`).to.equal(3);
    host.querySelectorAll('[data-vera-part="remove"]')[1].focus();
    await sendKeys({ press: 'Enter' });
    expect(sent(), ON).to.equal('linear-gradient(90deg, #ff0000, #0000ff)');
  });
});
