/**
 * **The page's own box as a color picker, in the three engines**: its look held to the tag's, with an error in no part of it; one added later served by the start of an animation, driven by a
 * real press and by real keys. The rest is the tag's rows (`color-picker.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/color-picker';
import '@vera-components/color-picker/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/color-picker/dist/vera-color-picker.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let form;
const INNER = '<label>Color <input name="c" value="#3366ff"></label>';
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
const PARTS = ['panel', 'area', 'thumb', 'hue', 'swatch'];

describe("the page's own box as a color picker", () => {
  it('looks as the tag does (CONTROL: with look none it does not)', async () => {
    const [tag, plain, none] = mount(`<vera-color-picker>${INNER}</vera-color-picker><div data-vera-color-picker>${INNER}</div><div data-vera-color-picker data-vera-look="none">${INNER}</div>`);
    await Promise.all([tag, plain, none].map(served));
    const read = (host) => [look(host, NAMES), ...PARTS.map((name) => look(part(host, name), NAMES))];
    expect(read(plain), ON).to.deep.equal(read(tag));
    expect(read(none)[1], `${ON}: CONTROL`).to.not.equal(read(tag)[1]);
  });

  it('one added later: a press in the area and an arrow on the hue write the field, which the form sends', async () => {
    const [host] = mount(`<div data-vera-color-picker>${INNER}</div>`);
    await served(host);
    const sent = () => new FormData(form).get('c');
    const box = part(host, 'area').getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(box.right - 3), Math.round(box.top + 3)] });
    const pressed = sent();
    expect(pressed, `${ON}: pressed near the full color`).to.match(/^#[0-9a-f]{6}$/).and.not.equal('#3366ff');
    part(host, 'hue').focus();
    await sendKeys({ press: 'ArrowRight' });
    expect(sent(), `${ON}: the next hue`).to.not.equal(pressed);
  });
});
