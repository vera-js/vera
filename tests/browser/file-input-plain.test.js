/**
 * **The page's own box around a file input, in the three engines**: its look held to the tag's, with files over it and with one over the limit too; one added later served by the start of an
 * animation; real files dropped, sent by the form and removed by a real key. The rest is the tag's rows (`file-input.test.js`), over the same `serve.ts`. The drop's event is made here: no
 * engine lets a test drag a file in from the desktop.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/file-input';
import '@vera-components/file-input/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/file-input/dist/vera-file-input.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let form;
const mount = (markup) => {
  form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = markup;
  return form;
};
afterEach(() => form?.remove());
const INNER = '<label>Files <input type="file" name="f" multiple></label>';
const served = (host) => until(() => host.querySelector('input').hasAttribute('data-vera-file-input-part'), `${ON}: served`, 4000);
const file = (name, bytes = 'abc') => new File([bytes], name, { type: 'text/plain', lastModified: 1 });
const send = (host, type, files = []) => {
  const dataTransfer = new DataTransfer();
  for (const each of files) dataTransfer.items.add(each);
  const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
  host.dispatchEvent(event);
  return event.defaultPrevented;
};
const look = (node, names, more = '') => names.map((name) => `${name}:${getComputedStyle(node, more)[name]}`).join(';');

describe("the page's own box around a file input", () => {
  it('looks as the tag does, at rest, with files over it, and with one over the limit (CONTROL: with look none it does not, and each state differs)', async () => {
    const [tag, plain, none] = mount(`<vera-file-input max-size="5">${INNER}</vera-file-input><div data-vera-file-input data-vera-max-size="5">${INNER}</div><div data-vera-file-input data-vera-max-size="5" data-vera-look="none">${INNER}</div>`).children;
    await Promise.all([tag, plain, none].map(served));
    for (const host of [tag, plain, none]) host.style.transition = 'none';
    const box = (host) => look(host, ['display', 'borderTopStyle', 'borderTopColor', 'borderTopWidth', 'paddingLeft', 'backgroundColor', 'borderTopLeftRadius', 'width']);
    const row = (host) => ['li', '[data-vera-part="size"]', '[data-vera-part="reason"]', 'button'].map((name) => look(host.querySelector(name), ['display', 'color', 'borderLeftWidth', 'borderLeftColor', 'width', 'height'])).join('\n');
    const seen = [box(plain)];
    expect(seen[0], `${ON}: at rest`).to.equal(box(tag));
    expect(box(none), `${ON}: CONTROL`).to.not.equal(seen[0]);
    for (const host of [tag, plain]) send(host, 'dragenter', [file('a')]);
    seen.push(box(plain));
    expect(seen[1], `${ON}: files over it`).to.equal(box(tag));
    expect(seen[1], `${ON}: CONTROL`).to.not.equal(seen[0]);
    for (const host of [tag, plain, none]) send(host, 'drop', [file('a.txt', 'too much')]);
    expect(row(plain), `${ON}: over the limit`).to.equal(row(tag));
    expect(plain.querySelector('li').hasAttribute('data-vera-invalid'), `${ON}: CONTROL`).to.equal(true);
    expect(row(none), `${ON}: CONTROL`).to.not.equal(row(tag));
  });

  it('one added later: files dropped are what the form sends, and a real key takes one out with the focus on the next', async () => {
    const host = mount(`<div data-vera-file-input>${INNER}</div>`).firstChild;
    await served(host);
    expect(send(host, 'drop', [file('a.txt'), file('b.txt')]), `${ON}: taken`).to.equal(true);
    expect(new FormData(form).getAll('f').map(({ name }) => name), ON).to.deep.equal(['a.txt', 'b.txt']);
    host.querySelector('[data-vera-part="remove"]').focus();
    await sendKeys({ press: 'Enter' });
    expect(new FormData(form).getAll('f').map(({ name }) => name), ON).to.deep.equal(['b.txt']);
    expect(document.activeElement.getAttribute('aria-label'), ON).to.equal('Remove b.txt');
  });
});
